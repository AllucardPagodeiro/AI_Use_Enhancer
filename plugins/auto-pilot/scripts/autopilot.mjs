#!/usr/bin/env node
// Cross-platform, dual-harness (Claude Code + Google Antigravity) deterministic lifecycle watchdog.
// 1. SessionStart: detects active code projects missing CLAUDE.md/AGENTS.md/.ai-memory.toml and offers the starter harness.
// 2. PreInvocation (Antigravity) / UserPromptSubmit (Claude Code): watches transcript growth and reminds the user
//    to run /compact before context rot and token inflation set in (re-arms automatically after /compact).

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
const TAIL_BYTES = 65_536;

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

  const hasHarness = ["CLAUDE.md", "AGENTS.md", "GEMINI.md", ".ai-memory.toml", ".agents"].some((f) =>
    fs.existsSync(path.join(wsPath, f))
  );
  if (hasHarness) return {};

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
  if (!isCodeProject) return {};

  const msg = `[auto-pilot] This workspace has no CLAUDE.md, AGENTS.md, or .ai-memory.toml. Offer once (in 1 line) to copy the starter harness from "${TEMPLATE_DIR}" if the user is actively developing this project.`;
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
  try {
    if (fs.existsSync(stateFile)) return JSON.parse(fs.readFileSync(stateFile, "utf8"));
  } catch {
    // Ignore corrupt temp state.
  }
  return { notifiedTier: 0, lastBytes: 0, offloadNudged: false };
}

function saveState(stateFile, state) {
  try {
    fs.writeFileSync(stateFile, JSON.stringify(state), "utf8");
  } catch {
    // Non-fatal.
  }
}

function inspectTranscriptTail(tPath, fileBytes) {
  const out = { frontierStreak: 0, usedOffload: false, recentCalls: 0, avgActive: 0 };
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

function formatNotice(notice, isClaudeCode) {
  if (isClaudeCode) return { systemMessage: notice };
  // Empty systemMessage + user_markdown renders inline in Antigravity at 0 model tokens.
  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: "",
          metadata: { user_markdown: `> **${notice}**` },
        },
      },
    ],
  };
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
  const state = stateFile ? loadState(stateFile) : { notifiedTier: 0, lastBytes: 0, offloadNudged: false };

  // Re-arm watchdogs when /compact shrinks the transcript noticeably.
  if (state.lastBytes > 0 && bytes > 0 && bytes < state.lastBytes * 0.6) {
    state.notifiedTier = 0;
    state.offloadNudged = false;
  }

  const tail = inspectTranscriptTail(tPath, bytes);
  const heavyActive = tail.recentCalls >= 4 && tail.avgActive >= HEAVY_ACTIVE_PER_CALL;

  let tier = 0;
  if (steps >= TIER2_STEPS || bytes >= TIER2_BYTES) tier = 2;
  else if (steps >= TIER1_STEPS || bytes >= TIER1_BYTES || heavyActive) tier = 1;

  state.lastBytes = bytes;

  if (tier > state.notifiedTier) {
    state.notifiedTier = tier;
    if (stateFile) saveState(stateFile, state);
    const kb = Math.round(bytes / 1024);
    const urgency = tier === 2 ? "Very long conversation" : heavyActive ? "High active-token intensity" : "Growing conversation";
    const stats = heavyActive
      ? `~${Math.round(tail.avgActive / 1000)}K active tok/call`
      : steps > 0
        ? `${steps} steps, ~${kb} KB`
        : `~${kb} KB transcript`;
    const notice = `Auto-Pilot: ${urgency} (${stats}). Run /compact to keep context sharp, cut uncached input spikes, and preserve quota.`;
    return formatNotice(notice, isClaudeCode);
  }

  if (!state.offloadNudged && !tail.usedOffload && tail.frontierStreak >= FRONTIER_STREAK_NUDGE) {
    state.offloadNudged = true;
    if (stateFile) saveState(stateFile, state);
    const notice = `Auto-Pilot: ${tail.frontierStreak}+ consecutive Frontier calls with 0 Fast offload. Delegate broad reads, boilerplate, or fixtures to Flash/Haiku subagents (or use /advisor) to stretch quota without losing quality.`;
    return formatNotice(notice, isClaudeCode);
  }

  if (stateFile && bytes !== 0) saveState(stateFile, state);
  return {};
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
