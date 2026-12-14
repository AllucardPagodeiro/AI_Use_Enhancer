---
name: advisor
description: Consult a stronger or independent read-only model at high-leverage checkpoints (major decisions, stuck after 2 genuine attempts / before workarounds, pre-completion review) without handing over editing control. Cross-harness adaptation of cursor/plugins (advisor, MIT).
disable-model-invocation: true
---

# `/advisor` — Selective Strong-Model Second Opinion

Run routine coding on a fast worker model (e.g., **Sonnet/Haiku** or **Hydrogen/Flash**) and consult a stronger/independent **read-only** advisor subagent (**Opus** on Claude Code; `Model="pro"` on Antigravity) only at high-leverage checkpoints.

The advisor **never edits files** — you remain accountable for execution and the final call.

## The 4 Selective Checkpoints (And Nowhere Else)

1. **Before a major decision:** architecture choices, hard-to-reverse migrations, public API/schema changes, auth/security-sensitive logic, or material scope ambiguity. Consult **once** with a concrete plan and options ready — never per file.
2. **When stuck:** same error or failing test after **2 genuine fix attempts**, unexplained behavior, or **right before reaching for a workaround** (`sleep`, retry loop, `setTimeout(..., 0)`, broad `try/catch`, skipping a test, disabling a lint check).
3. **Before declaring done:** any task changing logic or touching > 2 files (skip for trivial typos/1-line config edits and state so in 1 line).
4. **On explicit user request:** `/advisor <question>` or *"get a second opinion"*.

Cap consults at ~4 per task; if you need more, split the task or ask the user.

## Briefing Protocol (Verbatim Evidence, Zero Secrets)

Give the read-only advisor everything it needs to disagree with you:
- **User request verbatim** plus any later constraints/corrections.
- **Chronological summary:** what was investigated, tried, changed, and ruled out.
- **Verbatim tool output:** exact error messages, stack traces, failing test logs, `git diff --stat` + key file path/line ranges (trim noise with `[...]`; never paraphrase evidence).
- **Specific question & options** with your current leaning and rationale.
- **Redact all secrets** (`.env`, API keys, tokens, credentials).

## Acting on the Verdict

Ask the advisor to return **`proceed`**, **`proceed with changes`**, or **`stop`** with concise concrete reasons:
- `proceed`: continue execution.
- `proceed with changes`: apply recommended fixes unless contradicted by verified local evidence or user constraints (state anything skipped and why).
- `stop`: pause, rethink the approach, or escalate the trade-off to the user.
- Report to the user in 1–2 lines: `Advisor (<model>): <verdict>. <Summary>. <Action taken.>` (at most one follow-up; never ping-pong).
