---
name: ai-jail
description: Inspect or adjust ai-jail-guard safety rules (blocked secret paths, allowed write roots, and temporary status).
disable-model-invocation: true
---

# `/ai-jail` — Safety Guardrail Status & Tuning

`ai-jail-guard` runs deterministically on every `PreToolUse` event (0 AI tokens, ~40 ms) across **Claude Code** and **Google Antigravity**.

## What It Enforces

- **Hard Deny (`deny`):** private SSH keys (`~/.ssh/id_*`), AWS credentials (`~/.aws/credentials`), `~/.kube/config`, `~/.gnupg`, `ai-memory/auth-tokens`, `github-recovery-codes.txt`, raw disk wipes (`diskpart`, `mkfs`, `dd of=/dev/...`), and recursive deletions targeting drive roots, `~`, `$HOME`, or OS folders.
- **Explicit Confirmation (`ask` / `force_ask`):** writes outside the active project workspace, edits to `.git/hooks`, `.git/config`, `.gitmodules`, destructive Git commands (`push --force`, `reset --hard`, `clean -f`, `branch -D`), and remote pipe-to-shell (`curl ... | sh`, `irm ... | iex`).

## Optional User Configuration

Create `~/.config/ai-jail-guard.json` (or `~/.claude/ai-jail-guard.json` / `~/.gemini/config/ai-jail-guard.json`):

```json
{
  "extraBlockedPaths": ["~/Documents/PrivateVault"],
  "extraAllowedWriteRoots": ["~/Dev/SharedNotes"],
  "disabled": false
}
```
