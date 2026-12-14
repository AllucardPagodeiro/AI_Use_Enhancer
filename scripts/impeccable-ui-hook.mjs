#!/usr/bin/env node
// Cross-platform fast UI-only scope filter for impeccable hooks (Windows, macOS, Linux).
// Skips spawning impeccable-engine on non-UI files/repos so Python/Markdown/backend edits stay instant.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const isWin = process.platform === "win32";
const binName = isWin ? "impeccable.cmd" : "impeccable";
const CANDIDATES = [
  path.join(os.homedir(), ".gemini", "config", "plugins", "impeccable", "skills", "impeccable", "scripts", binName),
  path.join(os.homedir(), ".gemini", "config", "skills", "impeccable", "scripts", binName),
  path.join(os.homedir(), ".claude", "skills", "impeccable", "scripts", binName),
];

const UI_EXTS = new Set([".html", ".htm", ".css", ".scss", ".sass", ".less", ".jsx", ".tsx", ".vue", ".svelte", ".astro", ".svg"]);
const UI_NAMES = new Set(["design.md", "product.md"]);

function findImpeccableBin() {
  for (const p of CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function main() {
  let raw = "";
  try { raw = fs.readFileSync(0, "utf8"); } catch { process.stdout.write("{}\n"); return; }

  let payload = {};
  try { payload = JSON.parse(raw || "{}"); } catch { process.stdout.write("{}\n"); return; }

  const bin = findImpeccableBin();
  if (!bin) {
    process.stdout.write("{}\n");
    return;
  }

  const event = String(payload.hookEventName || payload.hook_event_name || "");
  let shouldRun = false;

  if (event === "PostToolUse") {
    const args = payload?.toolCall?.args || payload?.tool_input || {};
    const target = String(args.Path || args.TargetFile || args.AbsolutePath || args.file_path || args.path || "");
    const ext = path.extname(target).toLowerCase();
    const base = path.basename(target).toLowerCase();
    shouldRun = UI_EXTS.has(ext) || UI_NAMES.has(base);
  } else if (event === "Stop") {
    const cwd = String(payload.cwd || "");
    if (cwd && fs.existsSync(cwd)) {
      const indicators = ["package.json", "index.html", "DESIGN.md", "PRODUCT.md", "vite.config.ts", "vite.config.js", "next.config.ts", "next.config.mjs", "next.config.js"];
      shouldRun = indicators.some((f) => fs.existsSync(path.join(cwd, f)));
    }
  }

  if (!shouldRun) {
    process.stdout.write("{}\n");
    return;
  }

  const res = isWin
    ? spawnSync("cmd.exe", ["/c", bin, "hook"], { input: raw, encoding: "utf8", windowsHide: true })
    : spawnSync(bin, ["hook"], { input: raw, encoding: "utf8" });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  process.exit(res.status ?? 0);
}

main();
