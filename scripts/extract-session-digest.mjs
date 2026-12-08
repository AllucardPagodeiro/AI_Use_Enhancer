#!/usr/bin/env node
// extract-session-digest.mjs — Cross-platform, zero-AI deterministic triager & pre-digester.
// Supports both Google Antigravity (~/.gemini/antigravity/brain) AND Claude Code (~/.claude/projects).
// Eliminates active, already-distilled, subagent, workflow-worker, and trivial sessions at 0 AI tokens,
// compressing substantive multi-MB transcripts into compact ~2-4 KB Markdown digests for fast-tier distillation.
//
// Usage:
//   node scripts/extract-session-digest.mjs --pending --json
//   node scripts/extract-session-digest.mjs --source claude --pending --out-dir ./digests --json
//   node scripts/extract-session-digest.mjs --source antigravity --session <uuid> --force

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_GLOBAL_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const HEURISTIC_MARKER = "_Synthesised by ai-memory (M3, no-LLM heuristic)._";
const MAX_DIGEST_CHARS = 4200;

function defaultWikiDir() {
  if (process.platform === "win32") {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "ai-memory", "wiki");
  }
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share"), "ai-memory", "wiki");
}

function parseArgs(argv) {
  const opts = {
    source: "auto", // auto | antigravity | claude
    pending: false,
    sessions: [],
    activeId: "",
    minAgeHours: 24,
    minMB: 0,
    outDir: "",
    force: false,
    json: false,
    all: false,
    brainDir: path.join(os.homedir(), ".gemini", "antigravity", "brain"),
    claudeDir: path.join(os.homedir(), ".claude", "projects"),
    wikiDir: defaultWikiDir(),
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--pending") opts.pending = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--all") opts.all = true;
    else if (a === "--source" && argv[i + 1]) opts.source = argv[++i].trim().toLowerCase();
    else if (a === "--session" && argv[i + 1]) {
      opts.sessions.push(...argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
    } else if (a === "--active-id" && argv[i + 1]) opts.activeId = argv[++i].trim().toLowerCase();
    else if (a === "--min-age-hours" && argv[i + 1]) opts.minAgeHours = Number(argv[++i]);
    else if (a === "--min-mb" && argv[i + 1]) opts.minMB = Number(argv[++i]);
    else if (a === "--out-dir" && argv[i + 1]) opts.outDir = argv[++i];
    else if (a === "--brain-dir" && argv[i + 1]) opts.brainDir = argv[++i];
    else if (a === "--claude-dir" && argv[i + 1]) opts.claudeDir = argv[++i];
    else if (a === "--wiki-dir" && argv[i + 1]) opts.wikiDir = argv[++i];
  }
  if (!opts.pending && opts.sessions.length === 0) opts.pending = true;
  return opts;
}

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, acc);
    else if (ent.isFile()) acc.push(full);
  }
  return acc;
}

function getDirBytes(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(full);
      else if (ent.isFile()) {
        try { total += fs.statSync(full).size; } catch { /* skip locked */ }
      }
    }
  }
  return total;
}

function indexWiki(wikiDir) {
  const distilled = new Set();
  const rawStub = new Set();
  for (const file of walkFiles(wikiDir)) {
    if (!file.endsWith(".md")) continue;
    const base = path.basename(file);
    const parent = path.basename(path.dirname(file));
    let txt = "";
    try { txt = fs.readFileSync(file, "utf8"); } catch { continue; }

    if (parent === "sessions") {
      const id = base.slice(0, -3).toLowerCase();
      if (UUID_RE.test(id)) {
        if (txt.includes(HEURISTIC_MARKER)) rawStub.add(id);
        else if (txt.trim().length > 0) distilled.add(id);
      }
    } else if (!/^log-\d{4}-\d{2}\.md$/i.test(base) && base !== "_meta.md") {
      for (const m of txt.matchAll(UUID_GLOBAL_RE)) {
        distilled.add(m[0].toLowerCase());
      }
    }
  }
  return { distilled, rawStub };
}

function getMemoryStatus(id, wikiIndex) {
  const low = id.toLowerCase();
  if (wikiIndex.distilled.has(low)) return "Distilled";
  if (wikiIndex.rawStub.has(low)) return "RawStub";
  return "None";
}

function cleanUserText(raw) {
  if (!raw || typeof raw !== "string") return "";
  const reqMatch = raw.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  let text = reqMatch ? reqMatch[1] : raw;
  text = text
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, "")
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, "")
    .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text;
}

function clip(str, maxLen) {
  if (!str) return "";
  const clean = str.replace(/\s+/g, " ").trim();
  return clean.length <= maxLen ? clean : clean.slice(0, maxLen - 1) + "…";
}

