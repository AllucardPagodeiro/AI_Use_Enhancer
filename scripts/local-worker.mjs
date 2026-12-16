#!/usr/bin/env node
// Pure-Node (zero dependencies) helper for optional local GPU worker delegation (/local-worker).
// Provides:
//   1. --preflight  : 1-second non-waking GET /v1/models check with transparent fallback JSON.
//   2. --redact     : scrubs API keys, bearer tokens & private keys from worker logs (stdin or file).
//   3. --lock-run -- <cmd...> : exclusive single-GPU lockfile (stale-PID safe) for --parallel 1 KV cache preservation.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_URL = process.env.LOCAL_LLM_URL || "http://127.0.0.1:8080/v1/models";
const DEFAULT_TIMEOUT_MS = 1000;
const DEFAULT_LOCK_FILE = path.join(os.tmpdir(), "ai-local-worker-gpu.lock");

const SECRET_PATTERNS = [
  /\b(sk-[A-Za-z0-9_-]{16,})\b/g,
  /\b(gh[pousr]_[A-Za-z0-9]{20,})\b/g,
  /\b(AIza[0-9A-Za-z_-]{20,})\b/g,
  /\b(AKIA[0-9A-Z]{16})\b/g,
  /(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

export function redactSecrets(text) {
  let out = String(text || "");
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, (m, p1) => (re.source.startsWith("(Bearer") ? `${p1}[REDACTED]` : "[REDACTED]"));
  }
  return out;
}

export async function runPreflight(url = DEFAULT_URL, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(200, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));
  try {
    const res = await fetch(url, { method: "GET", signal: controller.signal, headers: { Accept: "application/json" } });
    if (!res.ok) {
      return { available: false, url, models: [], fallback: "orchestrator", reason: `HTTP ${res.status}` };
    }
    const body = await res.json().catch(() => ({}));
    const list = Array.isArray(body?.data)
      ? body.data.map((m) => m?.id || m?.name).filter(Boolean)
      : Array.isArray(body?.models)
        ? body.models.map((m) => m?.name || m?.id).filter(Boolean)
        : [];
    return {
      available: list.length > 0,
      url,
      models: list,
      fallback: list.length > 0 ? null : "orchestrator",
      reason: list.length > 0 ? "ok" : "no loaded models",
    };
  } catch (err) {
    return {
      available: false,
      url,
      models: [],
      fallback: "orchestrator",
      reason: err?.name === "AbortError" ? `timeout (${timeoutMs}ms)` : String(err?.code || err?.message || "unreachable"),
    };
  } finally {
    clearTimeout(timer);
  }
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === "EPERM";
  }
}

export function acquireLock(lockFile = DEFAULT_LOCK_FILE, maxWaitMs = 5000) {
  const deadline = Date.now() + Math.max(0, maxWaitMs);
  while (true) {
    try {
      const fd = fs.openSync(lockFile, "wx");
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }) + "\n");
      fs.closeSync(fd);
      return () => {
        try { fs.rmSync(lockFile, { force: true }); } catch { /* ignore */ }
      };
    } catch (err) {
      if (err?.code !== "EEXIST") throw err;
      // Clear stale lock if owning process is gone.
      try {
        const info = JSON.parse(fs.readFileSync(lockFile, "utf8"));
        if (info?.pid && !isPidAlive(Number(info.pid))) {
          fs.rmSync(lockFile, { force: true });
          continue;
        }
      } catch {
        // Ignore partial read while another process writes lock.
      }
      if (Date.now() >= deadline) {
        throw new Error(`GPU worker lock busy: ${lockFile}`);
      }
      // Short deterministic wait via Atomics on a shared buffer (zero busy-spin).
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

async function cli(argv) {
  if (argv.includes("--help") || argv.length === 0) {
    console.log(
      "AI_Use_Enhancer Local GPU Worker Helper (0 AI tokens)\n\n" +
        "Usage:\n" +
        "  node scripts/local-worker.mjs --preflight [--url http://127.0.0.1:8080/v1/models] [--timeout 1000]\n" +
        "  node scripts/local-worker.mjs --redact [file]           Scrub secrets from file or stdin\n" +
        "  node scripts/local-worker.mjs --lock-run -- <cmd...>    Run command under exclusive GPU lockfile"
    );
    return;
  }

  if (argv.includes("--preflight")) {
    const urlIdx = argv.indexOf("--url");
    const toIdx = argv.indexOf("--timeout");
    const url = urlIdx >= 0 && argv[urlIdx + 1] ? argv[urlIdx + 1] : DEFAULT_URL;
    const timeoutMs = toIdx >= 0 && argv[toIdx + 1] ? Number(argv[toIdx + 1]) : DEFAULT_TIMEOUT_MS;
    const res = await runPreflight(url, timeoutMs);
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (argv.includes("--redact")) {
    const idx = argv.indexOf("--redact");
    const fileArg = argv[idx + 1] && !argv[idx + 1].startsWith("--") ? argv[idx + 1] : "";
    const raw = fileArg ? fs.readFileSync(fileArg, "utf8") : fs.readFileSync(0, "utf8");
    process.stdout.write(redactSecrets(raw));
    return;
  }

  if (argv.includes("--lock-run")) {
    const sep = argv.indexOf("--");
    const cmd = sep >= 0 ? argv.slice(sep + 1) : [];
    if (cmd.length === 0) {
      console.error("Usage: node scripts/local-worker.mjs --lock-run -- <cmd...>");
      process.exit(2);
    }
    const lockIdx = argv.indexOf("--lock-file");
    const lockFile = lockIdx >= 0 && argv[lockIdx + 1] ? argv[lockIdx + 1] : DEFAULT_LOCK_FILE;
    const release = acquireLock(lockFile, 60_000);
    try {
      const r = spawnSync(cmd[0], cmd.slice(1), { stdio: "inherit", shell: false });
      process.exit(r.status ?? 1);
    } finally {
      release();
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  cli(process.argv.slice(2)).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
