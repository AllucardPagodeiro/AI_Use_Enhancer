#!/usr/bin/env node
// AI_Use_Enhancer Central Control Hub — Zero-dependency local observability server.
// Binds strictly to 127.0.0.1 with Host/Origin checks. Never exposes secrets or destructive deletes.
//
// Usage:
//   node hub/server.mjs                  # Live local telemetry on http://127.0.0.1:49390
//   node hub/server.mjs --demo           # Synthetic zero-PII showcase mode
//   node hub/server.mjs --port 49395     # Custom loopback port
//   node hub/server.mjs --json-snapshot  # Print snapshot JSON to stdout and exit

import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { collectLiveSnapshot, defaultPaths, readSafeWikiPage } from "./collector.mjs";
import { buildDemoSnapshot, getDemoPageContent } from "./demo-data.mjs";
import { buildOfflineRates, getDailyMarketRates } from "./pricing.mjs";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const CLEAN_SCRIPT = path.resolve(__dirname, "..", "scripts", "ai-clean-all.ps1");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function parseCli(argv) {
  const opts = { port: 49390, demo: false, jsonSnapshot: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--demo") opts.demo = true;
    else if (a === "--json-snapshot") opts.jsonSnapshot = true;
    else if (a === "--port" && argv[i + 1]) opts.port = Number(argv[++i]);
    else if (a === "--help" || a === "-h") {
      console.log(`AI_Use_Enhancer Central Control Hub\n\nOptions:\n  --port <port>    Loopback port (default: 49390)\n  --demo           Serve anonymized synthetic telemetry (safe for screenshots/showcase)\n  --json-snapshot  Emit telemetry snapshot JSON to stdout and exit\n\nExamples:\n  node hub/server.mjs\n  node hub/server.mjs --demo --port 49391`);
      process.exit(0);
    }
  }
  return opts;
}

function isAllowedHost(hostHeader) {
  if (!hostHeader) return true;
  const h = hostHeader.split(":")[0].toLowerCase();
  return h === "127.0.0.1" || h === "localhost" || h === "[::1]";
}

