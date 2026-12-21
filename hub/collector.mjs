// Zero-dependency real-time local telemetry collector for AI_Use_Enhancer Control Hub.
// Aggregates:
//   1. Token usage, cache-hit rates, models, and projects from Antigravity (~/.gemini/antigravity/brain)
//      and Claude Code (~/.claude/projects).
//   2. Live ai-memory runtime telemetry (`ai-memory status --json`, `list-projects`, Git-backed wiki + graph).
//   3. Local environment health (CLI toolchain, plugins, rules, hooks, and disk / Distill-Before-Delete status).

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { promisify } from "node:util";
import { buildKnowledgeGraph } from "./demo-data.mjs";

const execFileAsync = promisify(execFile);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_GLOBAL_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const HEURISTIC_MARKER = "_Synthesised by ai-memory (M3, no-LLM heuristic)._";

export function defaultPaths() {
  const home = os.homedir();
  const wikiDir =
    process.platform === "win32"
      ? path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "ai-memory", "wiki")
      : path.join(process.env.XDG_DATA_HOME || path.join(home, ".local", "share"), "ai-memory", "wiki");
  return {
    home,
    brainDir: path.join(home, ".gemini", "antigravity", "brain"),
    claudeProjectsDir: path.join(home, ".claude", "projects"),
    geminiConfigDir: path.join(home, ".gemini", "config"),
    claudeConfigDir: path.join(home, ".claude"),
    codeGraphLogPath: path.join(home, ".ai-use-enhancer", "code-graph-usage.jsonl"),
    wikiDir,
  };
}

export function normalizeModel(rawModel) {
  const raw = String(rawModel || "unknown").trim();
  const low = raw.toLowerCase();
  if (!raw || low === "unknown") return { label: "Unknown", tier: "Balanced", raw };
  if (low.includes("neon")) return { label: "Gemini 4 Neon", tier: "Frontier", raw };
  if (low.includes("hydrogen")) return { label: "Gemini 4 Hydrogen", tier: "Fast", raw };
  if (low.includes("carbon")) return { label: "Gemini 4 Carbon", tier: "Balanced", raw };
  if (low.includes("flash-lite") || low.includes("flash_lite")) return { label: "Gemini Flash-Lite", tier: "Fast", raw };
  if (low.includes("flash")) return { label: "Gemini Flash", tier: "Fast", raw };
  if (low.includes("gemini") && low.includes("pro")) return { label: "Gemini Pro", tier: "Frontier", raw };
  if (low.includes("opus")) return { label: "Claude Opus", tier: "Frontier", raw };
  if (low.includes("sonnet")) return { label: "Claude Sonnet", tier: "Balanced", raw };
  if (low.includes("haiku")) return { label: "Claude Haiku", tier: "Fast", raw };
  if (low.includes("gpt-5") || low.includes("o3") || low.includes("o1")) return { label: raw.split("-").slice(0, 2).join(" ").toUpperCase(), tier: "Frontier", raw };
  if (low.includes("mini") || low.includes("nano")) return { label: raw, tier: "Fast", raw };
  return { label: raw, tier: "Balanced", raw };
}

async function execQuiet(bin, args, timeout = 5000) {
  try {
    const cmd = process.platform === "win32" && bin === "biome" ? "cmd.exe" : bin;
    const finalArgs = process.platform === "win32" && bin === "biome" ? ["/d", "/s", "/c", "biome", ...args] : args;
    const { stdout, stderr } = await execFileAsync(cmd, finalArgs, { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
    return { ok: true, stdout: stdout || "", stderr: stderr || "" };
  } catch (err) {
    return { ok: false, stdout: err.stdout || "", stderr: err.stderr || err.message || "" };
  }
}

function walkFiles(dir, acc = []) {
  if (!dir || !fs.existsSync(dir)) return acc;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, acc);
    else if (ent.isFile()) acc.push(full);
  }
  return acc;
}

