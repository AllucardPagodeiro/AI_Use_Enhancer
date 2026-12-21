#!/usr/bin/env node
// AI_Use_Enhancer — Zero-dependency cross-platform environment replicator (Windows, macOS, Linux).
// Installs ALL bundled plugins, skills, global rules, and deterministic hooks into:
//   - Google Antigravity (~/.gemini/config/)
//   - Claude Code / Cowork (~/.claude/)
//
// Usage:
//   node scripts/sync-env.mjs --dry-run                 # Read-only preview (default)
//   node scripts/sync-env.mjs --apply                   # Back up & install full environment
//   node scripts/sync-env.mjs --verify                  # Verify installed plugins, rules & hooks
//   node scripts/sync-env.mjs --apply --target both     # Target antigravity | claude | both | auto
//   node scripts/sync-env.mjs --apply --allow-write-root ~/Dev

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "..");
const PLUGINS_SRC = path.join(REPO_ROOT, "plugins");
const RULES_SRC = path.join(REPO_ROOT, "rules");
const UI_HOOK_SRC = path.join(REPO_ROOT, "scripts", "impeccable-ui-hook.mjs");
const CODE_GRAPH_SRC = path.join(REPO_ROOT, "scripts", "code-graph.mjs");

const CLAUDE_BEGIN = "<!-- AI_USE_ENHANCER:START -->";
const CLAUDE_END = "<!-- AI_USE_ENHANCER:END -->";

export function parseArgs(argv) {
  const opts = {
    mode: "dry-run", // dry-run | apply | verify
    target: "auto", // auto | antigravity | claude | both
    homeDir: os.homedir(),
    only: null,
    skip: new Set(),
    allowWriteRoots: [],
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") opts.mode = "apply";
    else if (a === "--dry-run") opts.mode = "dry-run";
    else if (a === "--verify") opts.mode = "verify";
    else if (a === "--json") opts.json = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--target" && argv[i + 1]) opts.target = String(argv[++i]).toLowerCase();
    else if (a === "--home" && argv[i + 1]) opts.homeDir = path.resolve(argv[++i]);
    else if (a === "--only" && argv[i + 1]) opts.only = new Set(argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
    else if (a === "--skip" && argv[i + 1]) argv[++i].split(",").map((s) => s.trim()).filter(Boolean).forEach((s) => opts.skip.add(s));
    else if (a === "--allow-write-root" && argv[i + 1]) opts.allowWriteRoots.push(argv[++i]);
  }
  return opts;
}

export function listBundledPlugins(only = null, skip = new Set()) {
  if (!fs.existsSync(PLUGINS_SRC)) return [];
  return fs
    .readdirSync(PLUGINS_SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => (!only || only.has(name)) && !skip.has(name))
    .sort();
}

function listPluginSkills(pluginDir) {
  const skillsRoot = path.join(pluginDir, "skills");
  if (!fs.existsSync(skillsRoot)) return [];
  return fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(skillsRoot, d.name, "SKILL.md")))
    .map((d) => d.name)
    .sort();
}

function timestampTag() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function backupIfDifferent(targetPath, newContent, report, dryRun) {
  if (!fs.existsSync(targetPath)) return null;
  const current = fs.readFileSync(targetPath, "utf8");
  if (current === newContent) return null;
  const bakPath = `${targetPath}.bak.${timestampTag()}`;
  if (!dryRun) fs.copyFileSync(targetPath, bakPath);
  report.backups.push(bakPath);
  return bakPath;
}

function copyDirClean(src, dst, dryRun) {
  if (dryRun) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, { recursive: true, force: true });
}

function chmodIfPosix(filePath, dryRun) {
  if (dryRun || process.platform === "win32") return;
  try {
    if (fs.existsSync(filePath)) fs.chmodSync(filePath, 0o755);
  } catch { /* non-fatal */ }
}

export function detectTargets(homeDir, requestedTarget) {
  if (requestedTarget === "antigravity") return ["antigravity"];
  if (requestedTarget === "claude") return ["claude"];
  if (requestedTarget === "both") return ["antigravity", "claude"];

  const hasAgy = fs.existsSync(path.join(homeDir, ".gemini"));
  const hasClaude = fs.existsSync(path.join(homeDir, ".claude"));
  if (hasAgy && hasClaude) return ["antigravity", "claude"];
  if (hasAgy) return ["antigravity"];
  if (hasClaude) return ["claude"];
  // Fresh machine with neither dir created yet: default to both so whichever AI harness launches first works immediately.
  return ["antigravity", "claude"];
}

