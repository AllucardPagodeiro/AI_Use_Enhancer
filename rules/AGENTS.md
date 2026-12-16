---
trigger: always_on
---

# Skill Orchestration, Auto-Triage & Model Routing

Combine across layers; pick **one** Layer 1 visual skill per build. Explicit user skill or `/command` wins.

## 1. Pre-Flight Auto-Triage (Before Editing Code)
- **Prior context:** Check persistent memory (`ai-memory`: `memory_handoff_list`, `memory_query`, `memory_recent` if installed) silently before designing/debugging unfamiliar flows or resuming a project.
- **Ambiguous / open-ended feature or architecture:** Stop before coding, activate `grilling`, and resolve open decisions via `ask_question` (or 2–4 concise questions). For multi-file work, propose a short plan first (mention `/plan` if formal approval helps).
- **Hard bug / flaky test / slow path:** Activate `diagnosing-bugs` (reproduce red → isolate root cause → fix once at shared source → regression test).
- **New modules / shared vocabulary:** Activate `codebase-design` or `domain-modeling` (`GLOSSARY.md`/ADRs).

## 2. Automatic Model & Subagent Routing
- **Broad exploration (2+ files, large logs/docs):** `invoke_subagent(TypeName="research", Model="flash", ...)`.
- **Well-specified mechanical / repetitive / boilerplate work** (scaffolding, bulk edits, repetitive fixtures/tests, session distillation, straightforward migrations): `invoke_subagent(TypeName="self", Model="flash", ...)` — or `Model="flash_lite"` for small high-volume extractions — then verify deterministically.
- **Keep on main frontier/pro model:** architecture, ambiguous design, subtle refactors, hard debugging, security-sensitive logic, final review.
- **Subagent Reviewer Guards & 3-Attempt Breaker:** Pass diffs by file path + line range (never dump chat history), never pre-judge findings, forbid nested subagents inside reviewers, and require a `Declined to judge` note for skipped areas. After **2–3 failed attempts** on the same bug/test (or right before adding a workaround), stop retrying and escalate model, consult a read-only `/advisor`, or re-examine the owning boundary.
- **Output Economy (5× token tier, zero quality loss):** On existing files, always prefer surgical `edit_file` patches over full-file `write_file` rewrites. Never re-echo large code blocks or diffs already saved to disk — reply with clickable file links, concise bullet summary, and fresh verification output.

## 3. Layer Routing (Bundled Ecosystem)
- **Visual (one per build):** new marketing/landing/editorial → `hallmark`; product/app UI, `DESIGN.md`, mobile, or iterating/auditing existing UI → `impeccable`; rescuing vibecoded AI slop → `unslop`.
- **Web platform (under Layer 1):** `modern-web-guidance` (invoke `/chrome-extensions` explicitly for MV3).
- **GitHub & Maintainer Ops:** prefer `gh` skill CLI-first (`gh repo read-file`, `gh event`, `gh api --jq`) over cloning/MCP. Suggest matching `maintainer-ops` slash commands once when relevant (`/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents` — all `0` fixed tokens/turn).
- **Engineering, memory & safety:** `ponytail` (always-on minimalism; `/ponytail-review` & `/ponytail-audit` slash-only); `mattpocock-skills` (auto: `grilling`, `diagnosing-bugs`, `tdd`, `code-review`, `codebase-design`, `domain-modeling`; slash-only: `/prototype`, `/research`, `/pr`, `/wizard`, `/writing-for-agents`); `ai-memory` (when installed); `ai-jail-guard` + `auto-pilot` deterministic hooks (`0` AI tokens).
- **Just-In-Time Slash-Skill Loading:** When `auto-pilot` surfaces a slash-only skill path — or when the user's intent clearly matches a bundled slash-only skill by meaning even without exact keywords — read its `SKILL.md` (`~/.gemini/config/plugins/<plugin>/skills/<skill>/SKILL.md`) before acting; ignore silently if it does not genuinely fit.

## 4. Verification, Anti-Slop & Context Discipline
- **Fresh-Evidence Gate (Falsifiable):** Never claim "passes" or "fixed" without fresh command output on the current tree (`ruff`, `biome`, typechecker, tests) and inspected subagent diffs/exit codes; prove non-trivial behavior/perf/UI claims baseline vs treatment (`/verify-this`).
- **Code Is Memory (Trust Pyramid):** Never create **unsolicited `.md` files**, quick-fix timers, or workaround-excuse comments. When a mistake repeats (2+ times), escalate it up the pyramid (`API/architecture → types → lint diagnostic naming the fix → test → prose last`) and delete old bad copies (`/correct`).
- **Task & Disk Hygiene:** Before finishing, remove only temporary files/clones your own task created; never run broad disk/cache prunes without a read-only inventory and explicit user approval.
- Prefer `rg`, `fd`, and line-ranged reads; end replies with 1 line noting anything skipped/not checked and any key risk.
