#!/usr/bin/env node
// Cross-platform, dual-harness (Claude Code + Google Antigravity) PreToolUse accident-prevention guard.
// Zero dependencies, <50 ms, 0 AI tokens.
// Enforces secret-file protection, Git metadata protection, workspace blast-radius checks,
// and explicit confirmation on destructive Git/shell operations.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const HOME = os.homedir();
const IS_WIN = process.platform === "win32";
const LOCAL_APPDATA = process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local");
const ROAMING_APPDATA = process.env.APPDATA || path.join(HOME, "AppData", "Roaming");
const XDG_DATA = process.env.XDG_DATA_HOME || path.join(HOME, ".local", "share");
const TEMP_DIR = os.tmpdir();

const CONFIG_CANDIDATES = [
  process.env.AI_JAIL_GUARD_CONFIG || "",
  path.join(HOME, ".config", "ai-jail-guard.json"),
  path.join(HOME, ".claude", "ai-jail-guard.json"),
  path.join(HOME, ".gemini", "config", "ai-jail-guard.json"),
].filter(Boolean);

function norm(p) {
  if (!p || typeof p !== "string") return "";
  let cleaned = p.trim().replace(/^\\\\\?\\/, "");
  if (cleaned === "~" || cleaned.startsWith("~/") || cleaned.startsWith("~\\")) {
    cleaned = path.join(HOME, cleaned.slice(1));
  }
  const resolved = path.resolve(cleaned).replace(/[\\/]+$/, "");
  return IS_WIN ? resolved.toLowerCase() : resolved;
}

function isInside(target, root) {
  if (!target || !root) return false;
  return target === root || target.startsWith(root + path.sep);
}

function loadUserConfig() {
  for (const cfgPath of CONFIG_CANDIDATES) {
    try {
      if (fs.existsSync(cfgPath)) {
        return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      }
    } catch {
      // Ignore malformed optional config; keep baseline guard active.
    }
  }
  return {};
}

function emitDecision(isClaudeCode, decision, reason = "") {
  if (isClaudeCode) {
    if (decision === "allow") {
      process.stdout.write("{}\n");
      return;
    }
    const mapped = decision === "force_ask" ? "ask" : decision;
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: mapped,
          permissionDecisionReason: reason,
        },
      }) + "\n"
    );
    return;
  }
  const out = reason ? { decision, reason } : { decision };
  process.stdout.write(JSON.stringify(out) + "\n");
}

function extractTargetPath(args, cwd) {
  if (!args || typeof args !== "object") return "";
  const raw =
    args.file_path ||
    args.Path ||
    args.TargetFile ||
    args.AbsolutePath ||
    args.path ||
    args.notebook_path ||
    "";
  if (!raw || typeof raw !== "string") return "";
  if (path.isAbsolute(raw) || raw.startsWith("~/") || raw.startsWith("~\\")) {
    return norm(raw);
  }
  return cwd ? norm(path.join(cwd, raw)) : norm(raw);
}

function checkSecretPath(targetNorm, extraBlocked) {
  const baseName = path.basename(targetNorm).toLowerCase();
  if (baseName === "github-recovery-codes.txt") {
    return "Blocked access to GitHub recovery codes file.";
  }

  const secretRoots = [
    norm(path.join(HOME, ".aws", "credentials")),
    norm(path.join(HOME, ".kube", "config")),
    norm(path.join(HOME, ".gnupg")),
    norm(path.join(HOME, ".config", "gcloud", "credentials.db")),
    norm(path.join(HOME, ".config", "gcloud", "access_tokens.db")),
    norm(path.join(LOCAL_APPDATA, "ai-memory", "auth-tokens")),
    norm(path.join(XDG_DATA, "ai-memory", "auth-tokens")),
    norm(path.join(ROAMING_APPDATA, "Antigravity", "credential-user-scope")),
    ...extraBlocked.map(norm),
  ].filter(Boolean);

  for (const r of secretRoots) {
    if (isInside(targetNorm, r)) {
      return `Blocked access to protected secret/credential path (${path.basename(r)}).`;
    }
  }

  const sshDir = norm(path.join(HOME, ".ssh"));
  if (isInside(targetNorm, sshDir)) {
    const isPublic = baseName.endsWith(".pub") || baseName === "known_hosts" || baseName === "config";
    if (!isPublic) {
      return "Blocked access to private SSH key material under ~/.ssh.";
    }
  }

  return null;
}