function isAllowedOrigin(originHeader) {
  if (!originHeader) return true;
  return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(originHeader);
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

export function createHubServer({ demo = false, offlinePricing = false, customPaths = {} } = {}) {
  let cachedSnapshot = null;
  let cachedAt = 0;
  const CACHE_TTL_MS = 12_000;
  const paths = { ...defaultPaths(), ...customPaths };

  async function getPricing(force = false) {
    if (demo || offlinePricing) return buildOfflineRates();
    return getDailyMarketRates({ force });
  }

  async function getSnapshot(force = false) {
    if (demo) return { ...buildDemoSnapshot(), pricing: buildOfflineRates() };
    const now = Date.now();
    if (!force && cachedSnapshot && now - cachedAt < CACHE_TTL_MS) return cachedSnapshot;
    const [snap, pricing] = await Promise.all([collectLiveSnapshot(customPaths), getPricing(force)]);
    cachedSnapshot = { ...snap, pricing };
    cachedAt = Date.now();
    return cachedSnapshot;
  }

  return http.createServer(async (req, res) => {
    try {
      if (!isAllowedHost(req.headers.host)) {
        sendJson(res, 403, { error: "Forbidden Host header (loopback only)." });
        return;
      }

      const url = new URL(req.url || "/", "http://127.0.0.1");
      const pathname = url.pathname;

      // API: Telemetry snapshot
      if (req.method === "GET" && pathname === "/api/snapshot") {
        const force = url.searchParams.get("refresh") === "1";
        const snap = await getSnapshot(force);
        sendJson(res, 200, snap);
        return;
      }

      // API: Daily live token pricing + USD->BRL exchange rate (24h cached)
      if (req.method === "GET" && pathname === "/api/pricing") {
        const force = url.searchParams.get("refresh") === "1";
        const rates = await getPricing(force);
        if (cachedSnapshot) cachedSnapshot = { ...cachedSnapshot, pricing: rates };
        sendJson(res, 200, rates);
        return;
      }

      // API: Safe read-only Wiki page reader
      if (req.method === "GET" && pathname === "/api/memory/page") {
        const relPath = url.searchParams.get("path") || "";
        const content = demo ? getDemoPageContent(relPath) : readSafeWikiPage(paths.wikiDir, relPath);
        if (!content) {
          sendJson(res, 404, { error: "Wiki page not found or outside permitted wiki directory." });
          return;
        }
        sendJson(res, 200, { path: relPath, content });
        return;
      }

      // Safe non-destructive POST actions (CSRF header + loopback origin required)
      if (req.method === "POST" && pathname.startsWith("/api/action/")) {
        if (req.headers["x-hub-action"] !== "1" || !isAllowedOrigin(req.headers.origin)) {
          sendJson(res, 403, { error: "Missing X-Hub-Action header or non-loopback Origin." });
          return;
        }

        if (pathname === "/api/action/compact-memory") {
          if (demo) {
            sendJson(res, 200, { ok: true, output: "Demo mode: simulated SQLite compaction (118 KiB reclaimed, 0 pages deleted)." });
            return;
          }
          try {
            const { stdout, stderr } = await execFileAsync("ai-memory", ["compact", "--confirm"], { timeout: 15_000, windowsHide: true });
            cachedSnapshot = null;
            sendJson(res, 200, { ok: true, output: (stdout || stderr).trim() });
          } catch (err) {
            sendJson(res, 500, { ok: false, error: (err.stderr || err.message || "ai-memory compact failed").trim() });
          }
          return;
        }

        if (pathname === "/api/action/disk-inventory") {
          if (demo) {
            sendJson(res, 200, {
              ok: true,
              inventory: {
                mode: "dry-run",
                freeGB: 142.6,
                summary: { staleProjectMB: 312.4, packageCacheMB: 184.2, ideCacheMB: 62.5, staleBrainTempMB: 19.8, allBrainMB: 48.6, pendingUserDistill: 0 },
              },
            });
            return;
          }
          if (process.platform !== "win32" || !fs.existsSync(CLEAN_SCRIPT)) {
            const snap = await getSnapshot(true);
            sendJson(res, 200, { ok: true, inventory: { mode: "dry-run", summary: snap.environment.disk } });
            return;
          }
          try {
            const { stdout } = await execFileAsync(
              "pwsh",
              ["-NoProfile", "-File", CLEAN_SCRIPT, "-KeepDays", "14", "-MinMB", "1", "-Json"],
              { timeout: 30_000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }
            );
            const idx = stdout.indexOf("{");
            const inventory = idx >= 0 ? JSON.parse(stdout.slice(idx)) : { raw: stdout };
            sendJson(res, 200, { ok: true, inventory });
          } catch (err) {
            sendJson(res, 500, { ok: false, error: (err.stderr || err.message || "Disk inventory failed").trim() });
          }
          return;
        }

        sendJson(res, 404, { error: "Unknown action." });
        return;
      }

      // Static frontend assets
      if (req.method === "GET") {
        const cleanRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const resolved = path.resolve(PUBLIC_DIR, cleanRel);
        if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== path.join(PUBLIC_DIR, "index.html")) {
          sendJson(res, 403, { error: "Forbidden." });
          return;
        }
        if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          const ext = path.extname(resolved).toLowerCase();
          res.writeHead(200, {
            "Content-Type": MIME[ext] || "application/octet-stream",
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff",
          });
          fs.createReadStream(resolved).pipe(res);
          return;
        }
      }

      sendJson(res, 404, { error: "Not found." });
    } catch (err) {
      sendJson(res, 500, { error: err?.message || "Internal server error" });
    }
  });
}

// Run as CLI entrypoint when invoked directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const opts = parseCli(process.argv.slice(2));
  if (opts.jsonSnapshot) {
    const snap = opts.demo
      ? { ...buildDemoSnapshot(), pricing: buildOfflineRates() }
      : { ...(await collectLiveSnapshot()), pricing: await getDailyMarketRates() };
    process.stdout.write(JSON.stringify(snap, null, 2) + "\n");
    process.exit(0);
  }

  const server = createHubServer({ demo: opts.demo });
  server.listen(opts.port, "127.0.0.1", () => {
    const modeTag = opts.demo ? "DEMO (synthetic data)" : "LIVE (local telemetry)";
    console.log(`AI_Use_Enhancer Control Hub running in ${modeTag} mode`);
    console.log(`url: http://127.0.0.1:${opts.port}`);
    console.log("Press Ctrl+C to stop.");
  });
}
