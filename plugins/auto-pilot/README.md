# auto-pilot

Zero-dependency lifecycle watchdog for **Claude Code** and **Google Antigravity** (~40 ms per check):

- **`SessionStart`:** detects active code repositories missing `CLAUDE.md`, `AGENTS.md`, or `.ai-memory.toml` and suggests copying `templates/project-harness/`.
- **`PreInvocation` / `UserPromptSubmit`:** monitors transcript size (`180 KB` / `360 KB`) and step count (`60` / `120`) and reminds you to run `/compact` before context rot sets in — re-arming automatically after compaction.

## Install

- **Claude Code:** merge `hooks.claude.json` into `~/.claude/settings.json`.
- **Google Antigravity:** copy this folder to `~/.gemini/config/plugins/auto-pilot/`, rename `hooks.antigravity.json` to `hooks.json`, and replace `<PATH_TO_AI_USE_ENHANCER>`.

## Self-Test

```bash
node plugins/auto-pilot/scripts/test-autopilot.mjs
```
