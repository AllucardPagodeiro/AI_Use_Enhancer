#!/usr/bin/env node
// Automated self-test for AI_Use_Enhancer Central Control Hub (server, collector, security guards).
// Uses ephemeral localhost ports & isolated temp fixtures; touches zero personal files.

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { collectLiveSnapshot, normalizeModel } from "./collector.mjs";
import { buildOfflineRates, resolveModelRate } from "./pricing.mjs";
import { createHubServer } from "./server.mjs";

function req(port, reqPath, { method = "GET", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ hostname: "127.0.0.1", port, path: reqPath, method, headers }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    r.on("error", reject);
    r.end();
  });
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ai-hub-test-"));

try {
  // 1. Model normalization check
  assert.deepEqual(normalizeModel("gemini-4-neon-xhigh").tier, "Frontier");
  assert.deepEqual(normalizeModel("gemini-4-hydrogen-tiered-high").tier, "Fast");
  assert.deepEqual(normalizeModel("claude-haiku-4-5").tier, "Fast");
  assert.deepEqual(normalizeModel("claude-opus-5-5-high").tier, "Frontier");
  console.log("[PASS] 1/7 Model normalization & tier classification");

  // 2. Isolated dual-harness collector test (Antigravity + Claude Code + Wiki Graph)
  const brainDir = path.join(tmpRoot, "brain");
  const claudeDir = path.join(tmpRoot, "claude");
  const wikiDir = path.join(tmpRoot, "wiki");
  const agySid = "11111111-1111-4111-8111-111111111111";
  const claudeSid = "22222222-2222-4222-8222-222222222222";

  fs.mkdirSync(path.join(brainDir, agySid, ".system_generated", "logs"), { recursive: true });
  fs.writeFileSync(
    path.join(brainDir, agySid, ".system_generated", "logs", "transcript.jsonl"),
    [
      JSON.stringify({ type: "USER_INPUT", created_at: "2026-12-07T10:00:00Z", content: "Build hub in /Users/dev/Projects/demo-hub" }),
      JSON.stringify({ type: "PLANNER_RESPONSE", created_at: "2026-12-07T10:02:00Z", model: "gemini-4-neon-xhigh", input_tokens: 12000, cache_read_tokens: 80000, output_tokens: 1500 }),
    ].join("\n") + "\n"
  );

  fs.mkdirSync(path.join(claudeDir, "proj-a"), { recursive: true });
  fs.writeFileSync(
    path.join(claudeDir, "proj-a", `${claudeSid}.jsonl`),
    JSON.stringify({
      type: "assistant",
      timestamp: "2026-12-08T12:00:00Z",
      cwd: "/Users/dev/Projects/claude-demo",
      message: { model: "claude-haiku-4-5", usage: { input_tokens: 2000, cache_read_input_tokens: 18000, output_tokens: 400 } },
    }) + "\n"
  );

  fs.mkdirSync(path.join(wikiDir, "_global", "notes", "archive"), { recursive: true });
  fs.writeFileSync(
    path.join(wikiDir, "_global", "notes", "archive", "hub-note.md"),
    `---\ntitle: Hub Test Note\ntier: semantic\ntags: [dashboard, telemetry]\n---\n# Hub Test Note\nSource session: \`${agySid}\`\n`
  );

  const liveSnap = await collectLiveSnapshot({
    brainDir,
    claudeProjectsDir: claudeDir,
    wikiDir,
    geminiConfigDir: path.join(tmpRoot, "empty-gemini"),
    claudeConfigDir: path.join(tmpRoot, "empty-claude"),
  });
  assert.equal(liveSnap.records.length, 2, "Should collect 1 Antigravity + 1 Claude Code record");
  const agyRec = liveSnap.records.find((r) => r.harness === "antigravity");
  const ccRec = liveSnap.records.find((r) => r.harness === "claude");
  assert.equal(agyRec.project, "demo-hub");
  assert.equal(agyRec.cacheReadTokens, 80000);
  assert.equal(ccRec.project, "claude-demo");
  assert.equal(ccRec.tier, "Fast");
  assert.equal(liveSnap.aiMemory.wikiPages.length, 1);
  assert.ok(liveSnap.aiMemory.graph.nodes.length >= 3, "Knowledge graph should include project, page, and tags");
  console.log("[PASS] 2/7 Isolated dual-harness collector (Antigravity + Claude Code + Wiki Graph)");

  // 3. Spin up demo server on ephemeral loopback port
  const server = createHubServer({ demo: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const htmlRes = await req(port, "/");
    assert.equal(htmlRes.status, 200);
    assert.ok(htmlRes.body.includes("AI_Use_Enhancer"));

    const snapRes = await req(port, "/api/snapshot");
    assert.equal(snapRes.status, 200);
    const demoData = JSON.parse(snapRes.body);
    assert.equal(demoData.mode, "demo");
    assert.ok(demoData.records.length >= 15);
    assert.ok(demoData.aiMemory.graph.nodes.length >= 10);
    assert.ok(demoData.environment.codeGraph?.installed && demoData.environment.codeGraph.events.length >= 4, "Demo snapshot should include Local Code Graph telemetry");
    assert.ok(demoData.pricing && demoData.pricing.usdToBrl > 1, "Snapshot should include pricing & FX rate");
    console.log("[PASS] 3/7 Demo server serves HTML + rich telemetry snapshot + pricing");

    // 4. Wiki page reader & path-traversal rejection
    const okPage = await req(port, "/api/memory/page?path=_global/notes/archive/api-rate-limiter-architecture.md");
    assert.equal(okPage.status, 200);
    assert.ok(JSON.parse(okPage.body).content.includes("Sliding-Window"));

    const badTraversal = await req(port, "/api/memory/page?path=../../etc/passwd");
    assert.equal(badTraversal.status, 404);
    console.log("[PASS] 4/7 Wiki reader & path-traversal guard");

    // 5. Security guards: DNS rebinding Host rejection + CSRF header on POST actions
    const badHost = await req(port, "/api/snapshot", { headers: { Host: "evil.example.com" } });
    assert.equal(badHost.status, 403);

    const noCsrf = await req(port, "/api/action/compact-memory", { method: "POST" });
    assert.equal(noCsrf.status, 403);

    const badOrigin = await req(port, "/api/action/compact-memory", {
      method: "POST",
      headers: { "X-Hub-Action": "1", Origin: "https://evil.example.com" },
    });
    assert.equal(badOrigin.status, 403);
    console.log("[PASS] 5/7 Loopback Host & POST CSRF/Origin security guards");

    // 6. Valid safe POST actions in demo mode
    const compactOk = await req(port, "/api/action/compact-memory", {
      method: "POST",
      headers: { "X-Hub-Action": "1", Origin: `http://127.0.0.1:${port}` },
    });
    assert.equal(compactOk.status, 200);
    assert.equal(JSON.parse(compactOk.body).ok, true);

    const diskOk = await req(port, "/api/action/disk-inventory", {
      method: "POST",
      headers: { "X-Hub-Action": "1", Origin: `http://127.0.0.1:${port}` },
    });
    assert.equal(diskOk.status, 200);
    assert.equal(JSON.parse(diskOk.body).ok, true);
    console.log("[PASS] 6/7 Safe POST actions (compact-memory & read-only disk-inventory)");

    // 7. Daily pricing engine, model-rate fallback resolution, /api/pricing & i18n asset
    const pricingRes = await req(port, "/api/pricing");
    assert.equal(pricingRes.status, 200);
    const pricingData = JSON.parse(pricingRes.body);
    assert.ok(pricingData.usdToBrl > 1 && pricingData.models["Gemini 4 Neon"]?.in1M > 0);
    const exactRate = resolveModelRate("Gemini 4 Neon", "Frontier", pricingData.models);
    assert.equal(exactRate.resolvedFrom, "Gemini 4 Neon");
    const familyRate = resolveModelRate("claude-sonnet-4-6-custom", "Balanced", pricingData.models);
    assert.equal(familyRate.resolvedFrom, "Claude Sonnet");
    const tierRate = resolveModelRate("mystery-local-llm", "Fast", pricingData.models);
    assert.equal(tierRate.matchType, "tier-fallback");
    assert.ok(buildOfflineRates().usdToBrl > 1);
    const i18nRes = await req(port, "/i18n.js");
    assert.equal(i18nRes.status, 200);
    assert.ok(i18nRes.body.includes("term_cache_read"));
    const glossRes = await req(port, "/glossary-data.js");
    assert.equal(glossRes.status, 200);
    const { GLOSSARY_TERMS, INFO_TO_GLOSSARY } = await import("./public/glossary-data.js");
    const termIds = new Set(GLOSSARY_TERMS.map((tm) => tm.id));
    assert.ok(termIds.size >= 20, "Glossary should cover core technical terms");
    for (const tm of GLOSSARY_TERMS) {
      for (const rel of tm.related || []) {
        assert.ok(termIds.has(rel), `Broken glossary related link: ${tm.id} -> ${rel}`);
      }
    }
    for (const [tipKey, gid] of Object.entries(INFO_TO_GLOSSARY)) {
      assert.ok(termIds.has(gid), `Broken INFO_TO_GLOSSARY link: ${tipKey} -> ${gid}`);
    }
    console.log("[PASS] 7/7 Daily pricing engine, model-rate mapping, /api/pricing, i18n & glossary graph integrity");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log("\nALL 7/7 CONTROL HUB TESTS PASSED.");
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
