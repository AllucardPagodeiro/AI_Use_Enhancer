#!/usr/bin/env node
// Cross-platform automated self-test for extract-session-digest.mjs (Antigravity + Claude Code)
// and ai-clean-all.ps1 (when pwsh is available on Windows).
// Touches ZERO real user directories and cleans up its temp workspace automatically.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLEAN_SCRIPT = path.join(__dirname, "ai-clean-all.ps1");
const DIGEST_SCRIPT = path.join(__dirname, "extract-session-digest.mjs");

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ai-cleanup-test-"));

function writeFile(p, content) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, "utf8");
}

function setOldMtime(targetPath, daysAgo = 20) {
  const past = new Date(Date.now() - daysAgo * 86_400_000);
  fs.utimesSync(targetPath, past, past);
}

function makeAgyTranscript(brainDir, id, lines, daysAgo = 20) {
  const sDir = path.join(brainDir, id);
  const tPath = path.join(sDir, ".system_generated", "logs", "transcript.jsonl");
  writeFile(tPath, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  setOldMtime(tPath, daysAgo);
  setOldMtime(sDir, daysAgo);
  return sDir;
}

function runPwsh(args) {
  const res = spawnSync("pwsh", ["-NoProfile", "-File", CLEAN_SCRIPT, ...args], {
    encoding: "utf8",
  });
  if (res.status !== 0) {
    throw new Error(`pwsh exited ${res.status}:\nSTDOUT:\n${res.stdout}\nSTDERR:\n${res.stderr}`);
  }
  return res.stdout;
}

try {
  // 1. Node syntax check
  const nodeCheck = spawnSync(process.execPath, ["--check", DIGEST_SCRIPT], { encoding: "utf8" });
  assert.equal(nodeCheck.status, 0, `Node syntax error: ${nodeCheck.stderr}`);
  console.log("[PASS] Node syntax check (extract-session-digest.mjs)");

  // Build isolated fixtures for Antigravity + Claude Code + ai-memory wiki
  const brainDir = path.join(tmpRoot, "brain");
  const claudeDir = path.join(tmpRoot, "claude-projects");
  const wikiDir = path.join(tmpRoot, "wiki");
  const digestOut = path.join(tmpRoot, "digests");

  const ID_DISTILLED = "11111111-1111-1111-1111-111111111111";
  const ID_RAWSTUB = "22222222-2222-2222-2222-222222222222";
  const ID_NONE = "33333333-3333-3333-3333-333333333333";
  const ID_SUB_DISTILLED = "44444444-4444-4444-4444-444444444444";
  const ID_SUB_RAW = "55555555-5555-5555-5555-555555555555";
  const ID_WORKER_OLD = "66666666-6666-6666-6666-666666666666";
  const ID_TRIVIAL = "77777777-7777-7777-7777-777777777777";
  const ID_ACTIVE = "88888888-8888-8888-8888-888888888888";
  const ID_CLAUDE_MAIN = "99999999-9999-9999-9999-999999999999";
  const ID_CLAUDE_SIDE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

  writeFile(path.join(wikiDir, "notes", "archive", "done.md"), `# Done\nSource session: \`${ID_DISTILLED}\`\n`);
  writeFile(
    path.join(wikiDir, "sessions", `${ID_RAWSTUB}.md`),
    "# Stub\n3 prompts, 6 tool calls.\n\n_Synthesised by ai-memory (M3, no-LLM heuristic)._\n"
  );

  const dirDistilled = makeAgyTranscript(brainDir, ID_DISTILLED, [
    { type: "USER_INPUT", created_at: "2026-11-01T10:00:00Z", content: "<USER_REQUEST>Build API service</USER_REQUEST>" },
    { type: "PLANNER_RESPONSE", created_at: "2026-11-01T10:05:00Z", content: "Implemented REST API with strict validation and tests passing across all endpoints." },
  ]);
  writeFile(path.join(dirDistilled, "scratch", "temp.txt"), "x".repeat(4096));
  writeFile(path.join(dirDistilled, "plan.md"), "# Plan\nKeep this artifact.\n");
  setOldMtime(dirDistilled, 20);

  const dirRawStub = makeAgyTranscript(brainDir, ID_RAWSTUB, [
    { type: "USER_INPUT", created_at: "2026-11-02T10:00:00Z", content: "<USER_REQUEST>Refactor auth middleware and fix token refresh race condition across tabs</USER_REQUEST>" },
    { type: "PLANNER_RESPONSE", created_at: "2026-11-02T10:15:00Z", content: "Resolved token refresh race condition using a single-flight mutex and verified with integration tests." },
  ]);
  writeFile(path.join(dirRawStub, "scratch", "clone.txt"), "y".repeat(4096));
  setOldMtime(dirRawStub, 20);

  const dirNone = makeAgyTranscript(brainDir, ID_NONE, [
    { type: "USER_INPUT", created_at: "2026-11-03T10:00:00Z", content: "<USER_REQUEST>Configure biome and ruff hooks for https://github.com/example/demo-repo in /Users/dev/Projects/demo</USER_REQUEST>\n<ADDITIONAL_METADATA>noise</ADDITIONAL_METADATA>" },
    {
      type: "PLANNER_RESPONSE",
      created_at: "2026-11-03T10:10:00Z",
      tool_calls: [{ name: "write_file", args: { Path: "\"/Users/dev/Projects/demo/verify.mjs\"" } }],
      content: "Configured fast PostToolUse hook running ruff and biome in under 50ms with full unit test coverage.",
    },
  ]);
  writeFile(path.join(dirNone, "report.md"), "# Hook Report\n## Summary\nFast local verification.\n");
  setOldMtime(dirNone, 20);

  const dirSubDistilled = makeAgyTranscript(brainDir, ID_SUB_DISTILLED, [
    { type: "SYSTEM_MESSAGE", content: `[Message] sender=${ID_DISTILLED} content=Audit repo` },
    { type: "PLANNER_RESPONSE", content: "Audit completed with zero critical findings." },
  ]);
  const dirSubRaw = makeAgyTranscript(brainDir, ID_SUB_RAW, [
    { type: "SYSTEM_MESSAGE", content: `[Message] sender=${ID_RAWSTUB} content=Check logs` },
  ]);
  const dirWorkerOld = makeAgyTranscript(brainDir, ID_WORKER_OLD, [
    { type: "USER_INPUT", content: "<USER_REQUEST>Process batch item 1.\nWhen you are done, call the finish tool with your result.</USER_REQUEST>" },
    { type: "PLANNER_RESPONSE", tool_calls: [{ name: "finish", args: { result: "[]" } }] },
  ]);
  makeAgyTranscript(brainDir, ID_TRIVIAL, [
    { type: "USER_INPUT", content: "<USER_REQUEST>ping</USER_REQUEST>" },
    { type: "PLANNER_RESPONSE", content: "pong" },
  ]);
  makeAgyTranscript(brainDir, ID_ACTIVE, [
    { type: "USER_INPUT", content: "<USER_REQUEST>Active session work</USER_REQUEST>" },
  ], 0);

  // Claude Code JSONL fixtures
  const claudeMainPath = path.join(claudeDir, "demo-proj", `${ID_CLAUDE_MAIN}.jsonl`);
  writeFile(
    claudeMainPath,
    [
      JSON.stringify({ type: "user", timestamp: "2026-11-04T10:00:00Z", cwd: "/Users/dev/Projects/claude-app", message: { content: "Add rate limiting to the FastAPI login endpoint and write pytest coverage for lockouts." } }),
      JSON.stringify({
        type: "assistant",
        timestamp: "2026-11-04T10:08:00Z",
        message: {
          content: [
            { type: "tool_use", name: "Edit", input: { file_path: "/Users/dev/Projects/claude-app/auth.py" } },
            { type: "text", text: "Added sliding-window rate limiter (5 attempts / 60s) in auth.py and verified 429 lockout behavior with pytest." },
          ],
        },
      }),
    ].join("\n") + "\n"
  );
  setOldMtime(claudeMainPath, 20);

  const claudeSidePath = path.join(claudeDir, "demo-proj", `${ID_CLAUDE_SIDE}.jsonl`);
  writeFile(
    claudeSidePath,
    JSON.stringify({ type: "user", isSidechain: true, timestamp: "2026-11-04T10:02:00Z", message: { content: "Subagent search" } }) + "\n"
  );
  setOldMtime(claudeSidePath, 20);

  // 2. Test extract-session-digest.mjs across BOTH harnesses
  const digestRun = spawnSync(
    process.execPath,
    [
      DIGEST_SCRIPT,
      "--source", "auto",
      "--pending",
      "--brain-dir", brainDir,
      "--claude-dir", claudeDir,
      "--wiki-dir", wikiDir,
      "--active-id", ID_ACTIVE,
      "--out-dir", digestOut,
      "--json",
      "--all",
    ],
    { encoding: "utf8" }
  );
  assert.equal(digestRun.status, 0, `Digest extractor failed: ${digestRun.stderr}`);
  const manifest = JSON.parse(digestRun.stdout);
  const byId = Object.fromEntries(manifest.sessions.map((s) => [s.sessionId, s]));

  assert.equal(byId[ID_DISTILLED].verdict, "SKIP_DISTILLED");
  assert.equal(byId[ID_RAWSTUB].verdict, "NEEDS_DISTILL");
  assert.equal(byId[ID_RAWSTUB].memoryStatus, "RawStub");
  assert.equal(byId[ID_NONE].verdict, "NEEDS_DISTILL");
  assert.equal(byId[ID_SUB_DISTILLED].verdict, "SKIP_SUBAGENT");
  assert.equal(byId[ID_SUB_DISTILLED].parentDistilled, true);
  assert.equal(byId[ID_SUB_RAW].verdict, "SKIP_SUBAGENT");
  assert.equal(byId[ID_SUB_RAW].parentDistilled, false);
  assert.equal(byId[ID_WORKER_OLD].verdict, "SKIP_WORKFLOW_WORKER");
  assert.equal(byId[ID_TRIVIAL].verdict, "SKIP_TRIVIAL");
  assert.equal(byId[ID_ACTIVE].verdict, "SKIP_ACTIVE");
  assert.equal(byId[ID_CLAUDE_MAIN].verdict, "NEEDS_DISTILL");
  assert.equal(byId[ID_CLAUDE_MAIN].harness, "claude");
  assert.equal(byId[ID_CLAUDE_SIDE].verdict, "SKIP_SUBAGENT");

  const noneDigest = fs.readFileSync(path.join(digestOut, `${ID_NONE}.digest.md`), "utf8");
  assert.ok(noneDigest.includes("example/demo-repo"));
  assert.ok(noneDigest.includes("verify.mjs"));
  assert.ok(!noneDigest.includes("ADDITIONAL_METADATA"));

  const claudeDigest = fs.readFileSync(path.join(digestOut, `${ID_CLAUDE_MAIN}.digest.md`), "utf8");
  assert.ok(claudeDigest.includes("auth.py"));
  assert.ok(claudeDigest.includes("rate limiter"));
  console.log("[PASS] Dual-harness digest triage & compression (Antigravity + Claude Code)");

  // 3. Windows PowerShell cleanup tests (runs on Windows whenever pwsh is installed)
  const hasPwsh = process.platform === "win32" && spawnSync("pwsh", ["-v"], { encoding: "utf8" }).status === 0;
  if (hasPwsh) {
    const psCheck = spawnSync(
      "pwsh",
      [
        "-NoProfile",
        "-Command",
        `$errs = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('${CLEAN_SCRIPT}', [ref]$null, [ref]$errs); if ($errs.Count -gt 0) { $errs | Out-String; exit 1 }`,
      ],
      { encoding: "utf8" }
    );
    assert.equal(psCheck.status, 0, `PS parse error: ${psCheck.stdout} ${psCheck.stderr}`);
    console.log("[PASS] PowerShell Parser check (ai-clean-all.ps1)");

    const inv = JSON.parse(
      runPwsh([
        "-DevRoots", path.join(tmpRoot, "emptydev"),
        "-BrainRoot", brainDir,
        "-AiMemoryWiki", wikiDir,
        "-ActiveConversationId", ID_ACTIVE,
        "-MinMB", "0",
        "-Json",
      ])
    );
    assert.equal(inv.mode, "dry-run");
    const invById = Object.fromEntries(inv.brainSessions.map((b) => [b.SessionId, b]));
    assert.equal(invById[ID_DISTILLED].MemoryStatus, "Distilled");
    assert.equal(invById[ID_RAWSTUB].MemoryStatus, "RawStub");
    assert.equal(invById[ID_WORKER_OLD].Kind, "WorkflowWorker");
    console.log("[PASS] ai-clean-all.ps1 JSON inventory & 3-state MemoryStatus");

    runPwsh([
      "-Apply",
      "-CleanBrainTemp",
      "-KeepDays", "14",
      "-DevRoots", path.join(tmpRoot, "emptydev"),
      "-BrainRoot", brainDir,
      "-AiMemoryWiki", wikiDir,
      "-ActiveConversationId", ID_ACTIVE,
      "-Json",
    ]);
    assert.equal(fs.existsSync(path.join(dirDistilled, "scratch")), false);
    assert.equal(fs.existsSync(path.join(dirDistilled, "plan.md")), true);
    assert.equal(fs.existsSync(path.join(dirDistilled, ".system_generated", "logs", "transcript.jsonl")), true);
    console.log("[PASS] -CleanBrainTemp preserves transcripts & .md artifacts");

    const gateListFile = path.join(tmpRoot, "gate-targets.txt");
    writeFile(
      gateListFile,
      [dirRawStub, dirNone, dirSubRaw, brainDir, dirDistilled, dirSubDistilled, dirWorkerOld].join("\n") + "\n"
    );
    const applyOut = JSON.parse(
      runPwsh([
        "-Apply",
        "-SelectPathsFile", gateListFile,
        "-KeepDays", "14",
        "-DevRoots", path.join(tmpRoot, "emptydev"),
        "-BrainRoot", brainDir,
        "-AiMemoryWiki", wikiDir,
        "-ActiveConversationId", ID_ACTIVE,
        "-Json",
      ])
    );
    const actionMap = Object.fromEntries(applyOut.actions.map((a) => [a.path, a.action]));
    assert.equal(fs.existsSync(dirRawStub), true);
    assert.equal(fs.existsSync(dirNone), true);
    assert.equal(fs.existsSync(dirSubRaw), true);
    assert.equal(fs.existsSync(brainDir), true);
    assert.equal(fs.existsSync(dirDistilled), false);
    assert.equal(fs.existsSync(dirSubDistilled), false);
    assert.equal(fs.existsSync(dirWorkerOld), false);
    assert.equal(actionMap[dirRawStub], "refused_gate");
    assert.equal(actionMap[brainDir], "refused_protected");
    console.log("[PASS] Hardened Distill-Before-Delete gate (RawStub/None/Subagent/brain root)");

    const dirA = path.join(tmpRoot, "multi", "dirA");
    const dirB = path.join(tmpRoot, "multi", "dir B, comma");
    writeFile(path.join(dirA, "a.txt"), "a");
    writeFile(path.join(dirB, "b.txt"), "b");
    runPwsh([
      "-Apply",
      "-SelectPaths", `${dirA};${dirB}`,
      "-DevRoots", path.join(tmpRoot, "emptydev"),
      "-BrainRoot", brainDir,
      "-AiMemoryWiki", wikiDir,
      "-Json",
    ]);
    assert.equal(fs.existsSync(dirA), false);
    assert.equal(fs.existsSync(dirB), false);
    console.log("[PASS] Multi-path -SelectPaths via pwsh -File");
  } else {
    console.log("[SKIP] PowerShell Windows tests skipped on non-Windows host.");
  }

  console.log("\nALL CLEANUP PIPELINE TESTS PASSED.");
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
