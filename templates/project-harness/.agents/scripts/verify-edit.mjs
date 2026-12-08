#!/usr/bin/env node
// Fast deterministic PostToolUse syntax/lint feedback for edited JS/TS/JSON/CSS (biome) and Python (ruff).
// Dual-harness: supports BOTH Claude Code (tool_input.file_path) and Google Antigravity (toolCall.args.Path).
// Prints nothing on clean files; reports concise diagnostics on stderr when a check fails.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function runBin(bin, args) {
  if (process.platform === "win32" && bin === "biome") {
    return spawnSync("cmd.exe", ["/d", "/s", "/c", "biome", ...args], { encoding: "utf8" });
  }
  return spawnSync(bin, args, { encoding: "utf8" });
}

function main() {
  let raw = "";
  try { raw = fs.readFileSync(0, "utf8"); } catch { process.stdout.write("{}\n"); return; }

  let payload;
  try { payload = JSON.parse(raw || "{}"); } catch { process.stdout.write("{}\n"); return; }

  const args = payload?.tool_input || payload?.toolCall?.args || {};
  const filePath = args.file_path || args.Path || args.TargetFile || args.AbsolutePath || args.path || "";
  if (!filePath || !fs.existsSync(filePath)) {
    process.stdout.write("{}\n");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const isPython = ext === ".py";
  const isBiome = [".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".json", ".jsonc", ".css"].includes(ext);

  if (isPython) {
    const res = runBin("ruff", ["check", "--no-fix", "--output-format", "concise", filePath]);
    if (res.status && res.status !== 0 && res.stdout) {
      process.stderr.write(`[ruff] ${res.stdout.trim()}\n`);
    }
  } else if (isBiome) {
    const res = runBin("biome", ["check", "--no-errors-on-unmatched", "--colors=off", "--error-on-warnings", filePath]);
    const diag = (res.stdout || res.stderr || "").trim();
    if (res.status && res.status !== 0 && diag) {
      process.stderr.write(`[biome] ${diag.slice(0, 1200)}\n`);
    }
  }

  process.stdout.write("{}\n");
}

main();
