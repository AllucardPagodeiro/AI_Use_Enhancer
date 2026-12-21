// Synthetic, zero-PII demonstration dataset for `node hub/server.mjs --demo`
// and public repository showcase previews.

function daysAgoIso(daysAgo, hour = 14) {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  d.setUTCHours(hour, 15, 0, 0);
  return d.toISOString();
}

function dayStr(daysAgo) {
  return daysAgoIso(daysAgo).slice(0, 10);
}

const DEMO_PAGES_CONTENT = {
  "_global/notes/archive/api-rate-limiter-architecture.md": `---
title: Sliding-Window Rate Limiter Architecture
kind: decision
tier: semantic
tags: [archive, security, backend, redis, auth]
entities: [api-gateway, auth-service]
---
# Sliding-Window Rate Limiter Architecture

Source session: \`a1b2c3d4-1111-4000-8000-000000000001\`

## Decision
Replaced fixed-window counters with an atomic Lua sliding-window rate limiter on \`POST /api/auth/login\` (5 attempts / 60s per IP+account pair).

## Lessons
- Fixed windows allowed 2x burst traffic across minute boundaries.
- Returning \`Retry-After\` headers alongside HTTP \`429\` eliminated retry storms from mobile clients.
- Verified with baseline-vs-treatment load tests via \`/verify-this\`.`,

  "_global/notes/archive/zero-ai-disk-hygiene-pipeline.md": `---
title: Zero-AI-First Disk Cleanup & Distill-Before-Delete
kind: concept
tier: semantic
tags: [archive, automation, tokens, ai-memory, cleanup]
entities: [ai-clean-all, extract-session-digest]
---
# Zero-AI-First Disk Cleanup & Distill-Before-Delete

Source session: \`a1b2c3d4-1111-4000-8000-000000000002\`

## Architecture
- **Tier A (0 AI tokens):** IDE caches, package manager caches (\`npm\` + \`_npx\`, \`pnpm\`, \`uv\`, \`pip\`), SQLite \`ai-memory compact --confirm\`, and stale \`scratch/\` folders.
- **Tier B (Distill-Before-Delete):** Deterministic Node.js streamer filters subagents and batch workers at 0 tokens, compresses real sessions from multi-MB to ~3 KB, and delegates synthesis to an isolated fast-tier subagent (Haiku / Hydrogen).`,

  "_global/notes/archive/web-dashboard-design-system.md": `---
title: Operate-Mode Telemetry Dashboard System
kind: decision
tier: semantic
tags: [archive, frontend, accessibility, css, design-system]
entities: [control-hub, modern-web-guidance]
---
# Operate-Mode Telemetry Dashboard System

Source session: \`a1b2c3d4-1111-4000-8000-000000000003\`

## Standards
- Use \`<meta name="color-scheme">\` paired with CSS \`light-dark()\` for zero-FOUC theme switching.
- Use native \`<dialog>\` with \`showModal()\` and \`overscroll-behavior: contain\` instead of custom modal focus traps.
- Enforce tabular numerals across all KPIs, chart axes, and dense data tables.`,

  "acme-api/notes/gotchas/sqlite-wal-checkpoint.md": `---
title: SQLite WAL File Growth Under Long-Lived Readers
kind: gotcha
tier: semantic
tags: [sqlite, performance, backend, storage]
entities: [acme-api, sqlite-wal]
---
# SQLite WAL File Growth Under Long-Lived Readers

## Root Cause
Unclosed read transactions prevented automatic WAL checkpointing, causing \`db.sqlite-wal\` to grow past 400 MB.

## Fix
Enforced explicit reader disposal inside \`finally\` blocks and added a scheduled \`PRAGMA wal_checkpoint(TRUNCATE)\` health check.`,

  "storefront-ui/notes/decisions/ban-product-useeffect.md": `---
title: Ban Raw useEffect in Product Components
kind: decision
tier: semantic
tags: [frontend, lint, architecture, trust-pyramid]
entities: [storefront-ui, biome]
---
# Ban Raw useEffect in Product Components

## Rationale (Poteto Trust Pyramid)
Agents repeatedly introduced subtle race conditions with raw \`useEffect\` data fetching. Banned \`useEffect\` in \`src/features/**\` via lint diagnostic pointing directly to \`useQuery\` / framework hooks, eliminating an entire class of PR review comments.`,

  "acme-api/sessions/a1b2c3d4-1111-4000-8000-000000000004.md": `---
title: Refactor webhook retry queue and add integration tests
kind: session
tier: episodic
tags: [backend, webhooks, testing]
entities: [acme-api]
---
# Refactor webhook retry queue and add integration tests

12 prompts, 84 completed tool calls across edit_file, run_command, read_file.

_Synthesised by ai-memory (M3, no-LLM heuristic)._`,
};

