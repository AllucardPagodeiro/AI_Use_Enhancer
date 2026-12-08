# Security Policy

## Scope & Design Principles

`AI_Use_Enhancer` is a local-first library of rules, hooks, templates, and scripts designed to make AI coding environments **safer** and **more token-efficient** without sending user data to third-party servers.

- **Zero telemetry:** none of the scripts or hooks in this repository phone home or transmit user data.
- **Deterministic guardrails over prompts:** critical safety checks (secret-path blocks, catastrophic deletion blocks, destructive Git confirmations) run as local `PreToolUse` code hooks, not merely prompt suggestions.
- **Dry-run by default:** disk cleanup scripts (`scripts/ai-clean-all.ps1`, `scripts/extract-session-digest.mjs`) are read-only unless explicitly invoked with `-Apply` or `--out-dir`.
- **Backup before edit:** `AGENT_INSTALL.md` instructs AI assistants to back up existing user configs and ask for explicit approval before modifying local files or installing external tools.

## What You Should Never Commit to Any Repo

Never place API keys, `.env` files, SSH private keys (`~/.ssh/id_*`), cloud credentials (`~/.aws/credentials`), GitHub recovery codes, or personal auth tokens inside a repository or share them in issues/PRs.

## Reporting a Vulnerability

If you discover a bypass in `plugins/ai-jail-guard`, a command-injection risk in any script, or a secret-handling issue:

1. **Do not open a public issue with exploit details** if it impacts active users.
2. Use GitHub **Security Advisories** (Private Vulnerability Reporting) on this repository, or open a minimal issue requesting a private contact channel.
3. Include the affected file, OS, AI harness (e.g., Claude Code, Antigravity), and reproduction steps.