function buildAntigravityPluginHooks(pluginName, installedPluginDir) {
  if (pluginName === "ai-jail-guard") {
    const script = path.join(installedPluginDir, "scripts", "guard.mjs");
    return {
      "ai-jail-guard": {
        PreToolUse: [
          {
            matcher: "",
            hooks: [{ type: "command", command: `node "${script}"`, timeout: 5 }],
          },
        ],
      },
    };
  }
  if (pluginName === "auto-pilot") {
    const script = path.join(installedPluginDir, "scripts", "autopilot.mjs");
    return {
      "auto-pilot": {
        SessionStart: [{ matcher: "", hooks: [{ type: "command", command: `node "${script}"`, timeout: 5 }] }],
        PreInvocation: [{ matcher: "", hooks: [{ type: "command", command: `node "${script}"`, timeout: 5 }] }],
      },
    };
  }
  return null;
}

function syncAntigravity(opts, plugins, report) {
  const dryRun = opts.mode !== "apply";
  const cfgRoot = path.join(opts.homeDir, ".gemini", "config");
  const pluginsDst = path.join(cfgRoot, "plugins");
  const rulesDst = path.join(cfgRoot, "rules");
  const scriptsDst = path.join(cfgRoot, "scripts");

  if (!dryRun) {
    fs.mkdirSync(pluginsDst, { recursive: true });
    fs.mkdirSync(rulesDst, { recursive: true });
    fs.mkdirSync(scriptsDst, { recursive: true });
  }

  for (const name of plugins) {
    // Avoid duplicate Antigravity registration when impeccable already lives in ~/.gemini/config/skills/impeccable
    if (name === "impeccable" && fs.existsSync(path.join(cfgRoot, "skills", "impeccable", "SKILL.md"))) {
      report.antigravity.plugins.push({ name, skills: ["impeccable"], dest: path.join(cfgRoot, "skills", "impeccable"), skippedDuplicate: true });
      continue;
    }
    const src = path.join(PLUGINS_SRC, name);
    const dst = path.join(pluginsDst, name);
    copyDirClean(src, dst, dryRun);

    // Wire machine-specific absolute hooks.json for hook-based plugins
    const hooksObj = buildAntigravityPluginHooks(name, dst);
    if (hooksObj && !dryRun) {
      fs.writeFileSync(path.join(dst, "hooks.json"), JSON.stringify(hooksObj, null, 2) + "\n", "utf8");
    }

    // Ensure POSIX execute bit for impeccable CLI when bundled
    if (name === "impeccable") {
      chmodIfPosix(path.join(dst, "skills", "impeccable", "scripts", "impeccable"), dryRun);
    }

    report.antigravity.plugins.push({ name, skills: listPluginSkills(src), dest: dst });
  }

  // Install global orchestration rule (with YAML always_on frontmatter)
  const ruleSrc = path.join(RULES_SRC, "AGENTS.md");
  const ruleDst = path.join(rulesDst, "skill-orchestration.md");
  if (fs.existsSync(ruleSrc)) {
    const content = fs.readFileSync(ruleSrc, "utf8");
    backupIfDifferent(ruleDst, content, report, dryRun);
    if (!dryRun) fs.writeFileSync(ruleDst, content, "utf8");
    report.antigravity.rules.push(ruleDst);
  }

  // Install global Local Code Graph CLI (~/.gemini/config/scripts/code-graph.mjs) so it works in EVERY repo
  if (fs.existsSync(CODE_GRAPH_SRC)) {
    const cgDst = path.join(scriptsDst, "code-graph.mjs");
    if (!dryRun) {
      fs.copyFileSync(CODE_GRAPH_SRC, cgDst);
      chmodIfPosix(cgDst, dryRun);
    }
    report.antigravity.config.push(cgDst);
  }

  // Install fast cross-platform impeccable UI-only hook & merge cleanly into ~/.gemini/config/hooks.json
  if (plugins.includes("impeccable") && fs.existsSync(UI_HOOK_SRC)) {
    const hookScriptDst = path.join(scriptsDst, "impeccable-ui-hook.mjs");
    if (!dryRun) {
      fs.copyFileSync(UI_HOOK_SRC, hookScriptDst);
      chmodIfPosix(hookScriptDst, dryRun);
    }

    const hooksJsonPath = path.join(cfgRoot, "hooks.json");
    let existing = {};
    if (fs.existsSync(hooksJsonPath)) {
      try { existing = JSON.parse(fs.readFileSync(hooksJsonPath, "utf8")); } catch { existing = {}; }
    }
    const merged = {
      ...existing,
      impeccable: {
        PostToolUse: [
          {
            matcher: "write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content",
            hooks: [{ type: "command", command: `node "${hookScriptDst}"`, timeout: 5 }],
          },
        ],
        Stop: [
          {
            type: "command",
            command: `node "${hookScriptDst}"`,
            timeout: 30,
          },
        ],
      },
    };
    const nextStr = JSON.stringify(merged, null, 2) + "\n";
    backupIfDifferent(hooksJsonPath, nextStr, report, dryRun);
    if (!dryRun) fs.writeFileSync(hooksJsonPath, nextStr, "utf8");
    report.antigravity.hooks.push(hooksJsonPath);
  }

  // Seed ai-jail-guard.json ONLY if missing (never clobber user's local allowlist)
  const jailCfgPath = path.join(cfgRoot, "ai-jail-guard.json");
  if (!fs.existsSync(jailCfgPath) || opts.allowWriteRoots.length > 0) {
    let cur = { disabled: false, extraAllowedWriteRoots: [], extraBlockedPaths: [] };
    if (fs.existsSync(jailCfgPath)) {
      try { cur = { ...cur, ...JSON.parse(fs.readFileSync(jailCfgPath, "utf8")) }; } catch { /* ignore */ }
    }
    const roots = new Set(cur.extraAllowedWriteRoots || []);
    for (const r of opts.allowWriteRoots) roots.add(r);
    cur.extraAllowedWriteRoots = [...roots];
    const nextStr = JSON.stringify(cur, null, 2) + "\n";
    backupIfDifferent(jailCfgPath, nextStr, report, dryRun);
    if (!dryRun) fs.writeFileSync(jailCfgPath, nextStr, "utf8");
    report.antigravity.config.push(jailCfgPath);
  }
}

