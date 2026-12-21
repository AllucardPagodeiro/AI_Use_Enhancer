#!/usr/bin/env node
// Cross-platform, dual-harness (Claude Code + Google Antigravity) deterministic lifecycle watchdog & JIT skill router.
// 1. SessionStart: detects active code projects missing CLAUDE.md/AGENTS.md/.ai-memory.toml and offers the starter harness.
// 2. PreInvocation (Antigravity) / UserPromptSubmit (Claude Code):
//    - Matches high-confidence user intent (EN + PT-BR) to installed zero-fixed-token slash-only skills on turn start,
//      handing the model the verified SKILL.md path on demand (0 fixed tokens on non-matching turns).
//    - Watches transcript growth / per-call token intensity to remind /compact before context rot sets in.
//    - Detects long Frontier-only streaks with 0 Fast offload and injects a single 0-token reminder.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOME = path.resolve(os.homedir()).toLowerCase();
const TEMPLATE_DIR =
  process.env.AI_ENHANCER_TEMPLATES_DIR ||
  path.resolve(__dirname, "..", "..", "..", "templates", "project-harness");

const TIER1_STEPS = 35;
const TIER1_BYTES = 120_000;
const TIER2_STEPS = 75;
const TIER2_BYTES = 240_000;
const HEAVY_ACTIVE_PER_CALL = 32_000;
const FRONTIER_STREAK_NUDGE = 10;
const HEAVY_OFFLOAD_ACTIVE = 18_000;
const HEAVY_OFFLOAD_BYTES = 90_000;
const TAIL_BYTES = 65_536;
const MAX_ROUTED_SKILLS_PER_TURN = 2;
// Broader natural-language architectural/exploration intent used ONLY when the open workspace already has .codegraph/graph.json.
const INDEXED_CODEGRAPH_EXPLORE_RE =
  /\b(how\s+does|where\s+is|what\s+(calls|uses|breaks|depends)|trace\s+|como\s+funciona|onde\s+(fica|esta|e\s+usad\w*|foi\s+definid\w*)|o\s+que\s+(quebra|afeta|usa|chama|depende)|fluxo\s+(de|do|da)|arquitetura\s+(de|do|da)|entender\s+(o\s+codigo|a\s+estrutura|esse\s+modulo)|refatorar\s+|refactor\s+)\b/i;