function getDirBytes(dir) {
  if (!dir || !fs.existsSync(dir)) return 0;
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

function parseFrontmatter(mdText) {
  const fm = { title: "", kind: "", tier: "", tags: [], entities: [], summary: "", updatedAt: "" };
  const m = mdText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) {
    const h1 = mdText.match(/^#\s+(.+)$/m);
    if (h1) fm.title = h1[1].trim();
    return fm;
  }
  const block = m[1];
  let listKey = "";
  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (/^\s*-\s+/.test(line) && listKey) {
      const val = line.replace(/^\s*-\s+/, "").trim().replace(/^['"]|['"]$/g, "");
      if (val && (listKey === "tags" || listKey === "entities")) fm[listKey].push(val);
      continue;
    }
    listKey = "";
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) {
      const genAt = line.match(/^\s+at:\s*(.+)$/);
      if (genAt) fm.updatedAt = genAt[1].trim();
      continue;
    }
    const key = kv[1];
    const val = kv[2].trim().replace(/^['"]|['"]$/g, "");
    if (key === "tags" || key === "entities") {
      if (val.startsWith("[") && val.endsWith("]")) {
        fm[key] = val.slice(1, -1).split(",").map((s) => s.trim().replace(/^['"]|['"]$/g, "")).filter(Boolean);
      } else {
        listKey = key;
      }
    } else if (key === "title") fm.title = val;
    else if (key === "kind") fm.kind = val;
    else if (key === "tier") fm.tier = val;
    else if (key === "summary") fm.summary = val;
  }
  if (!fm.title) {
    const h1 = mdText.match(/^#\s+(.+)$/m);
    if (h1) fm.title = h1[1].trim();
  }
  return fm;
}

function parseListProjectsOutput(stdout) {
  const projects = [];
  const idToName = new Map();
  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || /^(WORKSPACE|ESPAÇO|---)/i.test(trimmed)) continue;
    const m = trimmed.match(/^(\S+)\s+(\S+)\s+([0-9a-f-]{36})\s+(\d+)\s+(\S.*)$/i);
    if (!m) continue;
    const [, workspace, name, projectId, pagesStr, updatedAt] = m;
    const pages = Number(pagesStr);
    idToName.set(projectId.toLowerCase(), name);
    projects.push({
      workspace,
      name,
      projectId,
      pages,
      updatedAt: updatedAt === "-" ? null : updatedAt,
    });
  }
  return { projects, idToName };
}

function inferProjectFromText(text) {
  if (!text) return "";
  // 1. Dev/Projects/<name> or Projects/<name>
  const devMatch = text.match(/(?:Dev|Projects|Code|Repos)[\\/](?:Projects[\\/])?([A-Za-z0-9._-]{2,64})(?:[\\/]|["'\s`]|$)/i);
  if (devMatch && !/^(Projects|Dev|src|scripts|docs|templates)$/i.test(devMatch[1])) {
    return devMatch[1];
  }
  // 2. GitHub repo owner/repo
  const ghMatch = text.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  if (ghMatch) return ghMatch[1].replace(/\.git$/i, "").split("/")[1];
  // 3. Explicit folder under common local workspace/user roots
  const dlMatch = text.match(/(?:Downloads|Documents|Desktop|Workspaces|Repos)[\\/]([A-Za-z0-9 ._-]{2,48})(?:[\\/]|["'\s`]|$)/i);
  if (dlMatch) return dlMatch[1].trim().replace(/\s+/g, "-");
  return "";
}

async function collectAiMemory(wikiDir) {
  const [statusRes, projectsRes] = await Promise.all([
    execQuiet("ai-memory", ["status", "--json"], 6000),
    execQuiet("ai-memory", ["list-projects"], 6000),
  ]);

  let rawStatus = null;
  if (statusRes.ok) {
    try {
      const idx = statusRes.stdout.indexOf("{");
      if (idx >= 0) rawStatus = JSON.parse(statusRes.stdout.slice(idx));
    } catch { /* fallback offline */ }
  }

  const { projects, idToName } = projectsRes.ok ? parseListProjectsOutput(projectsRes.stdout) : { projects: [], idToName: new Map() };

  // Also resolve project names from _meta.md inside wiki directories
  const distilledSet = new Set();
  const rawStubSet = new Set();
  const sessionToProject = new Map();
  const wikiPages = [];

  if (fs.existsSync(wikiDir)) {
    for (const file of walkFiles(wikiDir)) {
      if (!file.endsWith(".md")) continue;
      const base = path.basename(file);
      if (base === "_meta.md") {
        try {
          const txt = fs.readFileSync(file, "utf8");
          const dirId = path.basename(path.dirname(file)).toLowerCase();
          const nameM = txt.match(/^(?:name|project|title):\s*(.+)$/mi);
          if (UUID_RE.test(dirId) && nameM && !idToName.has(dirId)) {
            idToName.set(dirId, nameM[1].trim().replace(/^['"]|['"]$/g, ""));
          }
        } catch { /* ignore */ }
      }
    }

    for (const file of walkFiles(wikiDir)) {
      if (!file.endsWith(".md")) continue;
      const base = path.basename(file);
      if (base === "_meta.md" || /^log-\d{4}-\d{2}\.md$/i.test(base)) continue;

      let txt = "";
      let mtimeIso = "";
      try {
        txt = fs.readFileSync(file, "utf8");
        mtimeIso = fs.statSync(file).mtime.toISOString();
      } catch { continue; }

      const relPath = path.relative(wikiDir, file).split(path.sep).join("/");
      const parts = relPath.split("/");
      const maybeProjId = parts.length >= 2 && UUID_RE.test(parts[1]) ? parts[1].toLowerCase() : "";
      const projectName = (maybeProjId && idToName.get(maybeProjId)) || (parts[0] && !UUID_RE.test(parts[0]) ? parts[0] : "default");
      const parentDir = path.basename(path.dirname(file));
      const isHeuristic = txt.includes(HEURISTIC_MARKER);
      const cited = [...new Set([...txt.matchAll(UUID_GLOBAL_RE)].map((m) => m[0].toLowerCase()))];

      if (parentDir === "sessions") {
        const sid = base.slice(0, -3).toLowerCase();
        if (UUID_RE.test(sid)) {
          sessionToProject.set(sid, projectName);
          if (isHeuristic) rawStubSet.add(sid);
          else if (txt.trim()) distilledSet.add(sid);
        }
      } else {
        for (const sid of cited) {
          distilledSet.add(sid);
          if (projectName !== "_global" && !sessionToProject.has(sid)) {
            sessionToProject.set(sid, projectName);
          }
        }
      }

      const fm = parseFrontmatter(txt);
      const bodyOnly = txt.replace(/^---[\s\S]*?---/, "").trim();
      const words = bodyOnly ? bodyOnly.split(/\s+/).length : 0;
      wikiPages.push({
        relPath,
        project: projectName,
        title: fm.title || base.replace(/\.md$/, ""),
        kind: fm.kind || (parentDir === "sessions" ? "session" : "note"),
        tier: fm.tier || (parentDir === "sessions" ? "episodic" : "semantic"),
        tags: fm.tags,
        entities: fm.entities,
        summary: fm.summary,
        words,
        updatedAt: fm.updatedAt || mtimeIso,
        isHeuristic,
        citedSessions: cited,
      });
    }
  }

  wikiPages.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const graph = buildKnowledgeGraph(wikiPages);

  const emb = rawStatus?.providers?.embedding || {};
  const llm = rawStatus?.providers?.llm || {};
  const ing = rawStatus?.ingest || {};
  const st = rawStatus?.storage || {};
  const sp = rawStatus?.spool || {};
  const der = rawStatus?.derived || {};
  const cnt = rawStatus?.counts || {};
  const cons = rawStatus?.consolidation || {};
  const wq = Array.isArray(rawStatus?.write_queue) ? rawStatus.write_queue : [0, 1024];

  return {
    distilledSet,
    rawStubSet,
    sessionToProject,
    aiMemory: {
      online: Boolean(rawStatus),
      version: rawStatus?.version || null,
      bind: rawStatus?.bind || "127.0.0.1:49374",
      authPosture: rawStatus?.auth_posture?.posture || "unknown",
      captureMode: rawStatus?.capture_mode || "unknown",
      okfMigrated: Boolean(rawStatus?.wiki_format?.okf_migrated),
      counts: {
        pagesLatest: cnt.pages_latest ?? wikiPages.length,
        pagesAll: cnt.pages_all ?? wikiPages.length,
        sessions: cnt.sessions ?? 0,
        observations: cnt.observations ?? 0,
      },
      derived: {
        pagesFtsRows: der.pages_fts_rows ?? 0,
        observationsFtsRows: der.observations_fts_rows ?? 0,
        embeddingRows: der.embedding_rows ?? 0,
        missingEmbeddings: der.latest_pages_missing_embeddings ?? 0,
        embedFailuresUnresolved: der.embed_failures_unresolved ?? 0,
        embedModel: emb.provider && emb.model ? `${emb.provider}/${emb.model}` : "none",
        embedDim: emb.dim ?? 0,
        embedStatus: emb.status || "unknown",
        embedLastCallAt: emb.last_call_at || null,
        llmStatus: llm.status || "disabled",
        linksCount: der.links_from_latest_pages ?? 0,
        unresolvedLinks: der.unresolved_links_from_latest_pages ?? 0,
      },
      storage: {
        databaseBytes: st.database_bytes ?? 0,
        reclaimableBytes: st.reclaimable_bytes ?? 0,
        pageSize: st.page_size ?? 4096,
        pageCount: st.page_count ?? 0,
        freelistCount: st.freelist_count ?? 0,
        freeBytes: st.data_dir_free_bytes ?? 0,
      },
      spool: {
        pending: sp.pending ?? 0,
        oldestAgeMs: sp.oldest_age_ms ?? 0,
        retriesTotal: sp.retries_total ?? 0,
        capacity: sp.capacity ?? 10000,
      },
      writeQueue: { used: wq[0] ?? 0, capacity: wq[1] ?? 1024 },
      consolidation: {
        pending: cons.pending ?? 0,
        running: cons.running ?? 0,
        completed: cons.completed ?? 0,
        failed: cons.failed ?? 0,
      },
      ingest: {
        accepted: ing.accepted ?? 0,
        stored: ing.stored ?? 0,
        droppedByPolicy: ing.dropped_by_policy ?? 0,
        failed: ing.failed ?? 0,
        droppedUnauthorized: ing.dropped_unauthorized ?? 0,
        droppedCollision: ing.dropped_collision ?? 0,
        droppedInvalid: ing.dropped_invalid ?? 0,
        shedSaturated: ing.shed_saturated ?? 0,
        shedRateLimited: ing.shed_rate_limited ?? 0,
      },
      projects: projects.filter((p) => p.pages > 0 || p.name === "_global"),
      allProjectsCount: projects.length,
      wikiPages,
      graph,
    },
  };
}

async function collectAntigravitySessions(brainDir, memIndex) {
  const records = [];
  const sessions = [];
  let brainTotalBytes = 0;
  let pendingUserDistill = 0;

  if (!fs.existsSync(brainDir)) {
    return { records, sessions, brainTotalBytes, pendingUserDistill };
  }

  const dirs = fs.readdirSync(brainDir, { withFileTypes: true }).filter((d) => d.isDirectory() && UUID_RE.test(d.name));
  const rawSessions = [];

  for (const d of dirs) {
    const sid = d.name.toLowerCase();
    const sDir = path.join(brainDir, d.name);
    const bytes = getDirBytes(sDir);
    brainTotalBytes += bytes;

    const tPath = path.join(sDir, ".system_generated", "logs", "transcript.jsonl");
    if (!fs.existsSync(tPath)) continue;

    const stat = fs.statSync(tPath);
    const ageHours = (Date.now() - stat.mtimeMs) / 3_600_000;
    const buckets = new Map(); // `${day}|${modelRaw}` -> agg
    let firstAt = "";
    let lastAt = "";
    let hasUserInput = false;
    let isWorker = false;
    let parentId = "";
    let inferredProject = memIndex.sessionToProject.get(sid) || "";
    let sampleTextBudget = 0;

    const rl = readline.createInterface({
      input: fs.createReadStream(tPath, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    for await (const line of rl) {
      if (!line.trim()) continue;
      let rec;
      try { rec = JSON.parse(line); } catch { continue; }
      const ts = rec.created_at || "";
      if (ts) {
        if (!firstAt) firstAt = ts;
        lastAt = ts;
      }

      if (rec.type === "USER_INPUT") {
        hasUserInput = true;
        const txt = String(rec.content || "");
        if (txt.includes("When you are done, call the finish tool with your result.")) isWorker = true;
        if (!inferredProject && sampleTextBudget < 8) {
          sampleTextBudget++;
          inferredProject = inferProjectFromText(txt);
        }
      } else if (rec.type === "SYSTEM_MESSAGE" && !hasUserInput && !parentId) {
        const sm = String(rec.content || "").match(/sender=([0-9a-f-]{36})/i);
        if (sm) parentId = sm[1].toLowerCase();
        if (!inferredProject) inferredProject = inferProjectFromText(String(rec.content || ""));
      } else if (rec.type === "PLANNER_RESPONSE") {
        if (!inferredProject && Array.isArray(rec.tool_calls)) {
          for (const tc of rec.tool_calls) {
            const p = tc?.args?.Path || tc?.args?.TargetFile || tc?.args?.CommandLine || "";
            const guess = inferProjectFromText(String(p));
            if (guess) { inferredProject = guess; break; }
          }
        }
        const inT = Number(rec.input_tokens || 0);
        const cacheT = Number(rec.cache_read_tokens || 0);
        const outT = Number(rec.output_tokens || 0);
        if (inT > 0 || cacheT > 0 || outT > 0) {
          const day = (ts || stat.mtime.toISOString()).slice(0, 10);
          const modelRaw = String(rec.model || "unknown");
          const key = `${day}|${modelRaw}`;
          let b = buckets.get(key);
          if (!b) {
            const mInfo = normalizeModel(modelRaw);
            b = {
              day,
              timestamp: ts || stat.mtime.toISOString(),
              sessionId: sid,
              harness: "antigravity",
              model: mInfo.label,
              modelRaw: mInfo.raw,
              tier: mInfo.tier,
              inputTokens: 0,
              cacheReadTokens: 0,
              outputTokens: 0,
              steps: 0,
            };
            buckets.set(key, b);
          }
          b.inputTokens += inT;
          b.cacheReadTokens += cacheT;
          b.outputTokens += outT;
          b.steps += 1;
        }
      }
    }

    const kind = isWorker ? "WorkflowWorker" : hasUserInput ? "User" : parentId ? "Subagent" : "Unknown";
    const memoryStatus = memIndex.distilledSet.has(sid) ? "Distilled" : memIndex.rawStubSet.has(sid) ? "RawStub" : "None";
    if (kind === "User" && memoryStatus !== "Distilled" && ageHours >= 24) pendingUserDistill++;

    rawSessions.push({
      sid,
      kind,
      parentId,
      memoryStatus,
      inferredProject,
      firstAt: firstAt || stat.mtime.toISOString(),
      lastAt: lastAt || stat.mtime.toISOString(),
      totalMB: Number((bytes / 1_048_576).toFixed(2)),
      buckets: [...buckets.values()],
    });
  }

  // Second pass: inherit project name for subagents from their parent session
  const sidProjectMap = new Map(rawSessions.filter((s) => s.inferredProject).map((s) => [s.sid, s.inferredProject]));
  for (const s of rawSessions) {
    let proj = s.inferredProject || (s.parentId ? sidProjectMap.get(s.parentId) : "") || "";
    if (!proj) proj = s.kind === "WorkflowWorker" ? "batch-workflows" : "general-workspace";

    let totalIn = 0, totalCache = 0, totalOut = 0, totalSteps = 0;
    let topModel = "Unknown", topTier = "Balanced", topModelTokens = -1;
    for (const b of s.buckets) {
      b.project = proj;
      records.push(b);
      totalIn += b.inputTokens;
      totalCache += b.cacheReadTokens;
      totalOut += b.outputTokens;
      totalSteps += b.steps;
      const tot = b.inputTokens + b.cacheReadTokens + b.outputTokens;
      if (tot > topModelTokens) {
        topModelTokens = tot;
        topModel = b.model;
        topTier = b.tier;
      }
    }

    if (totalSteps > 0 || s.totalMB >= 0.05) {
      sessions.push({
        sessionId: s.sid,
        harness: "antigravity",
        project: proj,
        kind: s.kind,
        memoryStatus: s.memoryStatus,
        primaryModel: topModel,
        primaryTier: topTier,
        firstAt: s.firstAt,
        lastAt: s.lastAt,
        day: s.lastAt.slice(0, 10),
        inputTokens: totalIn,
        cacheReadTokens: totalCache,
        outputTokens: totalOut,
        steps: totalSteps,
        totalMB: s.totalMB,
      });
    }
  }

  return { records, sessions, brainTotalBytes, pendingUserDistill };
}

async function collectClaudeSessions(claudeProjectsDir, memIndex) {
  const records = [];
  const sessions = [];
  if (!fs.existsSync(claudeProjectsDir)) return { records, sessions };

  const files = walkFiles(claudeProjectsDir).filter((f) => f.endsWith(".jsonl"));
  for (const file of files) {
    const sid = path.basename(file, ".jsonl").toLowerCase();
    const stat = fs.statSync(file);
    const buckets = new Map();
    let firstAt = "";
    let lastAt = "";
    let project = path.basename(path.dirname(file));
    let isSidechain = false;

    const rl = readline.createInterface({
      input: fs.createReadStream(file, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    for await (const line of rl) {
      if (!line.trim()) continue;
      let rec;
      try { rec = JSON.parse(line); } catch { continue; }
      if (rec.isSidechain === true) isSidechain = true;
      if (rec.cwd && typeof rec.cwd === "string") project = path.basename(rec.cwd) || project;
      const ts = rec.timestamp || "";
      if (ts) {
        if (!firstAt) firstAt = ts;
        lastAt = ts;
      }
      const usage = rec.message?.usage;
      if (rec.type === "assistant" && usage) {
        const inT = Number(usage.input_tokens || 0) + Number(usage.cache_creation_input_tokens || 0);
        const cacheT = Number(usage.cache_read_input_tokens || 0);
        const outT = Number(usage.output_tokens || 0);
        const modelRaw = String(rec.message?.model || "claude-unknown");
        const day = (ts || stat.mtime.toISOString()).slice(0, 10);
        const key = `${day}|${modelRaw}`;
        let b = buckets.get(key);
        if (!b) {
          const mInfo = normalizeModel(modelRaw);
          b = {
            day,
            timestamp: ts || stat.mtime.toISOString(),
            sessionId: sid,
            harness: "claude",
            project,
            model: mInfo.label,
            modelRaw: mInfo.raw,
            tier: mInfo.tier,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            steps: 0,
          };
          buckets.set(key, b);
        }
        b.inputTokens += inT;
        b.cacheReadTokens += cacheT;
        b.outputTokens += outT;
        b.steps += 1;
      }
    }

    let totalIn = 0, totalCache = 0, totalOut = 0, totalSteps = 0;
    let topModel = "Claude", topTier = "Balanced", topTok = -1;
    for (const b of buckets.values()) {
      b.project = project;
      records.push(b);
      totalIn += b.inputTokens;
      totalCache += b.cacheReadTokens;
      totalOut += b.outputTokens;
      totalSteps += b.steps;
      const tot = b.inputTokens + b.cacheReadTokens + b.outputTokens;
      if (tot > topTok) { topTok = tot; topModel = b.model; topTier = b.tier; }
    }

    if (totalSteps > 0) {
      sessions.push({
        sessionId: sid,
        harness: "claude",
        project,
        kind: isSidechain ? "Subagent" : "User",
        memoryStatus: memIndex.distilledSet.has(sid) ? "Distilled" : memIndex.rawStubSet.has(sid) ? "RawStub" : "None",
        primaryModel: topModel,
        primaryTier: topTier,
        firstAt: firstAt || stat.mtime.toISOString(),
        lastAt: lastAt || stat.mtime.toISOString(),
        day: (lastAt || stat.mtime.toISOString()).slice(0, 10),
        inputTokens: totalIn,
        cacheReadTokens: totalCache,
        outputTokens: totalOut,
        steps: totalSteps,
        totalMB: Number((stat.size / 1_048_576).toFixed(2)),
      });
    }
  }

  return { records, sessions };
}

let cachedToolchain = null;
let cachedToolchainAt = 0;

async function collectToolchain() {
  if (cachedToolchain && Date.now() - cachedToolchainAt < 300_000) return cachedToolchain;
  const specs = [
    { name: "node", category: "Web/TS", args: ["-v"] },
    { name: "pnpm", category: "Web/TS", args: ["-v"] },
    { name: "biome", category: "Web/TS", args: ["--version"] },
    { name: "fnm", category: "Web/TS", args: ["--version"] },
    { name: "python", category: "Python", args: ["--version"] },
    { name: "uv", category: "Python", args: ["--version"] },
    { name: "ruff", category: "Python", args: ["--version"] },
    { name: "git", category: "Core CLI", args: ["--version"] },
    { name: "gh", category: "Core CLI", args: ["--version"] },
    { name: "rg", category: "Core CLI", args: ["--version"] },
    { name: "fd", category: "Core CLI", args: ["--version"] },
    { name: "jq", category: "Core CLI", args: ["--version"] },
    { name: "fzf", category: "Core CLI", args: ["--version"] },
    { name: "delta", category: "Core CLI", args: ["--version"] },
    { name: "pwsh", category: "Shell", args: ["-v"] },
    { name: "ai-memory", category: "AI Runtime", args: ["-V"] },
    { name: "agy", category: "AI Runtime", args: ["--version"] },
  ];

  cachedToolchain = await Promise.all(
    specs.map(async (s) => {
      const res = await execQuiet(s.name, s.args, 3000);
      if (!res.ok) return { name: s.name, category: s.category, status: "missing", version: null };
      const firstLine = (res.stdout || res.stderr).split(/\r?\n/).find((l) => l.trim()) || "";
      const vMatch = firstLine.match(/v?\d+\.\d+(?:\.\d+)?/);
      return { name: s.name, category: s.category, status: "ok", version: vMatch ? vMatch[0] : firstLine.slice(0, 28) };
    })
  );
  cachedToolchainAt = Date.now();
  return cachedToolchain;
}

function collectPluginsRulesHooks(paths) {
  const plugins = [];
  const rules = [];
  const hooks = [];

  // Antigravity plugins
  const agyPluginsDir = path.join(paths.geminiConfigDir, "plugins");
  if (fs.existsSync(agyPluginsDir)) {
    for (const ent of fs.readdirSync(agyPluginsDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const pDir = path.join(agyPluginsDir, ent.name);
      const skillFiles = walkFiles(path.join(pDir, "skills")).filter((f) => path.basename(f) === "SKILL.md");
      let slashOnly = 0;
      for (const sf of skillFiles) {
        try {
          const head = fs.readFileSync(sf, "utf8").slice(0, 2500);
          const fm = head.match(/^---\r?\n([\s\S]*?)\r?\n---/);
          if (fm && /disable-model-invocation:\s*true/i.test(fm[1])) slashOnly++;
        } catch { /* ignore */ }
      }
      const hasHooks = fs.existsSync(path.join(pDir, "hooks.json"));
      plugins.push({
        name: ent.name,
        harness: "antigravity",
        skills: skillFiles.length,
        slashOnly,
        hooks: hasHooks ? 1 : 0,
        status: "active",
      });
    }
  }

  // Global rules (Antigravity + Claude Code)
  const agyRulesDir = path.join(paths.geminiConfigDir, "rules");
  if (fs.existsSync(agyRulesDir)) {
    for (const f of fs.readdirSync(agyRulesDir).filter((x) => x.endsWith(".md"))) {
      const st = fs.statSync(path.join(agyRulesDir, f));
      rules.push({ name: f, harness: "antigravity", bytes: st.size, estTokens: Math.round(st.size / 4) });
    }
  }
  const claudeRule = path.join(paths.claudeConfigDir, "CLAUDE.md");
  if (fs.existsSync(claudeRule)) {
    const st = fs.statSync(claudeRule);
    rules.push({ name: "CLAUDE.md", harness: "claude-code", bytes: st.size, estTokens: Math.round(st.size / 4) });
  }

  // Hooks from ~/.gemini/config/hooks.json + plugins/*/hooks.json + ~/.claude/settings.json
  const inspectHookFile = (filePath, sourceLabel) => {
    if (!fs.existsSync(filePath)) return;
    try {
      const obj = JSON.parse(fs.readFileSync(filePath, "utf8"));
      const root = obj.hooks || obj;
      for (const [k, v] of Object.entries(root)) {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          hooks.push({ name: k, event: Object.keys(v).join(" + "), tokenCost: 0, scope: sourceLabel });
        } else if (Array.isArray(v)) {
          hooks.push({ name: sourceLabel, event: k, tokenCost: 0, scope: `${v.length} matcher(s)` });
        }
      }
    } catch { /* ignore */ }
  };
  inspectHookFile(path.join(paths.geminiConfigDir, "hooks.json"), "Antigravity global");
  if (fs.existsSync(agyPluginsDir)) {
    for (const ent of fs.readdirSync(agyPluginsDir, { withFileTypes: true })) {
      if (ent.isDirectory()) inspectHookFile(path.join(agyPluginsDir, ent.name, "hooks.json"), `Plugin ${ent.name}`);
    }
  }
  inspectHookFile(path.join(paths.claudeConfigDir, "settings.json"), "Claude Code");

  return { plugins, rules, hooks };
}

function collectCodeGraph(paths) {
  const agyScript = path.join(paths.geminiConfigDir, "scripts", "code-graph.mjs");
  const claudeScript = path.join(paths.claudeConfigDir, "hooks", "ai-use-enhancer", "code-graph.mjs");
  const scriptPath = fs.existsSync(agyScript) ? agyScript : fs.existsSync(claudeScript) ? claudeScript : "";
  const installed = Boolean(scriptPath);
  const events = [];
  if (paths.codeGraphLogPath && fs.existsSync(paths.codeGraphLogPath)) {
    try {
      const lines = fs.readFileSync(paths.codeGraphLogPath, "utf8").split(/\r?\n/);
      for (const line of lines) {
        if (!line.trim().startsWith("{")) continue;
        try {
          const ev = JSON.parse(line);
          if (ev && ev.cmd && ev.day) {
            events.push({
              ts: String(ev.ts || ""),
              day: String(ev.day),
              cmd: String(ev.cmd),
              project: String(ev.project || "unknown"),
              files: Number(ev.files || 0),
              symbols: Number(ev.symbols || 0),
              estTokensReturned: Number(ev.estTokensReturned || 0),
              avoidedTokens: Number(ev.avoidedTokens || 0),
              durationMs: Number(ev.durationMs || 0),
            });
          }
        } catch { /* skip corrupt line */ }
      }
    } catch { /* ignore unreadable log */ }
  }
  return { installed, scriptPath, events };
}

export async function collectLiveSnapshot(customPaths = {}) {
  const paths = { ...defaultPaths(), ...customPaths };
  const [memData, toolchain] = await Promise.all([
    collectAiMemory(paths.wikiDir),
    collectToolchain(),
  ]);

  const [agy, claude] = await Promise.all([
    collectAntigravitySessions(paths.brainDir, memData),
    collectClaudeSessions(paths.claudeProjectsDir, memData),
  ]);

  const { plugins, rules, hooks } = collectPluginsRulesHooks(paths);
  const codeGraph = collectCodeGraph(paths);
  const records = [...agy.records, ...claude.records];
  const sessions = [...agy.sessions, ...claude.sessions].sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)));

  const harnessesDetected = [];
  if (fs.existsSync(paths.geminiConfigDir) || agy.sessions.length > 0) harnessesDetected.push("antigravity");
  if (fs.existsSync(paths.claudeConfigDir) || claude.sessions.length > 0) harnessesDetected.push("claude-code");

  const freeDiskGB = memData.aiMemory.storage.freeBytes
    ? Number((memData.aiMemory.storage.freeBytes / 1_073_741_824).toFixed(2))
    : null;

  return {
    mode: "live",
    generatedAt: new Date().toISOString(),
    host: {
      platform: `${os.platform()} (${os.arch()})`,
      nodeVersion: process.version,
      harnessesDetected,
      freeDiskGB,
    },
    records,
    sessions,
    aiMemory: memData.aiMemory,
    environment: {
      toolchain,
      plugins,
      rules,
      hooks,
      codeGraph,
      disk: {
        brainTotalMB: Number((agy.brainTotalBytes / 1_048_576).toFixed(1)),
        brainSessions: agy.sessions.length,
        distilledCount: memData.distilledSet.size,
        rawStubCount: memData.rawStubSet.size,
        pendingUserDistill: agy.pendingUserDistill,
        freeDiskGB,
      },
    },
  };
}

export function readSafeWikiPage(wikiDir, relPath) {
  if (!relPath || typeof relPath !== "string" || relPath.includes("..")) return null;
  const root = path.resolve(wikiDir);
  const target = path.resolve(root, relPath);
  if (!target.startsWith(root + path.sep) || !target.endsWith(".md") || !fs.existsSync(target)) {
    return null;
  }
  return fs.readFileSync(target, "utf8");
}
