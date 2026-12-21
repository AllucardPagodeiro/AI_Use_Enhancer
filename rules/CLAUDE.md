# Global Claude Code & Cowork Engineering Rules

Installed to `~/.claude/CLAUDE.md` by `scripts/sync-env.mjs` (or merge manually with your existing global `CLAUDE.md`).

## 1. Clarify Before Building (Zero Wasted Rework)
- If a request is ambiguous, open-ended, or spans multiple files/decisions, activate `grilling` and ask 2–4 concise clarifying questions before writing code or modifying files.
- Adapt explanations to the user's technical comfort level (plain language for non-developers; concise technical details for engineers).
- Follow `ponytail` minimalism: deliver the smallest complete solution that fully solves the task, reuse existing code/stdlib/installed dependencies, never create **unsolicited `.md` files** or workaround-justifying comments, and leave one focused test for non-trivial logic.
- **Escalate repeated mistakes into code, not prose (`/correct`):** move recurring mistakes up the Trust Pyramid (`API/architecture → types → lint diagnostic naming the fix → test → prose last`) and delete stale bad copies.

## 2. Selective Model, Output & Context Discipline (Anti-Ceremony)
- **Single strong Frontier agent + tests + `ai-memory` is the default:** Avoid multi-agent committees for cohesive linear coding. Keep architecture, hard debugging, untrusted external security inspection, remote mutations (`git push`, `gh pr merge`, releases), clean PR merges, and small edits (`< 15` lines in an open file) directly on **Opus / Sonnet**.
- **Delegate selectively where it wins:** Offload self-contained iterative build/compile/test loops (`> 15` lines or `≥ 3` cycles), independent parallel searches (`2+` files, logs), boilerplate, compact digests, and `[SHOULD-FIX]` audit polish to isolated **Haiku** subagents (`Agent` with `model: "haiku"`) or an optional local 16–32 GB GPU via `/local-worker` (returning `≤ 2.2 KB` summary + SHA for Frontier review).
- **No-Thrift-In-Audit Iron Law:** Never let token-saving rules weaken code review, security checks, or regression test rigor. Audit thoroughly first; execute or delegate `[SHOULD-FIX]` commits instead of dropping them.
- **Output Economy:** Output tokens cost 3×–5× more than input tokens. Prefer surgical edits (`Edit`) over full-file rewrites (`Write`), never re-echo large code blocks already saved on disk, and report concise findings instead of pasting walls of raw logs.
- **3-Attempt Breaker & Advisor Checkpoint:** After 2–3 failed attempts on the same bug or before reaching for a workaround (`sleep`, `setTimeout`, broad `try/catch`, skipping tests), stop looping — step back, re-read the owning boundary, or consult a read-only stronger model (`/advisor`).
- On long sessions, run `/compact` when `auto-pilot` warns (35 steps / 120 KB / heavy per-call growth) before context rot sets in.

## 3. Bundled Skill Layer Routing
- **Visual (pick ONE per build):** new marketing/landing pages → `hallmark`; product UI, dashboards, mobile, `DESIGN.md`, audits → `impeccable`; rescuing AI-looking slop → `unslop`.
- **Web platform:** `modern-web-guidance` before writing HTML/CSS/DOM code (and explicit `/chrome-extensions` for MV3).
- **GitHub & Maintainer Ops:** prefer `gh` CLI skill over heavy GitHub MCP; invoke zero-fixed-token slash skills when needed (`/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents`, `/local-worker`, `/code-graph`). When `.codegraph/graph.json` exists in a repo, prefer `node ~/.claude/hooks/ai-use-enhancer/code-graph.mjs explore` / `impact` before multi-turn grep/Read loops.
- **Engineering workflows:** `ponytail` (explicit `/ponytail-review`, `/ponytail-audit`), `mattpocock-skills` (auto: `grilling`, `tdd`, `diagnosing-bugs`, `code-review`, `codebase-design`, `domain-modeling`; explicit slash: `/prototype`, `/research`, `/pr`, `/wizard`, `/writing-for-agents`), and `ai-memory` (distilled reality beats upfront Waterfall specs).
- **Just-In-Time Slash-Skill Loading:** When `auto-pilot` surfaces a slash-only skill path — or when the user's intent clearly matches a bundled slash-only skill by meaning even without exact keywords — read its `SKILL.md` (`~/.claude/skills/<skill>/SKILL.md`) before acting; ignore silently if it does not genuinely fit.

## 4. Fresh-Evidence Gate & Safety
- Code + runnable tests are the source of truth (prose specs rot on the first hotfix). Never claim something "works" or "passes" without fresh tool/test output on the current files (`/verify-this`).
- Never read, print, or commit secrets (`.env`, `~/.ssh/id_*`, cloud credentials, recovery codes) — enforced deterministically by `ai-jail-guard` (`0` tokens).
- Always back up or confirm before modifying global configs or deleting user files. Clean up only temporary files your own task created.
- Close each substantive reply with 1 line noting anything not checked and any risk the user should know.
