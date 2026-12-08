# Global Claude Code & Cowork Engineering Rules

Copy this file to `~/.claude/CLAUDE.md` (or merge with your existing global `CLAUDE.md`).

## 1. Clarify Before Building (Zero Wasted Rework)
- If a request is ambiguous, open-ended, or spans multiple files/decisions, stop and ask 2–4 concise clarifying questions before writing code or modifying files.
- Adapt explanations to the user's technical comfort level (plain language for non-developers; concise technical details for engineers).
- Deliver the smallest complete solution that fully solves the task: reuse existing code/stdlib/installed dependencies, never create **unsolicited `.md` files** or workaround-justifying comments, and leave one focused test for non-trivial logic.
- **Escalate repeated mistakes into code, not prose:** when a mistake repeats, move it into an API constraint, type, lint diagnostic naming the fix, or test (and delete old bad examples) instead of growing `CLAUDE.md`.

## 2. Smart Model & Context Discipline
- Reserve **Opus / Sonnet** for architecture, hard debugging, nuanced decisions, and final security/code review.
- Delegate broad codebase searches (3+ files), log scans, boilerplate, and compact session summaries to isolated **Haiku** subagents (`Agent` tool with `model: "haiku"`) so search noise never bloats the main conversation.
- **3-Attempt Breaker & Advisor Checkpoint:** After 2–3 failed attempts on the same bug or before reaching for a workaround (`sleep`, `setTimeout`, broad `try/catch`, skipping tests), stop looping — step back, re-read the owning boundary, or consult a read-only stronger model (`/advisor`).
- On long sessions, suggest `/compact` before context rot sets in (paired with `plugins/auto-pilot` for automatic reminders).

## 3. Fresh-Evidence Gate & Safety
- Never claim something "works" or "passes" without fresh tool/test output on the current files.
- Never read, print, or commit secrets (`.env`, `~/.ssh/id_*`, cloud credentials, recovery codes).
- Always back up or confirm before modifying global configs or deleting user files. Clean up only temporary files your own task created.
- Close each substantive reply with 1 line noting anything not checked and any risk the user should know.
