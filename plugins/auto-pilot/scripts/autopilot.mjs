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

const TIER1_STEPS = 60;
const TIER1_BYTES = 180_000;
const TIER2_STEPS = 120;
const TIER2_BYTES = 360_000;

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
  return { notifiedTier: 0, lastBytes: 0 };
}

function saveState(stateFile, state) {
  try {
    fs.writeFileSync(stateFile, JSON.stringify(state), "utf8");
  } catch {
    // Non-fatal.
  }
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
  const state = stateFile ? loadState(stateFile) : { notifiedTier: 0, lastBytes: 0 };

  // Re-arm watchdog when /compact shrinks the transcript noticeably.
  if (state.lastBytes > 0 && bytes > 0 && bytes < state.lastBytes * 0.6) {
    state.notifiedTier = 0;
  }

  let tier = 0;
  if (steps >= TIER2_STEPS || bytes >= TIER2_BYTES) tier = 2;
  else if (steps >= TIER1_STEPS || bytes >= TIER1_BYTES) tier = 1;

  state.lastBytes = bytes;

  if (tier > state.notifiedTier) {
    state.notifiedTier = tier;
    if (stateFile) saveState(stateFile, state);
    const kb = Math.round(bytes / 1024);
    const urgency = tier === 2 ? "Very long conversation" : "Long conversation";
    const stats = steps > 0 ? `${steps} steps, ~${kb} KB` : `~${kb} KB transcript`;
    const notice = `Auto-Pilot: ${urgency} (${stats}). Run /compact to preserve key decisions, reduce token spend, and avoid context rot.`;

    if (isClaudeCode) {
      return { systemMessage: notice };
    }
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
