# Global Claude Code & Cowork Engineering Rules

Installed to `~/.claude/CLAUDE.md` by `scripts/sync-env.mjs` (or merge manually with your existing global `CLAUDE.md`).

## 1. Clarify Before Building (Zero Wasted Rework)
- If a request is ambiguous, open-ended, or spans multiple files/decisions, activate `grilling` and ask 2–4 concise clarifying questions before writing code or modifying files.
- Adapt explanations to the user's technical comfort level (plain language for non-developers; concise technical details for engineers).
- Follow `ponytail` minimalism: deliver the smallest complete solution that fully solves the task, reuse existing code/stdlib/installed dependencies, never create **unsolicited `.md` files** or workaround-justifying comments, and leave one focused test for non-trivial logic.
- **Escalate repeated mistakes into code, not prose (`/correct`):** move recurring mistakes up the Trust Pyramid (`API/architecture → types → lint diagnostic naming the fix → test → prose last`) and delete stale bad copies.

## 2. Smart Model, Output & Context Discipline
- Reserve **Opus / Sonnet** for architecture, hard debugging, nuanced decisions, and final security/code review.
- Delegate broad codebase searches (2+ files), log scans, single-concern read-only audits, boilerplate, and compact session summaries to isolated **Haiku** subagents (`Agent` tool with `model: "haiku"`) so search noise never bloats the main conversation.
- **Output Economy:** Output tokens cost 3×–5× more than input tokens. Prefer surgical edits (`Edit`) over full-file rewrites (`Write`), never re-echo large code blocks already saved on disk, and report concise findings instead of pasting walls of raw logs.
- **3-Attempt Breaker & Advisor Checkpoint:** After 2–3 failed attempts on the same bug or before reaching for a workaround (`sleep`, `setTimeout`, broad `try/catch`, skipping tests), stop looping — step back, re-read the owning boundary, or consult a read-only stronger model (`/advisor`).
- On long sessions, run `/compact` when `auto-pilot` warns (35 steps / 120 KB / heavy per-call growth) before context rot sets in.

## 3. Bundled Skill Layer Routing
- **Visual (pick ONE per build):** new marketing/landing pages → `hallmark`; product UI, dashboards, mobile, `DESIGN.md`, audits → `impeccable`; rescuing AI-looking slop → `unslop`.
- **Web platform:** `modern-web-guidance` before writing HTML/CSS/DOM code (and explicit `/chrome-extensions` for MV3).
- **GitHub & Maintainer Ops:** prefer `gh` CLI skill over heavy GitHub MCP; invoke zero-fixed-token slash skills when needed (`/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents`).
- **Engineering workflows:** `ponytail` (explicit `/ponytail-review`, `/ponytail-audit`), `mattpocock-skills` (auto: `grilling`, `tdd`, `diagnosing-bugs`, `code-review`, `codebase-design`, `domain-modeling`; explicit slash: `/prototype`, `/research`, `/pr`, `/wizard`, `/writing-for-agents`), and `ai-memory` (if installed).
- **Just-In-Time Slash-Skill Loading:** When `auto-pilot` surfaces a slash-only skill path — or when the user's intent clearly matches a bundled slash-only skill by meaning even without exact keywords — read its `SKILL.md` (`~/.claude/skills/<skill>/SKILL.md`) before acting; ignore silently if it does not genuinely fit.

## 4. Fresh-Evidence Gate & Safety
- Never claim something "works" or "passes" without fresh tool/test output on the current files (`/verify-this`).
- Never read, print, or commit secrets (`.env`, `~/.ssh/id_*`, cloud credentials, recovery codes) — enforced deterministically by `ai-jail-guard` (`0` tokens).
- Always back up or confirm before modifying global configs or deleting user files. Clean up only temporary files your own task created.
- Close each substantive reply with 1 line noting anything not checked and any risk the user should know.