// High-precision EN + PT-BR intent rules for installed zero-fixed-token slash-only skills.
// Tested against diacritic-stripped lowercase user prompts so typed text with or without accents matches cleanly.
const SKILL_INTENT_RULES = [
  { skill: "chrome-extensions", plugin: "modern-web-guidance-plugin", label: "Chrome MV3 extensions", re: /\b(chrome\s+extension|extensao\s+(do\s+|para\s+)?chrome|manifest\s*v3|\bmv3\b|chrome\s+web\s+store|declarativenetrequest)\b/i },
  { skill: "security-audit", plugin: "maintainer-ops", label: "read-only security audit", re: /\b(security\s+audit|auditoria\s+de\s+seguranca|revisao\s+de\s+seguranca|checar\s+seguranca|vulnerabilidad\w*|owasp|pentest|sql\s*injection|path\s+traversal|\bxss\b|\bssrf\b)\b/i },
  { skill: "humanizer", plugin: "maintainer-ops", label: "humanize AI-sounding prose", re: /\b(humaniz\w*|parece\s+(escrito\s+por\s+)?ia|cara\s+de\s+ia|ai[- ]?sounding|soa\s+robotic\w*|texto\s+mais\s+natural|remover\s+tom\s+de\s+ia)\b/i },
  { skill: "pr-post-audit", plugin: "maintainer-ops", label: "post-merge PR verification", re: /\b(pos[- ]?merge|post[- ]?merge|depois\s+do\s+merge|after\s+merg(e|ing)\s+(the\s+)?pr)\b/i },
  { skill: "pr-audit", plugin: "maintainer-ops", label: "deep PR audit via gh CLI", re: /\b(audit(ar)?\s+(esse|este|o)?\s*pr|revisar\s+(esse|este|o)?\s*pr|review\s+(this|the)?\s*pr\b|auditar?\s+pull\s+request)\b/i },
  { skill: "pr", plugin: "mattpocock-skills", label: "PR body & opening workflow", re: /\b(abrir\s+(um\s+)?pr|criar\s+(um\s+)?pr|descricao\s+do\s+pr|write\s+(a\s+)?pr\s+(body|description)|open\s+(a\s+)?pull\s+request|create\s+(a\s+)?pr)\b/i },
  { skill: "github-resolution", plugin: "maintainer-ops", label: "end-to-end GitHub issue fix", re: /\b(resolver?\s+(a\s+)?issue\s*#?\d+|fix\s+(github\s+)?issue\s*#?\d+|resolve\s+issue\s*#?\d+)\b/i },
  { skill: "iss-audit", plugin: "maintainer-ops", label: "GitHub issue triage & audit", re: /\b(triar\s+issues?|triage\s+issues?|auditar?\s+issues?|github\s+issue\s+triage)\b/i },
  { skill: "release", plugin: "maintainer-ops", label: "safe release & changelog checklist", re: /\b((preparar|fazer|criar|publicar)\s+(uma?\s+)?release|(prepare|cut)\s+(a\s+)?release|bump\s+version|gerar\s+changelog|github\s+release)\b/i },
  { skill: "post-refactor", plugin: "maintainer-ops", label: "post-refactor verification sweep", re: /\b(pos[- ]?refactor|post[- ]?refactor|depois\s+d[ao]\s+refatoracao|dead\s+exports?|referencias?\s+orfas?|stale\s+references?)\b/i },
  { skill: "disk-cleanup", plugin: "maintainer-ops", label: "zero-AI disk cleanup & Distill-Before-Delete", re: /\b(limpar?\s+(o\s+)?disco|liberar\s+espaco|disk\s+clean(up)?|limpeza\s+de\s+disco|prune\s+brain)\b/i },
  { skill: "worktrees", plugin: "maintainer-ops", label: "parallel git worktrees", re: /\b(git\s+worktrees?|criar\s+worktree|worktrees?\s+paralel\w*)\b/i },
  { skill: "cli-for-agents", plugin: "maintainer-ops", label: "agent-friendly CLI design", re: /\b(cli\s+para\s+agentes?|cli\s+for\s+agents?|agent[- ]?friendly\s+cli)\b/i },
  { skill: "clonedeps", plugin: "maintainer-ops", label: "shallow-clone upstream deps", re: /\b(clonar\s+dependencia|clone\s+(upstream\s+)?dep(endenc\w*)?|inspecionar\s+codigo[- ]?fonte\s+da\s+lib)\b/i },
  { skill: "correct", plugin: "maintainer-ops", label: "escalate repeated mistakes into code/lint", re: /\b(erro\s+repetid\w*|sempre\s+comete\s+esse\s+erro|de\s+novo\s+esse\s+mesmo\s+erro|mistake\s+keeps\s+happening)\b/i },
  { skill: "verify-this", plugin: "maintainer-ops", label: "baseline-vs-treatment verification", re: /\b(provar?\s+que\s+(melhorou|funciona|esta\s+mais\s+rapido)|antes\s+e\s+depois\s+(com\s+)?benchmark|baseline\s+vs\.?\s+treatment)\b/i },
  { skill: "advisor", plugin: "maintainer-ops", label: "read-only second-opinion checkpoint", re: /\b(segunda\s+opiniao|second\s+opinion|consultar\s+outro\s+modelo|travado\s+nisso|stuck\s+after\s+\d+\s+attempts)\b/i },
  { skill: "reflect", plugin: "maintainer-ops", label: "session retrospective & lessons", re: /\b(retrospectiva\s+da\s+sessao|session\s+retro(spective)?|licoes\s+aprendidas\s+dessa\s+sessao)\b/i },
  { skill: "ponytail-audit", plugin: "ponytail", label: "whole-repo quality & bloat audit", re: /\b(auditoria\s+(completa\s+)?do\s+repo|auditar\s+(o\s+)?repositorio|audit\s+(the\s+)?(whole\s+)?repo|ponytail\s+audit|over[- ]?engineer(ed|ing)\s+audit)\b/i },
  { skill: "ponytail-review", plugin: "ponytail", label: "lean change quality review", re: /\b(ponytail\s+review|revisao\s+enxuta|review\s+for\s+bloat|checar\s+bloat\s+no\s+diff)\b/i },
  { skill: "ponytail-debt", plugin: "ponytail", label: "shortcut debt ledger", re: /\b(shortcut:|ponytail\s+debt|divida\s+de\s+atalhos|debt\s+ledger)\b/i },
  { skill: "prototype", plugin: "mattpocock-skills", label: "throwaway design prototype", re: /\b(prototipo\s+descartavel|throwaway\s+prototype|prototipar\s+rapido|spike\s+to\s+test\s+(a\s+)?design)\b/i },
  { skill: "research", plugin: "mattpocock-skills", label: "primary-source research report", re: /\b(pesquisa\s+profunda|deep\s+research|investigar\s+fontes\s+primarias|research\s+report\s+in\s+markdown)\b/i },
  { skill: "writing-for-agents", plugin: "mattpocock-skills", label: "authoring skills & agent docs", re: /\b((criar|escrever|fazer)\s+(uma?\s+)?skill|write\s+(a\s+)?(new\s+)?skill|author\s+(a\s+)?skill\.md|edit(ar|ing)\s+(agents|claude)\.md)\b/i },
  { skill: "improve-codebase-architecture", plugin: "mattpocock-skills", label: "codebase deepening architecture scan", re: /\b(melhorar\s+a?\s*arquitetura\s+do\s+(projeto|codigo|codebase)|deepening\s+opportunit\w*|improve\s+codebase\s+architecture)\b/i },
  { skill: "to-spec", plugin: "mattpocock-skills", label: "synthesize conversation into spec", re: /\b(transformar\s+(isso\s+)?em\s+(uma?\s+)?spec|turn\s+.*into\s+(a\s+)?spec|gerar\s+(uma?\s+)?especificacao\s+tecnica)\b/i },
  { skill: "to-tickets", plugin: "mattpocock-skills", label: "break plan into tracer-bullet tickets", re: /\b(quebrar\s+(em|o\s+plano\s+em)\s+tickets?|break\s+.*into\s+tickets?|tracer[- ]?bullet\s+tickets?)\b/i },
  { skill: "ai-jail", plugin: "ai-jail-guard", label: "ai-jail-guard & OS sandbox config", re: /\b(ai[- ]?jail|sandbox\s+do\s+os|akitaonrails|ai-jail-guard\.json)\b/i },
  { skill: "local-worker", plugin: "maintainer-ops", label: "selective hybrid delegation to local GPU LLM", re: /\b(local[- ]?qwen|local[- ]?worker|llama[- ]?server|modelo\s+local|gpu\s+local|rtx\s*(3090|4080|4090|5080|5090)|delegar?\s+.*(qwen|local)|ollama\s+worker)\b/i },
  { skill: "code-graph", plugin: "maintainer-ops", label: "local code graph explore & blast-radius analysis", re: /\b(code[- ]?graph|spannercg|grafo\s+de\s+codigo|blast\s+radius|raio\s+de\s+impacto|impact\s+analysis|analise\s+de\s+impacto|quem\s+chama|call\s+path|rastre(ar|ia)\s+o\s+fluxo|codigo\s+morto|dead[- ]?code|dependencias?\s+circulares?|circular\s+dependenc\w*)\b/i },
];

function emit(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handleSessionStart(payload, isClaudeCode) {
  const ws = isClaudeCode
    ? String(payload.cwd || "")
    : Array.isArray(payload.workspacePaths)
      ? String(payload.workspacePaths[0] || "")
      : "";
  if (!ws) return {};

  const wsPath = path.resolve(ws);
  if (wsPath.toLowerCase() === HOME || !fs.existsSync(wsPath)) return {};

  const hasCodeGraph = fs.existsSync(path.join(wsPath, ".codegraph", "graph.json"));
  const hasHarness = ["CLAUDE.md", "AGENTS.md", "GEMINI.md", ".ai-memory.toml", ".agents"].some((f) =>
    fs.existsSync(path.join(wsPath, f))
  );

  const notes = [];
  const cgBin = resolveCodeGraphBin(isClaudeCode);
  if (hasCodeGraph) {
    notes.push(
      `[auto-pilot] Local Code Graph detected (.codegraph/graph.json). Prefer \`node "${cgBin}" explore "<query>" --dir "${wsPath}"\` or \`impact <symbol>\` before multi-turn grep/Read sweeps.`
    );
  }
  if (!hasHarness) {
    const isCodeProject = [
      ".git",
      "package.json",
      "pyproject.toml",
      "requirements.txt",
      "Cargo.toml",
      "go.mod",
      "index.html",
      "src",
    ].some((f) => fs.existsSync(path.join(wsPath, f)));
    if (isCodeProject) {
      notes.push(
        `[auto-pilot] This workspace has no CLAUDE.md, AGENTS.md, or .ai-memory.toml. Offer once (in 1 line) to copy the starter harness from "${TEMPLATE_DIR}" if the user is actively developing this project.`
      );
    }
  }
  if (notes.length === 0) return {};

  const msg = notes.join("\n");
  if (isClaudeCode) {
    return {
      hookSpecificOutput: {
        hookEventName: "SessionStart",
        additionalContext: msg,
      },
    };
  }
  return {
    injectSteps: [{ systemMessage: { systemMessage: msg } }],
  };
}

function loadState(stateFile) {
  const base = { notifiedTier: 0, lastBytes: 0, offloadNudged: false, lastPromptKey: "", routedSkills: [] };
  try {
    if (fs.existsSync(stateFile)) return { ...base, ...JSON.parse(fs.readFileSync(stateFile, "utf8")) };
  } catch {
    // Ignore corrupt temp state.
  }
  return base;
}

function saveState(stateFile, state) {
  try {
    fs.writeFileSync(stateFile, JSON.stringify(state), "utf8");
  } catch {
    // Non-fatal.
  }
}

function extractUserRequest(rawContent) {
  let txt = "";
  if (typeof rawContent === "string") {
    txt = rawContent;
  } else if (Array.isArray(rawContent)) {
    txt = rawContent
      .map((p) => (typeof p === "string" ? p : typeof p?.text === "string" ? p.text : ""))
      .filter(Boolean)
      .join("\n");
  }
  if (!txt) return "";
  const reqMatches = [...txt.matchAll(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/gi)];
  if (reqMatches.length > 0) {
    return reqMatches.map((m) => m[1].trim()).filter(Boolean).join("\n");
  }
  return txt.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, "").trim();
}

function resolveCodeGraphBin(isClaudeCode) {
  const home = process.env.AI_ENHANCER_HOME || os.homedir();
  const candidates = isClaudeCode
    ? [path.join(home, ".claude", "hooks", "ai-use-enhancer", "code-graph.mjs"), path.resolve(__dirname, "..", "..", "..", "scripts", "code-graph.mjs")]
    : [path.join(home, ".gemini", "config", "scripts", "code-graph.mjs"), path.resolve(__dirname, "..", "..", "..", "scripts", "code-graph.mjs")];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function resolveSkillFile(plugin, skill, isClaudeCode) {
  const home = process.env.AI_ENHANCER_HOME || os.homedir();
  const candidates = isClaudeCode
    ? [path.join(home, ".claude", "skills", skill, "SKILL.md")]
    : [
        path.join(home, ".gemini", "config", "plugins", plugin, "skills", skill, "SKILL.md"),
        path.join(home, ".gemini", "config", "skills", skill, "SKILL.md"),
      ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return "";
}

function matchSlashSkills(promptText, isClaudeCode, alreadyRouted, wsPath = "") {
  const raw = String(promptText || "").trim();
  if (raw.length < 12) return [];
  // Skip when the user already explicitly invoked a /slash command.
  if (/^\/[a-z0-9][a-z0-9_-]*(\s|$)/i.test(raw)) return [];

  const norm = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const seen = new Set(Array.isArray(alreadyRouted) ? alreadyRouted : []);
  const hits = [];
  for (const rule of SKILL_INTENT_RULES) {
    if (seen.has(rule.skill)) continue;
    if (!rule.re.test(norm)) continue;
    const filePath = resolveSkillFile(rule.plugin, rule.skill, isClaudeCode);
    if (!filePath) continue;
    hits.push({ ...rule, filePath });
    if (hits.length >= MAX_ROUTED_SKILLS_PER_TURN) break;
  }

  // Contextual auto-activation for Local Code Graph when the workspace is ALREADY indexed (.codegraph/graph.json)
  const hasIndexedGraph = Boolean(wsPath && fs.existsSync(path.join(wsPath, ".codegraph", "graph.json")));
  if (
    hasIndexedGraph &&
    !seen.has("code-graph") &&
    !hits.some((h) => h.skill === "code-graph") &&
    hits.length < MAX_ROUTED_SKILLS_PER_TURN &&
    INDEXED_CODEGRAPH_EXPLORE_RE.test(norm)
  ) {
    const filePath = resolveSkillFile("maintainer-ops", "code-graph", isClaudeCode);
    if (filePath) {
      const cgBin = resolveCodeGraphBin(isClaudeCode);
      hits.push({
        skill: "code-graph",
        plugin: "maintainer-ops",
        label: `indexed local code graph ready — run: node "${cgBin}" explore "<query>" --dir "${wsPath}"`,
        filePath,
      });
    }
  }
  return hits;
}

function inspectTranscriptTail(tPath, fileBytes) {
  const out = {
    frontierStreak: 0,
    usedOffload: false,
    recentCalls: 0,
    avgActive: 0,
    lastUserPrompt: "",
    lastUserPromptKey: "",
  };
  if (!tPath || fileBytes <= 0) return out;
  let fd;
  try {
    fd = fs.openSync(tPath, "r");
    const readLen = Math.min(fileBytes, TAIL_BYTES);
    const buf = Buffer.allocUnsafe(readLen);
    fs.readSync(fd, buf, 0, readLen, fileBytes - readLen);
    const lines = buf.toString("utf8").split(/\r?\n/);
    let sumActive = 0;
    let calls = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i].trim();
      if (!line.startsWith("{")) continue;
      let rec;
      try { rec = JSON.parse(line); } catch { continue; }

      if (!out.lastUserPrompt) {
        const isUserRec =
          rec.type === "USER_INPUT" ||
          rec.role === "user" ||
          rec.type === "user" ||
          rec?.message?.role === "user";
        if (isUserRec && rec.source !== "SYSTEM") {
          const prompt = extractUserRequest(rec.content ?? rec?.message?.content);
          if (prompt) {
            out.lastUserPrompt = prompt;
            out.lastUserPromptKey =
              rec.step_index !== undefined
                ? `step:${rec.step_index}`
                : `len:${prompt.length}:${prompt.slice(0, 48)}`;
          }
        }
      }

      const toolCalls = Array.isArray(rec.tool_calls) ? rec.tool_calls : [];
      if (toolCalls.some((tc) => tc?.name === "invoke_subagent" || tc?.name === "Agent")) {
        out.usedOffload = true;
      }

      const model = String(rec.model || rec?.message?.model || "").toLowerCase();
      const usage = rec?.message?.usage || rec;
      const inTok = Number(usage.input_tokens || 0);
      const outTok = Number(usage.output_tokens || 0);
      if (!model && inTok === 0 && outTok === 0) continue;

      calls++;
      sumActive += inTok + outTok;

      const isFastOrBal = /\b(flash|hydrogen|haiku|sonnet|mini|lite)\b/.test(model);
      const isFrontier = /\b(neon|opus|carbon|argon|gpt-5|pro)\b/.test(model);
      if (isFastOrBal) {
        out.usedOffload = true;
      } else if (isFrontier && !out.usedOffload) {
        out.frontierStreak++;
      }
      if (calls >= 14) break;
    }
    out.recentCalls = calls;
    out.avgActive = calls > 0 ? Math.round(sumActive / calls) : 0;
  } catch {
    // Best-effort telemetry tail scan only.
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch { /* ignore */ }
    }
  }
  return out;
}

function buildHookOutput({ bannerNotice, skillHits, isClaudeCode }) {
  let skillInstruction = "";
  let skillBadge = "";
  if (skillHits.length > 0) {
    const names = skillHits.map((h) => `/${h.skill}`).join(", ");
    const specs = skillHits.map((h) => `/${h.skill} (${h.label}): "${h.filePath}"`).join("; ");
    skillInstruction =
      `[auto-pilot skill-router] User request may match zero-token slash-only skill(s): ${specs}. ` +
      `Read the matching SKILL.md before proceeding if it genuinely fits this task; ignore silently if it is a false match or meta-question.`;
    skillBadge = `> **Auto-Pilot:** Detected relevant slash-only skill ${names} — loading on demand (\`0\` fixed tokens).`;
  }

  if (isClaudeCode) {
    const out = {};
    if (bannerNotice) out.systemMessage = bannerNotice;
    if (skillInstruction) {
      out.hookSpecificOutput = {
        hookEventName: "UserPromptSubmit",
        additionalContext: skillInstruction,
      };
    }
    return out;
  }

  const injectSteps = [];
  if (skillInstruction) {
    injectSteps.push({
      systemMessage: {
        systemMessage: skillInstruction,
        metadata: { user_markdown: skillBadge },
      },
    });
  }
  if (bannerNotice) {
    // Empty systemMessage + user_markdown renders inline in Antigravity at 0 model tokens.
    injectSteps.push({
      systemMessage: {
        systemMessage: "",
        metadata: { user_markdown: `> **${bannerNotice}**` },
      },
    });
  }
  return injectSteps.length > 0 ? { injectSteps } : {};
}

function handleContextCheck(payload, isClaudeCode) {
  const rawId = isClaudeCode ? payload.session_id : payload.conversationId;
  const convId = String(rawId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const steps = Number(payload.initialNumSteps || 0);
  const tPath = String(isClaudeCode ? payload.transcript_path || "" : payload.transcriptPath || "");

  let bytes = 0;
  if (tPath) {
    try { bytes = fs.statSync(tPath).size; } catch { bytes = 0; }
  }

  const stateFile = convId ? path.join(os.tmpdir(), `ai-autopilot-${convId}.json`) : "";
  const state = stateFile
    ? loadState(stateFile)
    : { notifiedTier: 0, lastBytes: 0, offloadNudged: false, lastPromptKey: "", routedSkills: [] };

  // Re-arm watchdogs when /compact shrinks the transcript noticeably.
  if (state.lastBytes > 0 && bytes > 0 && bytes < state.lastBytes * 0.6) {
    state.notifiedTier = 0;
    state.offloadNudged = false;
    state.routedSkills = [];
  }

  const tail = inspectTranscriptTail(tPath, bytes);
  const heavyActive = tail.recentCalls >= 4 && tail.avgActive >= HEAVY_ACTIVE_PER_CALL;

  // Just-in-time slash-only skill routing: only evaluate once per new user turn (invocationNum === 0 on Antigravity).
  const isTurnStart = isClaudeCode || Number(payload.invocationNum ?? 0) === 0;
  let skillHits = [];
  if (isTurnStart) {
    const promptText = isClaudeCode
      ? String(payload.prompt || payload.user_prompt || tail.lastUserPrompt || "")
      : String(payload.prompt || payload.userPrompt || tail.lastUserPrompt || "");
    const promptKey =
      tail.lastUserPromptKey ||
      (promptText ? `txt:${promptText.length}:${promptText.slice(0, 48)}` : "");
    if (promptText && promptKey && promptKey !== state.lastPromptKey) {
      state.lastPromptKey = promptKey;
      const wsPath = isClaudeCode
        ? String(payload.cwd || "")
        : Array.isArray(payload.workspacePaths)
          ? String(payload.workspacePaths[0] || "")
          : "";
      skillHits = matchSlashSkills(promptText, isClaudeCode, state.routedSkills, wsPath);
      if (skillHits.length > 0) {
        state.routedSkills = [...new Set([...state.routedSkills, ...skillHits.map((h) => h.skill)])];
      }
    }
  }

  let tier = 0;
  if (steps >= TIER2_STEPS || bytes >= TIER2_BYTES) tier = 2;
  else if (steps >= TIER1_STEPS || bytes >= TIER1_BYTES || heavyActive) tier = 1;

  state.lastBytes = bytes;

  let bannerNotice = "";
  if (tier > state.notifiedTier) {
    state.notifiedTier = tier;
    const kb = Math.round(bytes / 1024);
    const urgency = tier === 2 ? "Very long conversation" : heavyActive ? "High active-token intensity" : "Growing conversation";
    const stats = heavyActive
      ? `~${Math.round(tail.avgActive / 1000)}K active tok/call`
      : steps > 0
        ? `${steps} steps, ~${kb} KB`
        : `~${kb} KB transcript`;
    bannerNotice = `Auto-Pilot: ${urgency} (${stats}). Run /compact to keep context sharp, cut uncached input spikes, and preserve quota.`;
  } else if (
    !state.offloadNudged &&
    !tail.usedOffload &&
    tail.frontierStreak >= FRONTIER_STREAK_NUDGE &&
    (tail.avgActive >= HEAVY_OFFLOAD_ACTIVE || bytes >= HEAVY_OFFLOAD_BYTES || tail.frontierStreak >= 14)
  ) {
    state.offloadNudged = true;
    bannerNotice = `Auto-Pilot: ${tail.frontierStreak}+ consecutive heavy-context Frontier calls with 0 offload. For self-contained iterative loops (>15 lines) or parallel read-only sweeps, delegate selectively to Flash/Haiku (or /local-worker) — keep <15-line edits & audit rigor directly on Frontier.`;
  }

  if (stateFile && (bytes !== 0 || state.lastPromptKey || bannerNotice)) saveState(stateFile, state);
  return buildHookOutput({ bannerNotice, skillHits, isClaudeCode });
}

function main() {
  let raw = "";
  try { raw = fs.readFileSync(0, "utf8"); } catch { emit({}); return; }

  let payload;
  try { payload = JSON.parse(raw || "{}"); } catch { emit({}); return; }

  const isClaudeCode = Boolean(payload?.hook_event_name);
  const ev = String(isClaudeCode ? payload.hook_event_name : payload.hookEventName || "");

  if (ev === "SessionStart") emit(handleSessionStart(payload, isClaudeCode));
  else if (ev === "PreInvocation" || ev === "UserPromptSubmit") emit(handleContextCheck(payload, isClaudeCode));
  else emit({});
}

main();
