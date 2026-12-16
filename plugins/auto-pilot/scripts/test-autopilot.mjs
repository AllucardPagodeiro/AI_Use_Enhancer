#!/usr/bin/env node
// Automated self-test for plugins/auto-pilot/scripts/autopilot.mjs (Claude Code + Antigravity).

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTOPILOT = path.join(__dirname, "autopilot.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-autopilot-test-"));

function runHook(payload) {
  const res = spawnSync(process.execPath, [AUTOPILOT], {
    input: JSON.stringify(payload),
    encoding: "utf8",
  });
  assert.equal(res.status, 0, `autopilot exited ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout.trim());
}

try {
  // 1. Bare code repo -> offers harness on BOTH Claude Code and Antigravity
  const bareRepo = path.join(tmp, "bare-repo");
  fs.mkdirSync(bareRepo, { recursive: true });
  fs.writeFileSync(path.join(bareRepo, "package.json"), "{}");

  const ccStart = runHook({ hook_event_name: "SessionStart", cwd: bareRepo });
  assert.ok(ccStart.hookSpecificOutput.additionalContext.includes("starter harness"));

  const agyStart = runHook({ hookEventName: "SessionStart", workspacePaths: [bareRepo] });
  assert.ok(agyStart.injectSteps[0].systemMessage.systemMessage.includes("starter harness"));

  // 2. Repo with CLAUDE.md -> silent
  const configuredRepo = path.join(tmp, "configured-repo");
  fs.mkdirSync(configuredRepo, { recursive: true });
  fs.writeFileSync(path.join(configuredRepo, "package.json"), "{}");
  fs.writeFileSync(path.join(configuredRepo, "CLAUDE.md"), "# Rules\n");
  assert.deepEqual(runHook({ hook_event_name: "SessionStart", cwd: configuredRepo }), {});

  // 3. Claude Code transcript bloat -> reminds once, stays silent on repeat, re-arms after /compact shrink
  const ccTranscript = path.join(tmp, "cc.jsonl");
  const ccId = `test-cc-${Date.now()}`;
  fs.writeFileSync(ccTranscript, "x".repeat(200_000));
  const firstNotice = runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript });
  assert.ok(firstNotice.systemMessage.includes("/compact"));
  const secondSilent = runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript });
  assert.deepEqual(secondSilent, {});
  // Simulate /compact shrinking transcript
  fs.writeFileSync(ccTranscript, "x".repeat(20_000));
  assert.deepEqual(runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript }), {});
  // Grow again -> should fire again
  fs.writeFileSync(ccTranscript, "x".repeat(200_000));
  const rearmedNotice = runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript });
  assert.ok(rearmedNotice.systemMessage.includes("/compact"));

  // 4. Antigravity PreInvocation -> empty systemMessage + user_markdown (0 model tokens) at tightened 35+ steps
  const agyTranscript = path.join(tmp, "agy.jsonl");
  const agyId = `test-agy-${Date.now()}`;
  fs.writeFileSync(agyTranscript, "x".repeat(130_000));
  const agyNotice = runHook({
    hookEventName: "PreInvocation",
    conversationId: agyId,
    initialNumSteps: 36,
    transcriptPath: agyTranscript,
  });
  assert.equal(agyNotice.injectSteps[0].systemMessage.systemMessage, "");
  assert.ok(agyNotice.injectSteps[0].systemMessage.metadata.user_markdown.includes("/compact"));

  // 5. Heavy active-token intensity triggers early /compact even under step/byte floor
  const heavyTranscript = path.join(tmp, "heavy.jsonl");
  const heavyId = `test-heavy-${Date.now()}`;
  const heavyLines = Array.from({ length: 5 }, () =>
    JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 34_000, output_tokens: 2_500 })
  ).join("\n");
  fs.writeFileSync(heavyTranscript, heavyLines + "\n");
  const heavyNotice = runHook({
    hookEventName: "PreInvocation",
    conversationId: heavyId,
    initialNumSteps: 10,
    transcriptPath: heavyTranscript,
  });
  assert.ok(heavyNotice.injectSteps[0].systemMessage.metadata.user_markdown.includes("active tok/call"));

  // 6. Fast-tier offload drift nudge after 10+ consecutive Frontier calls with 0 offload (silent when Flash/subagent used)
  const driftTranscript = path.join(tmp, "drift.jsonl");
  const driftId = `test-drift-${Date.now()}`;
  const frontierLines = Array.from({ length: 11 }, () =>
    JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 6_000, output_tokens: 900 })
  ).join("\n");
  fs.writeFileSync(driftTranscript, frontierLines + "\n");
  const driftNotice = runHook({
    hookEventName: "PreInvocation",
    conversationId: driftId,
    initialNumSteps: 12,
    transcriptPath: driftTranscript,
  });
  assert.ok(driftNotice.injectSteps[0].systemMessage.metadata.user_markdown.includes("Fast offload"));
  // Repeat call must stay silent (nudge once per session)
  assert.deepEqual(
    runHook({ hookEventName: "PreInvocation", conversationId: driftId, initialNumSteps: 13, transcriptPath: driftTranscript }),
    {}
  );

  const balancedTranscript = path.join(tmp, "balanced.jsonl");
  const balId = `test-bal-${Date.now()}`;
  fs.writeFileSync(
    balancedTranscript,
    frontierLines + "\n" + JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 4_000, output_tokens: 500, tool_calls: [{ name: "invoke_subagent" }] }) + "\n"
  );
  assert.deepEqual(
    runHook({ hookEventName: "PreInvocation", conversationId: balId, initialNumSteps: 12, transcriptPath: balancedTranscript }),
    {}
  );

  // Cleanup temp state files created by test IDs
  for (const id of [ccId, agyId, heavyId, driftId, balId]) {
    fs.rmSync(path.join(os.tmpdir(), `ai-autopilot-${id}.json`), { force: true });
  }

  console.log("ALL 11/11 AUTO-PILOT TESTS PASSED (Claude Code + Antigravity).");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