function upsertClaudeHook(arr, matcher, command, timeout = 5) {
  const list = Array.isArray(arr) ? arr.slice() : [];
  const exists = list.some((entry) =>
    Array.isArray(entry?.hooks) && entry.hooks.some((h) => String(h?.command || "").includes(path.basename(command.replace(/"/g, ""))))
  );
  if (exists) {
    return list.map((entry) => {
      if (!Array.isArray(entry?.hooks)) return entry;
      return {
        ...entry,
        hooks: entry.hooks.map((h) =>
          String(h?.command || "").includes(path.basename(command.replace(/"/g, "")))
            ? { type: "command", command, timeout }
            : h
        ),
      };
    });
  }
  const item = { hooks: [{ type: "command", command, timeout }] };
  if (matcher !== null) item.matcher = matcher;
  list.push(item);
  return list;
}

function syncClaude(opts, plugins, report) {
  const dryRun = opts.mode !== "apply";
  const claudeRoot = path.join(opts.homeDir, ".claude");
  const skillsDst = path.join(claudeRoot, "skills");
  const hooksDst = path.join(claudeRoot, "hooks", "ai-use-enhancer");

  if (!dryRun) {
    fs.mkdirSync(skillsDst, { recursive: true });
    fs.mkdirSync(hooksDst, { recursive: true });
  }

  // Flatten all skills from all bundled plugins into ~/.claude/skills/<skill-name>/
  for (const pName of plugins) {
    const pDir = path.join(PLUGINS_SRC, pName);
    for (const sName of listPluginSkills(pDir)) {
      const src = path.join(pDir, "skills", sName);
      const dst = path.join(skillsDst, sName);
      copyDirClean(src, dst, dryRun);
      if (sName === "impeccable") {
        chmodIfPosix(path.join(dst, "scripts", "impeccable"), dryRun);
      }
      report.claude.skills.push({ plugin: pName, skill: sName, dest: dst });
    }
  }

  // Copy deterministic hook & utility scripts
  const guardDst = path.join(hooksDst, "guard.mjs");
  const autoDst = path.join(hooksDst, "autopilot.mjs");
  const uiHookDst = path.join(hooksDst, "impeccable-ui-hook.mjs");
  const cgDst = path.join(hooksDst, "code-graph.mjs");
  if (!dryRun) {
    if (plugins.includes("ai-jail-guard")) fs.copyFileSync(path.join(PLUGINS_SRC, "ai-jail-guard", "scripts", "guard.mjs"), guardDst);
    if (plugins.includes("auto-pilot")) fs.copyFileSync(path.join(PLUGINS_SRC, "auto-pilot", "scripts", "autopilot.mjs"), autoDst);
    if (plugins.includes("impeccable") && fs.existsSync(UI_HOOK_SRC)) fs.copyFileSync(UI_HOOK_SRC, uiHookDst);
    if (fs.existsSync(CODE_GRAPH_SRC)) fs.copyFileSync(CODE_GRAPH_SRC, cgDst);
  }

  // Merge hooks cleanly into ~/.claude/settings.json
  const settingsPath = path.join(claudeRoot, "settings.json");
  let settings = {};
  if (fs.existsSync(settingsPath)) {
    try { settings = JSON.parse(fs.readFileSync(settingsPath, "utf8")); } catch { settings = {}; }
  }
  const hooks = { ...(settings.hooks || {}) };
  if (plugins.includes("ai-jail-guard")) {
    hooks.PreToolUse = upsertClaudeHook(hooks.PreToolUse, ".*", `node "${guardDst}"`, 5);
  }
  if (plugins.includes("auto-pilot")) {
    hooks.SessionStart = upsertClaudeHook(hooks.SessionStart, null, `node "${autoDst}"`, 5);
    hooks.UserPromptSubmit = upsertClaudeHook(hooks.UserPromptSubmit, null, `node "${autoDst}"`, 5);
  }
  if (plugins.includes("impeccable")) {
    hooks.PostToolUse = upsertClaudeHook(hooks.PostToolUse, "Edit|Write|MultiEdit", `node "${uiHookDst}"`, 5);
  }
  const nextSettings = JSON.stringify({ ...settings, hooks }, null, 2) + "\n";
  backupIfDifferent(settingsPath, nextSettings, report, dryRun);
  if (!dryRun) fs.writeFileSync(settingsPath, nextSettings, "utf8");
  report.claude.hooks.push(settingsPath);

  // Install / idempotently merge ~/.claude/CLAUDE.md (never clobber user's personal notes outside markers)
  const claudeRuleSrc = path.join(RULES_SRC, "CLAUDE.md");
  const claudeMdDst = path.join(claudeRoot, "CLAUDE.md");
  if (fs.existsSync(claudeRuleSrc)) {
    const managedBlock = `${CLAUDE_BEGIN}\n${fs.readFileSync(claudeRuleSrc, "utf8").trim()}\n${CLAUDE_END}\n`;
    let nextMd = managedBlock;
    if (fs.existsSync(claudeMdDst)) {
      const existingMd = fs.readFileSync(claudeMdDst, "utf8");
      const startIdx = existingMd.indexOf(CLAUDE_BEGIN);
      const endIdx = existingMd.indexOf(CLAUDE_END);
      if (startIdx >= 0 && endIdx > startIdx) {
        nextMd = existingMd.slice(0, startIdx) + managedBlock.trimEnd() + existingMd.slice(endIdx + CLAUDE_END.length);
      } else {
        nextMd = existingMd.trimEnd() + "\n\n" + managedBlock;
      }
    }
    backupIfDifferent(claudeMdDst, nextMd, report, dryRun);
    if (!dryRun) fs.writeFileSync(claudeMdDst, nextMd, "utf8");
    report.claude.rules.push(claudeMdDst);
  }

  // Seed ~/.claude/ai-jail-guard.json if allowWriteRoots provided or absent
  const jailCfgPath = path.join(claudeRoot, "ai-jail-guard.json");
  if (!fs.existsSync(jailCfgPath) || opts.allowWriteRoots.length > 0) {
    let cur = { disabled: false, extraAllowedWriteRoots: [], extraBlockedPaths: [] };
    if (fs.existsSync(jailCfgPath)) {
      try { cur = { ...cur, ...JSON.parse(fs.readFileSync(jailCfgPath, "utf8")) }; } catch { /* ignore */ }
    }
    const roots = new Set(cur.extraAllowedWriteRoots || []);
    for (const r of opts.allowWriteRoots) roots.add(r);
    cur.extraAllowedWriteRoots = [...roots];
    const nextStr = JSON.stringify(cur, null, 2) + "\n";
    backupIfDifferent(jailCfgPath, nextStr, report, dryRun);
    if (!dryRun) fs.writeFileSync(jailCfgPath, nextStr, "utf8");
    report.claude.config.push(jailCfgPath);
  }
}

function checkBin(cmd) {
  const probe = process.platform === "win32" ? "where" : "which";
  const res = spawnSync(probe, [cmd], { encoding: "utf8", windowsHide: true });
  return res.status === 0;
}

function verifyEnvironment(opts, plugins, targets) {
  const checks = [];
  const check = (label, ok, detail) => checks.push({ label, ok, detail });

  if (targets.includes("antigravity")) {
    const cfg = path.join(opts.homeDir, ".gemini", "config");
    for (const name of plugins) {
      const pDir = path.join(cfg, "plugins", name);
      const standaloneSkill = name === "impeccable" ? path.join(cfg, "skills", "impeccable", "SKILL.md") : "";
      const ok = fs.existsSync(pDir) || Boolean(standaloneSkill && fs.existsSync(standaloneSkill));
      check(`antigravity:plugin:${name}`, ok, fs.existsSync(pDir) ? pDir : standaloneSkill || pDir);
    }
    check("antigravity:rule:skill-orchestration.md", fs.existsSync(path.join(cfg, "rules", "skill-orchestration.md")), "global rule");
    check("antigravity:hook:ai-jail-guard", fs.existsSync(path.join(cfg, "plugins", "ai-jail-guard", "hooks.json")), "PreToolUse");
    check("antigravity:hook:auto-pilot", fs.existsSync(path.join(cfg, "plugins", "auto-pilot", "hooks.json")), "SessionStart/PreInvocation");
    check("antigravity:tool:code-graph.mjs", fs.existsSync(path.join(cfg, "scripts", "code-graph.mjs")), "Local Code Graph CLI");
  }

  if (targets.includes("claude")) {
    const claude = path.join(opts.homeDir, ".claude");
    const expectedSkills = plugins.flatMap((p) => listPluginSkills(path.join(PLUGINS_SRC, p)));
    const present = expectedSkills.filter((s) => fs.existsSync(path.join(claude, "skills", s, "SKILL.md")));
    check("claude:skills", present.length === expectedSkills.length, `${present.length}/${expectedSkills.length} skills`);
    check("claude:CLAUDE.md", fs.existsSync(path.join(claude, "CLAUDE.md")), "global rule");
    check("claude:settings.json", fs.existsSync(path.join(claude, "settings.json")), "hooks config");
    check("claude:tool:code-graph.mjs", fs.existsSync(path.join(claude, "hooks", "ai-use-enhancer", "code-graph.mjs")), "Local Code Graph CLI");
  }

  const optionalCli = ["git", "node", "rg", "fd", "jq", "gh", "uv", "ruff", "biome", "ai-memory"];
  const cliStatus = Object.fromEntries(optionalCli.map((c) => [c, checkBin(c)]));
  const passed = checks.every((c) => c.ok);
  return { mode: "verify", targets, passed, checks, cliStatus };
}

export function runSync(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    return {
      help: true,
      text: `AI_Use_Enhancer Environment Replicator (0 AI tokens)\n\nUsage:\n  node scripts/sync-env.mjs --dry-run                 Preview changes (default)\n  node scripts/sync-env.mjs --apply                   Back up & replicate all plugins, skills, rules & hooks\n  node scripts/sync-env.mjs --verify                  Verify active installation\n\nOptions:\n  --target auto|antigravity|claude|both   Target AI harness (default: auto)\n  --allow-write-root <dir>                Add safe write root to ai-jail-guard.json (e.g. ~/Dev)\n  --only <p1,p2> / --skip <p1,p2>         Filter bundled plugins\n  --home <dir>                            Override home directory (for isolated tests)\n  --json                                  Emit JSON summary`,
    };
  }

  const plugins = listBundledPlugins(opts.only, opts.skip);
  const targets = detectTargets(opts.homeDir, opts.target);

  if (opts.mode === "verify") {
    return verifyEnvironment(opts, plugins, targets);
  }

  const report = {
    mode: opts.mode,
    homeDir: opts.homeDir,
    targets,
    pluginsCount: plugins.length,
    backups: [],
    antigravity: { plugins: [], rules: [], hooks: [], config: [] },
    claude: { skills: [], rules: [], hooks: [], config: [] },
    aiMemoryDetected: false,
  };

  if (targets.includes("antigravity")) syncAntigravity(opts, plugins, report);
  if (targets.includes("claude")) syncClaude(opts, plugins, report);

  // Only inspect real PATH for ai-memory when targeting actual user home
  if (path.resolve(opts.homeDir) === path.resolve(os.homedir())) {
    report.aiMemoryDetected = checkBin("ai-memory");
    if (opts.mode === "apply" && report.aiMemoryDetected) {
      spawnSync("ai-memory", ["install-self-routing"], { encoding: "utf8", windowsHide: true });
    }
  }

  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const res = runSync(process.argv.slice(2));
  if (res.help) {
    console.log(res.text);
    process.exit(0);
  }
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.mode === "verify" && !res.passed ? 1 : 0);
  }
  if (res.mode === "verify") {
    console.log(`AI_Use_Enhancer Verification (${res.targets.join(", ")})`);
    for (const c of res.checks) {
      console.log(`  [${c.ok ? "PASS" : "FAIL"}] ${c.label} (${c.detail})`);
    }
    const okTools = Object.entries(res.cliStatus).filter(([, ok]) => ok).map(([k]) => k);
    const missTools = Object.entries(res.cliStatus).filter(([, ok]) => !ok).map(([k]) => k);
    console.log(`\nCLI Toolchain OK (${okTools.length}): ${okTools.join(", ") || "none"}`);
    if (missTools.length) console.log(`Optional CLIs missing: ${missTools.join(", ")}`);
    process.exit(res.passed ? 0 : 1);
  }

  const tag = res.mode === "apply" ? "APPLIED" : "DRY-RUN (no files written; pass --apply to install)";
  console.log(`AI_Use_Enhancer Sync — ${tag}`);
  console.log(`Targets: ${res.targets.join(", ")} | Home: ${res.homeDir}`);
  if (res.targets.includes("antigravity")) {
    const totalSkills = res.antigravity.plugins.reduce((s, p) => s + p.skills.length, 0);
    console.log(`  Antigravity: ${res.antigravity.plugins.length} plugins (${totalSkills} skills), ${res.antigravity.rules.length} global rule, ${res.antigravity.hooks.length} hooks.json`);
  }
  if (res.targets.includes("claude")) {
    console.log(`  Claude Code: ${res.claude.skills.length} skills, ${res.claude.rules.length} CLAUDE.md, ${res.claude.hooks.length} settings.json`);
  }
  if (res.backups.length) {
    console.log(`  ${res.mode === "apply" ? "Backups created" : "Would back up"} (${res.backups.length}):`);
    for (const b of res.backups) console.log(`    - ${b}`);
  }
  if (res.mode === "apply") {
    if (res.aiMemoryDetected) {
      console.log("  ai-memory detected on PATH: self-routing skills refreshed.");
    } else {
      console.log("  Optional ai-memory binary not installed yet -> https://github.com/akitaonrails/ai-memory/releases/latest");
    }
    console.log("\nNext steps:\n  1. Restart your AI IDE / Claude Code session so new plugins & hooks load.\n  2. Run `node scripts/sync-env.mjs --verify` to confirm everything is active.\n  3. Run `.\\hub` (Windows) or `./hub.sh` (macOS/Linux) to open the Control Hub.");
  }
}
