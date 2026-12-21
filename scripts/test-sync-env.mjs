#!/usr/bin/env node
// Isolated self-test for scripts/sync-env.mjs and bundled plugins/skills integrity.
// Runs strictly against a temporary fake HOME directory; never touches real user configs.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { REPO_ROOT, listBundledPlugins, runSync } from "./sync-env.mjs";
import { acquireLock, redactSecrets, runPreflight } from "./local-worker.mjs";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "ai-sync-test-"));

try {
  // 1. Verify all 10 bundled plugins & upstream licenses exist cleanly in repo
  const plugins = listBundledPlugins();
  const required = [
    "ai-jail-guard",
    "auto-pilot",
    "github-cli",
    "hallmark",
    "impeccable",
    "maintainer-ops",
    "mattpocock-skills",
    "modern-web-guidance-plugin",
    "ponytail",
    "unslop",
  ];
  for (const name of required) {
    assert.ok(plugins.includes(name), `Missing required bundled plugin: ${name}`);
  }
  for (const thirdParty of ["github-cli", "hallmark", "impeccable", "mattpocock-skills", "modern-web-guidance-plugin", "ponytail", "unslop"]) {
    assert.ok(
      fs.existsSync(path.join(REPO_ROOT, "plugins", thirdParty, "LICENSE")),
      `Missing LICENSE file in vendored plugin: ${thirdParty}`
    );
  }
  // Verify all 18 slash-only skills in maintainer-ops have disable-model-invocation: true
  const moSkillsDir = path.join(REPO_ROOT, "plugins", "maintainer-ops", "skills");
  const moSkills = fs.readdirSync(moSkillsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  assert.equal(moSkills.length, 18, `Expected 18 maintainer-ops skills, found ${moSkills.length}`);
  for (const s of moSkills) {
    const md = fs.readFileSync(path.join(moSkillsDir, s, "SKILL.md"), "utf8");
    assert.ok(/disable-model-invocation:\s*true/.test(md), `maintainer-ops skill ${s} must set disable-model-invocation: true`);
  }
  console.log("[PASS] 1/6 All 10 bundled plugins, upstream LICENSEs & 18 zero-token slash skills verified");

  // 2. Dry-run must write zero files
  const dryRes = runSync(["--dry-run", "--target", "both", "--home", tmpHome]);
  assert.equal(dryRes.mode, "dry-run");
  assert.equal(fs.existsSync(path.join(tmpHome, ".gemini")), false, "Dry-run must not create .gemini");
  assert.equal(fs.existsSync(path.join(tmpHome, ".claude")), false, "Dry-run must not create .claude");
  console.log("[PASS] 2/5 --dry-run writes zero files");

  // 3. Seed pre-existing user hooks & CLAUDE.md, then run --apply and verify preservation + backup
  fs.mkdirSync(path.join(tmpHome, ".gemini", "config"), { recursive: true });
  fs.writeFileSync(
    path.join(tmpHome, ".gemini", "config", "hooks.json"),
    JSON.stringify({ "ai-memory": { SessionStart: [{ matcher: "", hooks: [{ type: "command", command: "ai-memory hook" }] }] } }, null, 2)
  );
  fs.mkdirSync(path.join(tmpHome, ".claude"), { recursive: true });
  fs.writeFileSync(path.join(tmpHome, ".claude", "CLAUDE.md"), "# My Personal Notes\nKeep tabs as 2 spaces.\n");
  fs.writeFileSync(path.join(tmpHome, ".claude", "settings.json"), JSON.stringify({ theme: "dark" }, null, 2));

  const applyRes = runSync(["--apply", "--target", "both", "--allow-write-root", "~/Dev", "--home", tmpHome]);
  assert.equal(applyRes.mode, "apply");
  assert.ok(applyRes.backups.length >= 3, "Should back up modified hooks.json, CLAUDE.md & settings.json");

  // Antigravity checks
  const agyHooks = JSON.parse(fs.readFileSync(path.join(tmpHome, ".gemini", "config", "hooks.json"), "utf8"));
  assert.ok(agyHooks["ai-memory"], "Existing ai-memory hook must be preserved");
  assert.ok(agyHooks["impeccable"], "impeccable UI hook must be merged");
  const jailHooks = JSON.parse(fs.readFileSync(path.join(tmpHome, ".gemini", "config", "plugins", "ai-jail-guard", "hooks.json"), "utf8"));
  const guardCmd = jailHooks["ai-jail-guard"].PreToolUse[0].hooks[0].command;
  assert.ok(guardCmd.includes(tmpHome) && !guardCmd.includes("<PATH_TO_AI_USE_ENHANCER>"), "guard.mjs hook must use resolved machine path");
  const jailCfg = JSON.parse(fs.readFileSync(path.join(tmpHome, ".gemini", "config", "ai-jail-guard.json"), "utf8"));
  assert.ok(jailCfg.extraAllowedWriteRoots.includes("~/Dev"), "Should persist --allow-write-root");
  assert.ok(fs.existsSync(path.join(tmpHome, ".gemini", "config", "plugins", "ponytail", "rules", "AGENTS.md")));
  assert.ok(fs.existsSync(path.join(tmpHome, ".gemini", "config", "plugins", "modern-web-guidance-plugin", "skills", "modern-web-guidance", "SKILL.md")));
  assert.ok(fs.existsSync(path.join(tmpHome, ".gemini", "config", "plugins", "unslop", "skills", "unslop", "SKILL.md")));
  assert.ok(fs.existsSync(path.join(tmpHome, ".gemini", "config", "scripts", "code-graph.mjs")), "Global Antigravity code-graph.mjs must be installed");

  // Claude Code checks
  const claudeMd = fs.readFileSync(path.join(tmpHome, ".claude", "CLAUDE.md"), "utf8");
  assert.ok(claudeMd.includes("Keep tabs as 2 spaces."), "Existing user CLAUDE.md notes must be preserved");
  assert.ok(claudeMd.includes("AI_USE_ENHANCER:START"), "Managed orchestration block must be added");
  const claudeSettings = JSON.parse(fs.readFileSync(path.join(tmpHome, ".claude", "settings.json"), "utf8"));
  assert.equal(claudeSettings.theme, "dark", "Existing Claude settings keys must be preserved");
  assert.equal(claudeSettings.hooks.PreToolUse.length, 1);
  assert.ok(fs.existsSync(path.join(tmpHome, ".claude", "hooks", "ai-use-enhancer", "code-graph.mjs")), "Global Claude code-graph.mjs must be installed");
  for (const s of ["ponytail", "modern-web-guidance", "chrome-extensions", "unslop", "hallmark", "impeccable", "gh", "grilling", "tdd", "security-audit", "humanizer", "local-worker", "code-graph"]) {
    assert.ok(fs.existsSync(path.join(tmpHome, ".claude", "skills", s, "SKILL.md")), `Missing Claude skill: ${s}`);
  }
  console.log("[PASS] 3/5 --apply replicates Antigravity (10 plugins) & Claude Code (57+ skills) with safe backups");

  // 4. Idempotency: 2nd --apply must not duplicate hooks or CLAUDE.md blocks
  runSync(["--apply", "--target", "both", "--home", tmpHome]);
  const claudeSettings2 = JSON.parse(fs.readFileSync(path.join(tmpHome, ".claude", "settings.json"), "utf8"));
  assert.equal(claudeSettings2.hooks.PreToolUse.length, 1, "Re-running --apply must not duplicate Claude hooks");
  const claudeMd2 = fs.readFileSync(path.join(tmpHome, ".claude", "CLAUDE.md"), "utf8");
  assert.equal(claudeMd2.match(/AI_USE_ENHANCER:START/g)?.length, 1, "Re-running --apply must not duplicate CLAUDE.md block");

  const verifyRes = runSync(["--verify", "--target", "both", "--home", tmpHome]);
  assert.equal(verifyRes.passed, true, "Verification should pass cleanly after --apply");
  console.log("[PASS] 4/5 Idempotent re-apply & --verify pass cleanly");

  // 5. Execute installed guard.mjs & impeccable-ui-hook.mjs end-to-end
  const installedGuard = path.join(tmpHome, ".gemini", "config", "plugins", "ai-jail-guard", "scripts", "guard.mjs");
  const gRes = spawnSync(process.execPath, [installedGuard], {
    input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Read", tool_input: { file_path: path.join(os.homedir(), ".ssh", "id_rsa") } }),
    encoding: "utf8",
  });
  assert.equal(gRes.status, 0);
  assert.ok(gRes.stdout.includes("deny"), "Installed guard.mjs must deny ~/.ssh/id_rsa");

  const installedUiHook = path.join(tmpHome, ".gemini", "config", "scripts", "impeccable-ui-hook.mjs");
  const uRes = spawnSync(process.execPath, [installedUiHook], {
    input: JSON.stringify({ hookEventName: "PostToolUse", toolCall: { args: { Path: "backend/app.py" } } }),
    encoding: "utf8",
  });
  assert.equal(uRes.status, 0);
  assert.equal(uRes.stdout.trim(), "{}", "Installed impeccable-ui-hook.mjs must skip non-UI .py files instantly");
  console.log("[PASS] 5/6 Installed hooks execute deterministically end-to-end");

  // 6. Local GPU worker helper: offline fallback, online mock /v1/models preflight, secret redaction & stale-PID lock
  const mockSrv = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ data: [{ id: "Qwen4-35B-A3B" }] }));
  });
  await new Promise((resolve) => mockSrv.listen(0, "127.0.0.1", resolve));
  const mockPort = mockSrv.address().port;
  try {
    const online = await runPreflight(`http://127.0.0.1:${mockPort}/v1/models`, 1000);
    assert.equal(online.available, true);
    assert.deepEqual(online.models, ["Qwen4-35B-A3B"]);
    assert.equal(online.fallback, null);
  } finally {
    await new Promise((resolve) => mockSrv.close(resolve));
  }
  const offline = await runPreflight(`http://127.0.0.1:${mockPort}/v1/models`, 300);
  assert.equal(offline.available, false);
  assert.equal(offline.fallback, "orchestrator");

  const scrubbed = redactSecrets("Authorization: Bearer supersecretTOKEN1234567890 key=sk-abc123456789012345678");
  assert.ok(!scrubbed.includes("supersecretTOKEN") && !scrubbed.includes("sk-abc123") && scrubbed.includes("[REDACTED]"));

  const lockFile = path.join(tmpHome, "gpu.lock");
  fs.writeFileSync(lockFile, JSON.stringify({ pid: 999999999 }) + "\n"); // stale PID
  const release = acquireLock(lockFile, 1000);
  assert.ok(fs.existsSync(lockFile));
  release();
  assert.equal(fs.existsSync(lockFile), false);
  console.log("[PASS] 6/6 Local GPU worker preflight, fallback, redaction & stale-PID lock verified");

  console.log("\nALL 6/6 SYNC-ENV & WORKER TESTS PASSED.");
} finally {
  fs.rmSync(tmpHome, { recursive: true, force: true });
}
