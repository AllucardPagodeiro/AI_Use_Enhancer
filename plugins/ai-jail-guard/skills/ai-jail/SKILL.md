---
name: ai-jail
description: Reference for the portable ai-jail-guard PreToolUse hook and upstream akitaonrails/ai-jail OS sandbox installation.
disable-model-invocation: true
---

# AI-Jail & Accident Guard

## What Is Active (`ai-jail-guard`)

This plugin runs a deterministic local `PreToolUse` hook (`scripts/guard.mjs`, 0 AI tokens) across **Antigravity** and **Claude Code**:

- **Hard `deny`:** reading/writing secret files (`~/.ssh/id_*`, `~/.aws/credentials`, `~/.kube/config`, `~/.gnupg`, `github-recovery-codes.txt`, `ai-memory/auth-tokens`) and catastrophic recursive deletes targeting system roots.
- **Confirmation required (`ask`):** writing outside active workspace roots, modifying `.git/hooks` or `.git/config`, destructive Git commands (`push --force`, `reset --hard`, `clean -f`, `branch -D`), and piping remote URLs into shells (`curl ... | sh`, `irm ... | iex`).

### Optional Allowlist (`ai-jail-guard.json`)

Place `ai-jail-guard.json` in `~/.gemini/config/` (Antigravity) or `~/.claude/` (Claude Code):

```json
{
  "disabled": false,
  "extraAllowedWriteRoots": ["~/Dev"],
  "extraBlockedPaths": []
}
```