export function getDemoPageContent(relPath) {
  return DEMO_PAGES_CONTENT[relPath] || null;
}

export function buildDemoSnapshot() {
  const records = [];
  const sessions = [];

  const specs = [
    { day: 13, project: "acme-api", harness: "claude", model: "Claude Opus", modelRaw: "claude-opus-4-6", tier: "Frontier", inT: 980_000, cacheT: 9_400_000, outT: 142_000, steps: 38, kind: "User", memory: "Distilled" },
    { day: 13, project: "acme-api", harness: "claude", model: "Claude Haiku", modelRaw: "claude-haiku-4-5", tier: "Fast", inT: 320_000, cacheT: 2_800_000, outT: 48_000, steps: 26, kind: "Subagent", memory: "None" },
    { day: 11, project: "storefront-ui", harness: "antigravity", model: "Gemini 4 Neon", modelRaw: "gemini-4-neon-xhigh", tier: "Frontier", inT: 1_850_000, cacheT: 18_200_000, outT: 295_000, steps: 64, kind: "User", memory: "Distilled" },
    { day: 11, project: "storefront-ui", harness: "antigravity", model: "Gemini 4 Hydrogen", modelRaw: "gemini-4-hydrogen-high", tier: "Fast", inT: 540_000, cacheT: 4_100_000, outT: 79_000, steps: 42, kind: "Subagent", memory: "None" },
    { day: 9, project: "data-pipeline", harness: "claude", model: "Claude Sonnet", modelRaw: "claude-sonnet-4-6", tier: "Balanced", inT: 1_240_000, cacheT: 11_600_000, outT: 188_000, steps: 51, kind: "User", memory: "Distilled" },
    { day: 9, project: "data-pipeline", harness: "claude", model: "Claude Haiku", modelRaw: "claude-haiku-4-5", tier: "Fast", inT: 410_000, cacheT: 3_650_000, outT: 54_000, steps: 33, kind: "Subagent", memory: "None" },
    { day: 7, project: "ai-use-enhancer", harness: "antigravity", model: "Gemini 4 Neon", modelRaw: "gemini-4-neon-xhigh", tier: "Frontier", inT: 2_620_000, cacheT: 26_900_000, outT: 384_000, steps: 91, kind: "User", memory: "Distilled" },
    { day: 7, project: "ai-use-enhancer", harness: "antigravity", model: "Gemini 4 Hydrogen", modelRaw: "gemini-4-hydrogen-tiered-high", tier: "Fast", inT: 790_000, cacheT: 6_400_000, outT: 112_000, steps: 58, kind: "Subagent", memory: "None" },
    { day: 5, project: "acme-api", harness: "claude", model: "Claude Sonnet", modelRaw: "claude-sonnet-4-6", tier: "Balanced", inT: 1_480_000, cacheT: 14_300_000, outT: 215_000, steps: 55, kind: "User", memory: "Distilled" },
    { day: 4, project: "mobile-companion", harness: "antigravity", model: "Gemini 4 Carbon", modelRaw: "gemini-4-carbon-high", tier: "Balanced", inT: 910_000, cacheT: 7_900_000, outT: 146_000, steps: 41, kind: "User", memory: "RawStub" },
    { day: 3, project: "storefront-ui", harness: "antigravity", model: "Gemini 4 Neon", modelRaw: "gemini-4-neon-high", tier: "Frontier", inT: 2_120_000, cacheT: 22_400_000, outT: 318_000, steps: 72, kind: "User", memory: "Distilled" },
    { day: 3, project: "storefront-ui", harness: "antigravity", model: "Gemini 4 Hydrogen", modelRaw: "gemini-4-hydrogen-high", tier: "Fast", inT: 660_000, cacheT: 5_250_000, outT: 94_000, steps: 47, kind: "Subagent", memory: "None" },
    { day: 2, project: "data-pipeline", harness: "claude", model: "Claude Opus", modelRaw: "claude-opus-4-6", tier: "Frontier", inT: 1_390_000, cacheT: 13_800_000, outT: 204_000, steps: 44, kind: "User", memory: "Distilled" },
    { day: 2, project: "data-pipeline", harness: "claude", model: "Claude Haiku", modelRaw: "claude-haiku-4-5", tier: "Fast", inT: 480_000, cacheT: 4_100_000, outT: 68_000, steps: 39, kind: "Subagent", memory: "None" },
    { day: 1, project: "ai-use-enhancer", harness: "antigravity", model: "Gemini 4 Neon", modelRaw: "gemini-4-neon-xhigh", tier: "Frontier", inT: 3_150_000, cacheT: 31_500_000, outT: 442_000, steps: 108, kind: "User", memory: "Distilled" },
    { day: 1, project: "ai-use-enhancer", harness: "antigravity", model: "Gemini 4 Hydrogen", modelRaw: "gemini-4-hydrogen-tiered-high", tier: "Fast", inT: 1_020_000, cacheT: 8_900_000, outT: 135_000, steps: 67, kind: "Subagent", memory: "None" },
    { day: 0, project: "ai-use-enhancer", harness: "antigravity", model: "Gemini 4 Neon", modelRaw: "gemini-4-neon-xhigh", tier: "Frontier", inT: 1_640_000, cacheT: 16_800_000, outT: 248_000, steps: 52, kind: "User", memory: "RawStub" },
    { day: 0, project: "acme-api", harness: "claude", model: "Claude Sonnet", modelRaw: "claude-sonnet-4-6", tier: "Balanced", inT: 820_000, cacheT: 8_400_000, outT: 121_000, steps: 29, kind: "User", memory: "RawStub" },
    { day: 0, project: "acme-api", harness: "claude", model: "Claude Haiku", modelRaw: "claude-haiku-4-5", tier: "Fast", inT: 290_000, cacheT: 2_600_000, outT: 41_000, steps: 21, kind: "Subagent", memory: "None" },
  ];

  specs.forEach((s, idx) => {
    const sid = `demo-${String(idx + 1).padStart(4, "0")}-${s.project.slice(0, 6)}`;
    const ts = daysAgoIso(s.day, 10 + (idx % 10));
    const day = dayStr(s.day);
    records.push({
      day,
      timestamp: ts,
      sessionId: sid,
      harness: s.harness,
      project: s.project,
      model: s.model,
      modelRaw: s.modelRaw,
      tier: s.tier,
      inputTokens: s.inT,
      cacheReadTokens: s.cacheT,
      outputTokens: s.outT,
      steps: s.steps,
    });
    sessions.push({
      sessionId: sid,
      harness: s.harness,
      project: s.project,
      kind: s.kind,
      memoryStatus: s.memory,
      primaryModel: s.model,
      primaryTier: s.tier,
      firstAt: ts,
      lastAt: ts,
      day,
      inputTokens: s.inT,
      cacheReadTokens: s.cacheT,
      outputTokens: s.outT,
      steps: s.steps,
      totalMB: Number(((s.steps * 0.14) + (s.kind === "User" ? 1.8 : 0.4)).toFixed(2)),
    });
  });

  const wikiPages = [
    { relPath: "_global/notes/archive/api-rate-limiter-architecture.md", project: "_global", title: "Sliding-Window Rate Limiter Architecture", kind: "decision", tier: "semantic", tags: ["archive", "security", "backend", "redis", "auth"], entities: ["api-gateway", "auth-service"], words: 92, updatedAt: daysAgoIso(6), isHeuristic: false, citedSessions: ["a1b2c3d4-1111-4000-8000-000000000001"] },
    { relPath: "_global/notes/archive/zero-ai-disk-hygiene-pipeline.md", project: "_global", title: "Zero-AI-First Disk Cleanup & Distill-Before-Delete", kind: "concept", tier: "semantic", tags: ["archive", "automation", "tokens", "ai-memory", "cleanup"], entities: ["ai-clean-all", "extract-session-digest"], words: 84, updatedAt: daysAgoIso(2), isHeuristic: false, citedSessions: ["a1b2c3d4-1111-4000-8000-000000000002"] },
    { relPath: "_global/notes/archive/web-dashboard-design-system.md", project: "_global", title: "Operate-Mode Telemetry Dashboard System", kind: "decision", tier: "semantic", tags: ["archive", "frontend", "accessibility", "css", "design-system"], entities: ["control-hub", "modern-web-guidance"], words: 78, updatedAt: daysAgoIso(1), isHeuristic: false, citedSessions: ["a1b2c3d4-1111-4000-8000-000000000003"] },
    { relPath: "acme-api/notes/gotchas/sqlite-wal-checkpoint.md", project: "acme-api", title: "SQLite WAL File Growth Under Long-Lived Readers", kind: "gotcha", tier: "semantic", tags: ["sqlite", "performance", "backend", "storage"], entities: ["acme-api", "sqlite-wal"], words: 64, updatedAt: daysAgoIso(4), isHeuristic: false, citedSessions: [] },
    { relPath: "storefront-ui/notes/decisions/ban-product-useeffect.md", project: "storefront-ui", title: "Ban Raw useEffect in Product Components", kind: "decision", tier: "semantic", tags: ["frontend", "lint", "architecture", "trust-pyramid"], entities: ["storefront-ui", "biome"], words: 71, updatedAt: daysAgoIso(3), isHeuristic: false, citedSessions: [] },
    { relPath: "acme-api/sessions/a1b2c3d4-1111-4000-8000-000000000004.md", project: "acme-api", title: "Refactor webhook retry queue and add integration tests", kind: "session", tier: "episodic", tags: ["backend", "webhooks", "testing"], entities: ["acme-api"], words: 38, updatedAt: daysAgoIso(0), isHeuristic: true, citedSessions: ["a1b2c3d4-1111-4000-8000-000000000004"] },
  ];

  const graph = buildKnowledgeGraph(wikiPages);

  return {
    mode: "demo",
    generatedAt: new Date().toISOString(),
    host: {
      platform: "demo (cross-platform)",
      nodeVersion: process.version,
      harnessesDetected: ["antigravity", "claude-code"],
      freeDiskGB: 142.6,
    },
    records,
    sessions,
    aiMemory: {
      online: true,
      version: "3.7.3",
      bind: "127.0.0.1:49374",
      authPosture: "token",
      captureMode: "denylist",
      okfMigrated: true,
      counts: { pagesLatest: 18, pagesAll: 42, sessions: 14, observations: 1840 },
      derived: {
        pagesFtsRows: 42,
        observationsFtsRows: 1840,
        embeddingRows: 42,
        missingEmbeddings: 0,
        embedFailuresUnresolved: 0,
        embedModel: "local/all-MiniLM-L6-v2",
        embedDim: 384,
        embedStatus: "ok",
        embedLastCallAt: daysAgoIso(0, 18),
        llmStatus: "disabled",
        linksCount: 9,
        unresolvedLinks: 0,
      },
      storage: {
        databaseBytes: 4_820_992,
        reclaimableBytes: 118_784,
        pageSize: 4096,
        pageCount: 1177,
        freelistCount: 29,
        freeBytes: 153_115_582_464,
      },
      spool: { pending: 2, oldestAgeMs: 14_200, retriesTotal: 0, capacity: 10000 },
      writeQueue: { used: 0, capacity: 1024 },
      consolidation: { pending: 0, running: 0, completed: 0, failed: 0 },
      ingest: {
        accepted: 412,
        stored: 412,
        droppedByPolicy: 378,
        failed: 0,
        droppedUnauthorized: 0,
        droppedCollision: 0,
        droppedInvalid: 0,
        shedSaturated: 0,
        shedRateLimited: 0,
      },
      projects: [
        { workspace: "default", name: "_global", pages: 3, updatedAt: daysAgoIso(1) },
        { workspace: "default", name: "ai-use-enhancer", pages: 5, updatedAt: daysAgoIso(0) },
        { workspace: "default", name: "acme-api", pages: 4, updatedAt: daysAgoIso(0) },
        { workspace: "default", name: "storefront-ui", pages: 4, updatedAt: daysAgoIso(3) },
        { workspace: "default", name: "data-pipeline", pages: 2, updatedAt: daysAgoIso(2) },
      ],
      wikiPages,
      graph,
    },
    environment: {
      toolchain: [
        { name: "node", category: "Web/TS", status: "ok", version: "v24.1.0" },
        { name: "pnpm", category: "Web/TS", status: "ok", version: "10.12.0" },
        { name: "biome", category: "Web/TS", status: "ok", version: "2.6.10" },
        { name: "fnm", category: "Web/TS", status: "ok", version: "1.39.0" },
        { name: "python", category: "Python", status: "ok", version: "3.12.6" },
        { name: "uv", category: "Python", status: "ok", version: "0.13.13" },
        { name: "ruff", category: "Python", status: "ok", version: "0.17.6" },
        { name: "git", category: "Core CLI", status: "ok", version: "2.48.1" },
        { name: "gh", category: "Core CLI", status: "ok", version: "2.105.0" },
        { name: "rg", category: "Core CLI", status: "ok", version: "16.0.0" },
        { name: "fd", category: "Core CLI", status: "ok", version: "10.5.2" },
        { name: "jq", category: "Core CLI", status: "ok", version: "1.8.2" },
        { name: "fzf", category: "Core CLI", status: "ok", version: "0.75.0" },
        { name: "delta", category: "Core CLI", status: "ok", version: "0.23.0" },
        { name: "pwsh", category: "Shell", status: "ok", version: "7.5.0" },
        { name: "ai-memory", category: "AI Runtime", status: "ok", version: "3.7.3" },
        { name: "agy", category: "AI Runtime", status: "ok", version: "1.5.25" },
      ],
      plugins: [
        { name: "ai-jail-guard", harness: "dual", skills: 1, slashOnly: 1, hooks: 1, status: "active" },
        { name: "auto-pilot", harness: "dual", skills: 0, slashOnly: 0, hooks: 2, status: "active" },
        { name: "maintainer-ops", harness: "antigravity", skills: 16, slashOnly: 16, hooks: 0, status: "active" },
        { name: "github-cli", harness: "dual", skills: 2, slashOnly: 1, hooks: 0, status: "active" },
        { name: "ponytail", harness: "dual", skills: 6, slashOnly: 3, hooks: 0, status: "active" },
        { name: "mattpocock-skills", harness: "dual", skills: 27, slashOnly: 16, hooks: 0, status: "active" },
        { name: "modern-web-guidance", harness: "dual", skills: 2, slashOnly: 0, hooks: 0, status: "active" },
        { name: "impeccable", harness: "dual", skills: 1, slashOnly: 0, hooks: 1, status: "active" },
      ],
      rules: [
        { name: "skill-orchestration.md", harness: "antigravity", bytes: 4447, estTokens: 1112 },
        { name: "CLAUDE.md", harness: "claude-code", bytes: 1920, estTokens: 480 },
        { name: "ponytail/AGENTS.md", harness: "dual", bytes: 2752, estTokens: 688 },
      ],
      hooks: [
        { name: "ai-jail-guard", event: "PreToolUse", latencyMs: 42, tokenCost: 0, scope: "Secrets + workspace + Git safety" },
        { name: "auto-pilot", event: "SessionStart + PreInvocation", latencyMs: 40, tokenCost: 0, scope: "/compact watchdog + JIT skill router" },
        { name: "ai-memory", event: "SessionStart + PostToolUse + Stop", latencyMs: 18, tokenCost: 0, scope: "Zero-LLM capture (denylist + drop pre-tool-use)" },
        { name: "verify-edit", event: "PostToolUse", latencyMs: 65, tokenCost: 0, scope: "Instant ruff / biome checks per edit" },
      ],
      codeGraph: {
        installed: true,
        scriptPath: "~/.gemini/config/scripts/code-graph.mjs",
        events: [
          { ts: daysAgoIso(5), day: daysAgoIso(5).slice(0, 10), cmd: "index", project: "acme-api", files: 142, symbols: 1180, estTokensReturned: 0, avoidedTokens: 0, durationMs: 410 },
          { ts: daysAgoIso(4), day: daysAgoIso(4).slice(0, 10), cmd: "explore", project: "acme-api", files: 142, symbols: 1180, estTokensReturned: 1420, avoidedTokens: 16800, durationMs: 38 },
          { ts: daysAgoIso(3), day: daysAgoIso(3).slice(0, 10), cmd: "impact", project: "acme-api", files: 142, symbols: 1180, estTokensReturned: 210, avoidedTokens: 12400, durationMs: 24 },
          { ts: daysAgoIso(2), day: daysAgoIso(2).slice(0, 10), cmd: "explore", project: "storefront-ui", files: 98, symbols: 840, estTokensReturned: 1290, avoidedTokens: 14200, durationMs: 31 },
          { ts: daysAgoIso(1), day: daysAgoIso(1).slice(0, 10), cmd: "explore", project: "ai-use-enhancer", files: 50, symbols: 406, estTokensReturned: 1150, avoidedTokens: 9600, durationMs: 22 },
          { ts: daysAgoIso(0), day: daysAgoIso(0).slice(0, 10), cmd: "impact", project: "ai-use-enhancer", files: 50, symbols: 406, estTokensReturned: 180, avoidedTokens: 7800, durationMs: 19 },
        ],
      },
      disk: {
        brainTotalMB: 48.6,
        brainSessions: 19,
        distilledCount: 9,
        rawStubCount: 3,
        pendingUserDistill: 0,
        freeDiskGB: 142.6,
      },
    },
  };
}