function collectRefs(text, pathsSet, reposSet) {
  if (!text) return;
  for (const m of text.matchAll(/https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/gi)) {
    reposSet.add(m[1].replace(/\.git$/i, ""));
  }
  // Windows & POSIX project paths (generic, no personal prefixes)
  for (const m of text.matchAll(/\b([A-Z]:\\(?:Users\\[^\\]+\\(?:Dev|Projects|Code|Repos)|Projects|Dev)[^\s"'<>|`\r\n]{2,90})/gi)) {
    const cleaned = m[1].replace(/[.,;:)\]]+$/, "");
    pathsSet.add(cleaned.split("\\").slice(0, 6).join("\\"));
  }
  for (const m of text.matchAll(/(?:^|[\s"'`(])(\/(?:Users|home)\/[^/\s]+\/(?:Dev|Projects|Code|Repos|src)[^\s"'<>|`\r\n]{1,90})/g)) {
    const cleaned = m[1].replace(/[.,;:)\]]+$/, "");
    pathsSet.add(cleaned.split("/").slice(0, 6).join("/"));
  }
}

function extractTextFromClaudeContent(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("\n")
      .trim();
  }
  return "";
}

function classifyAndBuild({
  harness,
  sessionId,
  firstAt,
  lastAt,
  totalMB,
  tempMB,
  logsMB,
  ageHours,
  memoryStatus,
  stepCount,
  userInputs,
  assistantReplies,
  modifiedFiles,
  detectedPaths,
  detectedRepos,
  artifacts,
  parentId,
  isSubagent,
  isWorker,
  wikiIndex,
  opts,
}) {
  const parentDistilled = Boolean(parentId && getMemoryStatus(parentId, wikiIndex) === "Distilled");
  const totalUserChars = userInputs.reduce((sum, s) => sum + s.length, 0);

  let verdict = "NEEDS_DISTILL";
  let reason = "";
  if (!opts.force && (sessionId.toLowerCase() === opts.activeId || ageHours < opts.minAgeHours)) {
    verdict = "SKIP_ACTIVE";
    reason = sessionId.toLowerCase() === opts.activeId ? "active conversation" : `recent (${ageHours.toFixed(1)}h < ${opts.minAgeHours}h)`;
  } else if (!opts.force && memoryStatus === "Distilled") {
    verdict = "SKIP_DISTILLED";
    reason = "already distilled in ai-memory";
  } else if (isSubagent) {
    verdict = "SKIP_SUBAGENT";
    reason = parentDistilled ? `child of distilled parent ${parentId}` : parentId ? `child of ${parentId} (parent not distilled yet)` : "sidechain/subagent session";
  } else if (isWorker && !opts.force) {
    verdict = "SKIP_WORKFLOW_WORKER";
    reason = `ephemeral batch worker (${stepCount} steps)`;
  } else if (
    !opts.force &&
    (userInputs.length === 0 || (userInputs.length <= 1 && totalUserChars < 120 && artifacts.length === 0 && assistantReplies.length === 0 && stepCount < 10))
  ) {
    verdict = "SKIP_TRIVIAL";
    reason = `low signal (${userInputs.length} prompts, ${stepCount} steps, ${artifacts.length} artifacts)`;
  } else {
    reason = `${userInputs.length} prompts, ${stepCount} steps, ${modifiedFiles.size} modified files, ${artifacts.length} artifacts`;
  }

  let digestMarkdown = "";
  if (verdict === "NEEDS_DISTILL" || opts.force) {
    digestMarkdown = buildDigest({
      harness,
      sessionId,
      firstAt,
      lastAt,
      totalMB,
      tempMB,
      logsMB,
      memoryStatus,
      stepCount,
      detectedPaths: [...detectedPaths].slice(0, 8),
      detectedRepos: [...detectedRepos].slice(0, 8),
      modifiedFiles: [...modifiedFiles].slice(0, 15),
      artifacts,
      userInputs,
      assistantReplies,
    });
  }

  const digestBytes = Buffer.byteLength(digestMarkdown, "utf8");
  return {
    harness,
    sessionId,
    verdict,
    reason,
    kind: isSubagent ? "Subagent" : isWorker ? "WorkflowWorker" : userInputs.length > 0 ? "User" : "Unknown",
    parentId,
    parentDistilled,
    memoryStatus,
    totalMB,
    tempMB,
    logsMB,
    ageHours: Number(ageHours.toFixed(1)),
    stepCount,
    promptCount: userInputs.length,
    artifactCount: artifacts.length,
    digestBytes,
    recommendedTier: digestBytes > 0 ? (digestBytes <= 2800 ? "fast_lite (Haiku / Flash-Lite)" : "fast (Haiku / Flash)") : null,
    digestMarkdown,
  };
}

async function parseAntigravitySession(sessionDir, sessionId, wikiIndex, opts) {
  const transcriptPath = path.join(sessionDir, ".system_generated", "logs", "transcript.jsonl");
  const stat = fs.existsSync(transcriptPath) ? fs.statSync(transcriptPath) : fs.statSync(sessionDir);
  const ageHours = (Date.now() - stat.mtimeMs) / 3_600_000;
  const totalMB = Number((getDirBytes(sessionDir) / 1_048_576).toFixed(2));
  const tempMB = Number(
    ((getDirBytes(path.join(sessionDir, "scratch")) + getDirBytes(path.join(sessionDir, "browser_sandbox"))) / 1_048_576).toFixed(2)
  );
  const logsMB = Number((getDirBytes(path.join(sessionDir, ".system_generated")) / 1_048_576).toFixed(2));
  const memoryStatus = getMemoryStatus(sessionId, wikiIndex);

  const artifacts = [];
  for (const ent of fs.readdirSync(sessionDir, { withFileTypes: true })) {
    if (ent.isFile() && ent.name.endsWith(".md")) {
      try {
        const body = fs.readFileSync(path.join(sessionDir, ent.name), "utf8");
        const headings = body.split(/\r?\n/).filter((l) => /^#{1,3}\s+/.test(l)).slice(0, 8);
        artifacts.push({
          name: ent.name,
          kb: Number((Buffer.byteLength(body, "utf8") / 1024).toFixed(1)),
          headings,
          excerpt: clip(body.replace(/^#+\s+.*$/gm, ""), 350),
        });
      } catch { /* skip unreadable */ }
    }
  }

  const userInputs = [];
  const assistantReplies = [];
  const modifiedFiles = new Set();
  const detectedPaths = new Set();
  const detectedRepos = new Set();
  let parentId = "";
  let isWorkflowWorker = false;
  let calledFinishTool = false;
  let stepCount = 0;
  let firstAt = "";
  let lastAt = "";

  if (fs.existsSync(transcriptPath)) {
    const rl = readline.createInterface({
      input: fs.createReadStream(transcriptPath, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    for await (const line of rl) {
      if (!line.trim()) continue;
      let rec;
      try { rec = JSON.parse(line); } catch { continue; }
      stepCount++;
      if (rec.created_at) {
        if (!firstAt) firstAt = rec.created_at;
        lastAt = rec.created_at;
      }
      if (rec.type === "USER_INPUT") {
        const rawContent = String(rec.content || "");
        if (rawContent.includes("When you are done, call the finish tool with your result.")) {
          isWorkflowWorker = true;
        }
        const cleaned = cleanUserText(rawContent);
        if (cleaned) {
          userInputs.push(cleaned);
          collectRefs(cleaned, detectedPaths, detectedRepos);
        }
      } else if (rec.type === "SYSTEM_MESSAGE" && userInputs.length === 0 && !parentId) {
        const sm = String(rec.content || "").match(/sender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
        if (sm) parentId = sm[1].toLowerCase();
      } else if (rec.type === "PLANNER_RESPONSE") {
        if (Array.isArray(rec.tool_calls)) {
          for (const tc of rec.tool_calls) {
            const name = String(tc?.name || "");
            if (name === "finish") calledFinishTool = true;
            const args = tc?.args || {};
            if (/^(write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content)$/i.test(name)) {
              const rawPath = args.Path || args.TargetFile || args.path || "";
              const cleanPath = String(rawPath).replace(/^"|"$/g, "");
              if (cleanPath && !cleanPath.includes("\\scratch\\") && !cleanPath.includes("/scratch/")) {
                modifiedFiles.add(cleanPath);
                collectRefs(cleanPath, detectedPaths, detectedRepos);
              }
            }
          }
        }
        const reply = typeof rec.content === "string" ? rec.content.trim() : "";
        if (reply.length >= 80) {
          assistantReplies.push(reply);
          collectRefs(reply, detectedPaths, detectedRepos);
        }
      }
    }
  }

  return classifyAndBuild({
    harness: "antigravity",
    sessionId,
    firstAt,
    lastAt,
    totalMB,
    tempMB,
    logsMB,
    ageHours,
    memoryStatus,
    stepCount,
    userInputs,
    assistantReplies,
    modifiedFiles,
    detectedPaths,
    detectedRepos,
    artifacts,
    parentId,
    isSubagent: userInputs.length === 0 && Boolean(parentId),
    isWorker: isWorkflowWorker || (calledFinishTool && userInputs.length <= 1 && assistantReplies.length === 0),
    wikiIndex,
    opts,
  });
}

async function parseClaudeSession(jsonlFile, sessionId, wikiIndex, opts) {
  const stat = fs.statSync(jsonlFile);
  const ageHours = (Date.now() - stat.mtimeMs) / 3_600_000;
  const totalMB = Number((stat.size / 1_048_576).toFixed(2));
  const memoryStatus = getMemoryStatus(sessionId, wikiIndex);

  const userInputs = [];
  const assistantReplies = [];
  const modifiedFiles = new Set();
  const detectedPaths = new Set();
  const detectedRepos = new Set();
  let isSidechain = false;
  let stepCount = 0;
  let firstAt = "";
  let lastAt = "";

  const rl = readline.createInterface({
    input: fs.createReadStream(jsonlFile, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    if (!line.trim()) continue;
    let rec;
    try { rec = JSON.parse(line); } catch { continue; }
    stepCount++;
    if (rec.isSidechain === true) isSidechain = true;
    if (rec.timestamp) {
      if (!firstAt) firstAt = rec.timestamp;
      lastAt = rec.timestamp;
    }
    if (typeof rec.cwd === "string" && rec.cwd) detectedPaths.add(rec.cwd);

    if (rec.type === "user" && rec.message) {
      const txt = extractTextFromClaudeContent(rec.message.content);
      if (txt) {
        userInputs.push(txt);
        collectRefs(txt, detectedPaths, detectedRepos);
      }
    } else if (rec.type === "assistant" && rec.message) {
      const content = rec.message.content;
      if (Array.isArray(content)) {
        for (const block of content) {
          if (block?.type === "tool_use" && /^(Write|Edit|MultiEdit|NotebookEdit)$/i.test(String(block.name || ""))) {
            const fp = block.input?.file_path || block.input?.path || "";
            if (fp) {
              modifiedFiles.add(String(fp));
              collectRefs(String(fp), detectedPaths, detectedRepos);
            }
          }
        }
      }
      const reply = extractTextFromClaudeContent(content);
      if (reply.length >= 80) {
        assistantReplies.push(reply);
        collectRefs(reply, detectedPaths, detectedRepos);
      }
    }
  }

  return classifyAndBuild({
    harness: "claude",
    sessionId,
    firstAt,
    lastAt,
    totalMB,
    tempMB: 0,
    logsMB: totalMB,
    ageHours,
    memoryStatus,
    stepCount,
    userInputs,
    assistantReplies,
    modifiedFiles,
    detectedPaths,
    detectedRepos,
    artifacts: [],
    parentId: "",
    isSubagent: isSidechain,
    isWorker: false,
    wikiIndex,
    opts,
  });
}

function buildDigest(d) {
  const lines = [
    `# Session Pre-Digest (${d.harness}): ${d.sessionId}`,
    `- **Period:** ${(d.firstAt || "?").slice(0, 10)} to ${(d.lastAt || "?").slice(0, 10)} | **Steps:** ${d.stepCount} | **Size:** ${d.totalMB} MB (temp ${d.tempMB} MB, logs ${d.logsMB} MB)`,
    `- **Current ai-memory status:** ${d.memoryStatus}`,
  ];
  if (d.detectedRepos.length) lines.push(`- **GitHub repos:** ${d.detectedRepos.join(", ")}`);
  if (d.detectedPaths.length) lines.push(`- **Workspace paths:** ${d.detectedPaths.join(" | ")}`);
  if (d.modifiedFiles.length) lines.push(`- **Files touched (${d.modifiedFiles.length}):** ${d.modifiedFiles.map((f) => path.basename(f)).join(", ")}`);

  if (d.artifacts.length) {
    lines.push("", "## Top-Level Artifacts");
    for (const a of d.artifacts.slice(0, 5)) {
      lines.push(`- **${a.name}** (${a.kb} KB): ${a.headings.slice(0, 4).join(" / ") || a.excerpt}`);
    }
  }

  if (d.userInputs.length) {
    lines.push("", "## User Requests");
    const sampled = d.userInputs.length <= 10
      ? d.userInputs
      : [...d.userInputs.slice(0, 5), ...d.userInputs.slice(-5)];
    sampled.forEach((u, i) => lines.push(`${i + 1}. ${clip(u, 220)}`));
  }

  if (d.assistantReplies.length) {
    lines.push("", "## Final Substantive Outcomes");
    const picked = d.assistantReplies.length <= 3
      ? d.assistantReplies
      : [d.assistantReplies[0], ...d.assistantReplies.slice(-2)];
    picked.forEach((r, i) => lines.push(`### Outcome ${i + 1}\n${clip(r, 750)}`));
  }

  let out = lines.join("\n");
  if (out.length > MAX_DIGEST_CHARS) {
    out = out.slice(0, MAX_DIGEST_CHARS - 24) + "\n\n[...digest truncated...]";
  }
  return out;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const wikiIndex = indexWiki(opts.wikiDir);
  if (opts.outDir) fs.mkdirSync(opts.outDir, { recursive: true });

  const results = [];
  const wantAgy = opts.source === "auto" || opts.source === "antigravity";
  const wantClaude = opts.source === "auto" || opts.source === "claude";

  if (wantAgy && fs.existsSync(opts.brainDir)) {
    const ids = opts.sessions.length > 0
      ? opts.sessions
      : fs.readdirSync(opts.brainDir, { withFileTypes: true })
          .filter((e) => e.isDirectory() && UUID_RE.test(e.name))
          .map((e) => e.name);

    for (const id of ids) {
      const dir = path.join(opts.brainDir, id);
      if (!fs.existsSync(dir)) continue;
      const item = await parseAntigravitySession(dir, id, wikiIndex, opts);
      if (opts.minMB > 0 && item.totalMB < opts.minMB && opts.sessions.length === 0) continue;
      let digestPath = null;
      if (item.digestMarkdown && opts.outDir) {
        digestPath = path.join(opts.outDir, `${id}.digest.md`);
        fs.writeFileSync(digestPath, item.digestMarkdown, "utf8");
      }
      const { digestMarkdown, ...summary } = item;
      results.push({ ...summary, digestPath, ...(opts.sessions.length === 1 && !opts.outDir && !opts.json ? { digestMarkdown } : {}) });
    }
  }

  if (wantClaude && fs.existsSync(opts.claudeDir)) {
    const jsonlFiles = walkFiles(opts.claudeDir).filter((f) => f.endsWith(".jsonl"));
    for (const file of jsonlFiles) {
      const id = path.basename(file, ".jsonl");
      if (opts.sessions.length > 0 && !opts.sessions.includes(id)) continue;
      const item = await parseClaudeSession(file, id, wikiIndex, opts);
      if (opts.minMB > 0 && item.totalMB < opts.minMB && opts.sessions.length === 0) continue;
      let digestPath = null;
      if (item.digestMarkdown && opts.outDir) {
        digestPath = path.join(opts.outDir, `${id}.digest.md`);
        fs.writeFileSync(digestPath, item.digestMarkdown, "utf8");
      }
      const { digestMarkdown, ...summary } = item;
      results.push({ ...summary, digestPath, ...(opts.sessions.length === 1 && !opts.outDir && !opts.json ? { digestMarkdown } : {}) });
    }
  }

  const counts = {};
  for (const r of results) counts[r.verdict] = (counts[r.verdict] || 0) + 1;
  const needsDistill = results.filter((r) => r.verdict === "NEEDS_DISTILL");
  const prunableSubagents = results.filter((r) => r.verdict === "SKIP_SUBAGENT" && r.parentDistilled);

  if (opts.json || opts.outDir) {
    process.stdout.write(
      JSON.stringify(
        {
          scanned: results.length,
          counts,
          needsDistill: needsDistill.map((r) => ({
            harness: r.harness,
            sessionId: r.sessionId,
            totalMB: r.totalMB,
            digestBytes: r.digestBytes,
            recommendedTier: r.recommendedTier,
            digestPath: r.digestPath,
            reason: r.reason,
          })),
          prunableSubagents: prunableSubagents.map((r) => ({
            sessionId: r.sessionId,
            parentId: r.parentId,
            totalMB: r.totalMB,
          })),
          ...(opts.all ? { sessions: results.map(({ digestMarkdown, ...rest }) => rest) } : {}),
        },
        null,
        2
      ) + "\n"
    );
    return;
  }

  if (opts.sessions.length === 1 && results[0]?.digestMarkdown) {
    process.stdout.write(results[0].digestMarkdown + "\n");
    return;
  }

  console.log(`Scanned ${results.length} sessions (0 AI tokens):`);
  for (const [k, v] of Object.entries(counts)) console.log(`  ${k}: ${v}`);
  if (needsDistill.length) {
    console.log("\nSessions needing fast-tier distillation:");
    for (const r of needsDistill) {
      console.log(`  - [${r.harness}] ${r.sessionId} (${r.totalMB} MB -> ${r.digestBytes} B digest, tier=${r.recommendedTier}) — ${r.reason}`);
    }
  } else {
    console.log("\nZero sessions need AI distillation.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
