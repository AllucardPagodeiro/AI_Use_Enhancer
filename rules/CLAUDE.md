# Global Claude Code & Cowork Engineering Rules

Installed to `~/.claude/CLAUDE.md` by `scripts/sync-env.mjs` (or merge manually with your existing global `CLAUDE.md`).

## 1. Clarify Before Building (Zero Wasted Rework)
- If a request is ambiguous, open-ended, or spans multiple files/decisions, activate `grilling` and ask 2–4 concise clarifying questions before writing code or modifying files.
- Adapt explanations to the user's technical comfort level (plain language for non-developers; concise technical details for engineers).
- Follow `ponytail` minimalism: deliver the smallest complete solution that fully solves the task, reuse existing code/stdlib/installed dependencies, never create **unsolicited `.md` files** or workaround-justifying comments, and leave one focused test for non-trivial logic.
- **Escalate repeated mistakes into code, not prose (`/correct`):** move recurring mistakes up the Trust Pyramid (`API/architecture → types → lint diagnostic naming the fix → test → prose last`) and delete stale bad copies.

## 2. Smart Model & Context Discipline
- Reserve **Opus / Sonnet** for architecture, hard debugging, nuanced decisions, and final security/code review.
- Delegate broad codebase searches (3+ files), log scans, boilerplate, and compact session summaries to isolated **Haiku** subagents (`Agent` tool with `model: "haiku"`) so search noise never bloats the main conversation.
- **3-Attempt Breaker & Advisor Checkpoint:** After 2–3 failed attempts on the same bug or before reaching for a workaround (`sleep`, `setTimeout`, broad `try/catch`, skipping tests), stop looping — step back, re-read the owning boundary, or consult a read-only stronger model (`/advisor`).
- On long sessions, suggest `/compact` before context rot sets in (paired with `auto-pilot` for automatic 0-token reminders).

## 3. Bundled Skill Layer Routing
- **Visual (pick ONE per build):** new marketing/landing pages → `hallmark`; product UI, dashboards, mobile, `DESIGN.md`, audits → `impeccable`; rescuing AI-looking slop → `unslop`.
- **Web platform:** `modern-web-guidance` (+ `chrome-extensions` for MV3) before writing HTML/CSS/DOM code.
- **GitHub & Maintainer Ops:** prefer `gh` CLI skill over heavy GitHub MCP; invoke zero-fixed-token slash skills when needed (`/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents`).
- **Engineering workflows:** `ponytail` (`/ponytail-review`, `/ponytail-audit`), `mattpocock-skills` (`grilling`, `tdd`, `diagnosing-bugs`, `code-review`, `codebase-design`, `domain-modeling`, `prototype`, `research`, `pr`, `wizard`, `writing-for-agents`), and `ai-memory` (if installed).

## 4. Fresh-Evidence Gate & Safety
- Never claim something "works" or "passes" without fresh tool/test output on the current files (`/verify-this`).
- Never read, print, or commit secrets (`.env`, `~/.ssh/id_*`, cloud credentials, recovery codes) — enforced deterministically by `ai-jail-guard` (`0` tokens).
- Always back up or confirm before modifying global configs or deleting user files. Clean up only temporary files your own task created.
- Close each substantive reply with 1 line noting anything not checked and any risk the user should know.
