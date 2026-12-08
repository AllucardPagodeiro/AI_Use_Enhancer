# ai-jail-guard

Cross-platform (`Windows`, `macOS`, `Linux`), dual-harness (`Claude Code` + `Google Antigravity`) `PreToolUse` safety guardrail. Runs in **~40 ms** with **zero dependencies** and **0 AI tokens**.

## Install

- **Claude Code / Cowork:** Merge `hooks.claude.json` into `~/.claude/settings.json` replacing `<PATH_TO_AI_USE_ENHANCER>` with your local path.
- **Google Antigravity:** Copy this folder to `~/.gemini/config/plugins/ai-jail-guard/`, rename `hooks.antigravity.json` to `hooks.json`, and update `<PATH_TO_AI_USE_ENHANCER>`.

## Self-Test

```bash
node plugins/ai-jail-guard/scripts/test-guard.mjs
```