function checkCommand(cmd) {
  if (!cmd || typeof cmd !== "string") return null;

  // 1. Hard deny: direct credential reads or catastrophic OS/root wipes.
  const denyPatterns = [
    { re: /github-recovery-codes\.txt/i, reason: "Blocked shell access to github-recovery-codes.txt." },
    { re: /ai-memory[\\/]auth-tokens[\\/]/i, reason: "Blocked shell access to ai-memory bearer token." },
    { re: /[\\/]\.aws[\\/]credentials\b/i, reason: "Blocked shell access to AWS credentials." },
    { re: /[\\/]\.ssh[\\/]id_(rsa|ed25519|ecdsa|dsa)(?!\.pub)\b/i, reason: "Blocked shell access to private SSH key." },
    { re: /\b(diskpart|bcdedit|format-volume|mkfs(\.[a-z0-9]+)?)\b/i, reason: "Blocked destructive disk/filesystem command." },
    { re: /\bdd\b[^\n;]*\bof=\/dev\//i, reason: "Blocked raw disk overwrite via dd." },
    { re: /\breg(\.exe)?\s+delete\s+hklm\b/i, reason: "Blocked HKLM registry deletion." },
    {
      re: /\b(remove-item|ri|del|rm|rd|rmdir)\b[^\n;]*(-recurse|-r\b|-rf\b|-fr\b|\/s\b)[^\n;]*(['"]?([a-z]:[\\/]|\/|\$home|~|%userprofile%|\/etc|\/usr|c:[\\/]windows|c:[\\/]program files)['"]?(\s|$|;))/i,
      reason: "Blocked recursive deletion targeting drive root, HOME root, or OS directory.",
    },
  ];
  for (const rule of denyPatterns) {
    if (rule.re.test(cmd)) {
      return { decision: "deny", reason: `[ai-jail-guard] ${rule.reason}` };
    }
  }

  // 2. Ask confirmation: destructive Git operations or piping remote scripts directly into a shell.
  const askPatterns = [
    { re: /\bgit\s+push\b[^\n;]*(--force\b|--force-with-lease\b|\s-f\b)/i, reason: "Destructive git force-push requires explicit confirmation." },
    { re: /\bgit\s+reset\s+--hard\b/i, reason: "git reset --hard discards uncommitted work and requires confirmation." },
    { re: /\bgit\s+clean\b[^\n;]*-[a-z]*f/i, reason: "git clean -f permanently deletes untracked files and requires confirmation." },
    { re: /\bgit\s+branch\s+-D\b/, reason: "git branch -D force-deletes a branch and requires confirmation." },
    {
      re: /\b(irm|iwr|invoke-restmethod|invoke-webrequest|curl|wget)\b[^\n|]*\|\s*(iex|invoke-expression|sh|bash|zsh|pwsh|powershell)\b/i,
      reason: "Piping remote content directly into a shell requires explicit confirmation.",
    },
  ];
  for (const rule of askPatterns) {
    if (rule.re.test(cmd)) {
      return { decision: "force_ask", reason: `[ai-jail-guard] ${rule.reason}` };
    }
  }

  return null;
}

function main() {
  let raw = "";
  try { raw = fs.readFileSync(0, "utf8"); } catch { process.stdout.write("{}\n"); return; }

  let payload;
  try { payload = JSON.parse(raw || "{}"); } catch { process.stdout.write("{}\n"); return; }

  const isClaudeCode = Boolean(payload?.tool_name || payload?.hook_event_name);
  const cfg = loadUserConfig();
  if (cfg.disabled === true) {
    emitDecision(isClaudeCode, "allow");
    return;
  }

  const toolName = String(isClaudeCode ? payload.tool_name : payload?.toolCall?.name || "").toLowerCase();
  const args = (isClaudeCode ? payload.tool_input : payload?.toolCall?.args) || {};
  const cwd = payload?.cwd || "";
  const extraBlocked = Array.isArray(cfg.extraBlockedPaths) ? cfg.extraBlockedPaths : [];
  const extraAllowedWrites = Array.isArray(cfg.extraAllowedWriteRoots) ? cfg.extraAllowedWriteRoots : [];

  if (toolName === "bash" || toolName === "run_command" || toolName === "run_shell_command") {
    const cmd = args.command || args.CommandLine || "";
    const cmdResult = checkCommand(cmd);
    if (cmdResult) emitDecision(isClaudeCode, cmdResult.decision, cmdResult.reason);
    else emitDecision(isClaudeCode, "allow");
    return;
  }

  const targetNorm = extractTargetPath(args, cwd);
  if (!targetNorm) {
    emitDecision(isClaudeCode, "allow");
    return;
  }

  // Secret protection applies to both reads and writes.
  const secretReason = checkSecretPath(targetNorm, extraBlocked);
  if (secretReason) {
    emitDecision(isClaudeCode, "deny", `[ai-jail-guard] ${secretReason}`);
    return;
  }

  const isWriteTool = /(write|edit|multiedit|notebookedit|replace|create|delete|remove|patch|modify|code_action)/i.test(toolName);
  if (isWriteTool) {
    const gitMetaRe = /[\\/]\.git[\\/](hooks([\\/]|$)|config$|config\.worktree$)|[\\/]\.gitmodules$/i;
    if (gitMetaRe.test(targetNorm)) {
      emitDecision(
        isClaudeCode,
        "force_ask",
        `[ai-jail-guard] Modifying Git metadata (${targetNorm}) requires explicit confirmation.`
      );
      return;
    }

    const rawAllowedRoots = [
      ...(Array.isArray(payload.workspacePaths) ? payload.workspacePaths : []),
      ...(isClaudeCode && cwd ? [cwd] : []),
      payload.artifactDirectoryPath || "",
      TEMP_DIR,
      path.join(HOME, ".gemini", "antigravity", "scratch"),
      ...extraAllowedWrites,
    ];
    const allowedRoots = rawAllowedRoots.map(norm).filter(Boolean);

    if (allowedRoots.length > 0 && !allowedRoots.some((root) => isInside(targetNorm, root))) {
      emitDecision(
        isClaudeCode,
        "force_ask",
        `[ai-jail-guard] Out-of-workspace write (${targetNorm}) outside active project roots requires explicit confirmation.`
      );
      return;
    }
  }

  emitDecision(isClaudeCode, "allow");
}

main();