export function buildKnowledgeGraph(wikiPages) {
  const nodes = [];
  const edges = [];
  const seen = new Set();

  const addNode = (node) => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    nodes.push(node);
  };

  const tagCounts = new Map();
  for (const p of wikiPages) {
    for (const t of p.tags || []) {
      const k = String(t).toLowerCase();
      tagCounts.set(k, (tagCounts.get(k) || 0) + 1);
    }
  }

  for (const p of wikiPages) {
    const projId = `proj:${p.project}`;
    addNode({ id: projId, type: "project", label: p.project });

    const pageId = `page:${p.relPath}`;
    addNode({
      id: pageId,
      type: p.tier === "semantic" && !p.isHeuristic ? "semantic" : "episodic",
      label: p.title.length > 34 ? p.title.slice(0, 33) + "…" : p.title,
      fullTitle: p.title,
      relPath: p.relPath,
      project: p.project,
      words: p.words,
    });
    edges.push({ source: projId, target: pageId, kind: "owns" });

    // Attach top tags/entities (keep graph legible: max 4 tags per page)
    const rankedTags = [...new Set([...(p.tags || []), ...(p.entities || [])])]
      .map((t) => String(t).toLowerCase())
      .filter((t) => t && t !== "archive" && t !== p.project.toLowerCase())
      .sort((a, b) => (tagCounts.get(b) || 0) - (tagCounts.get(a) || 0))
      .slice(0, 4);

    for (const tag of rankedTags) {
      const tagId = `tag:${tag}`;
      addNode({ id: tagId, type: "tag", label: `#${tag}` });
      edges.push({ source: pageId, target: tagId, kind: "tagged" });
    }
  }

  return { nodes, edges };
}
