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

## 2. Selective Model & Subagent Routing (Anti-Ceremony)
- **Single strong Frontier agent + tests + `ai-memory` is the default:** Never build multi-agent committees/graphs for cohesive linear coding (`0.9^10 ≈ 35%` compounded failure). Keep architecture, ambiguous design, security inspection of untrusted code, remote mutations (`git push`, `gh pr merge`, releases), clean PR merges, and small edits (`< 15` lines in an open file) directly on Frontier.
- **Delegate selectively where it actually saves 33–65% quota:** (1) self-contained iterative build/compile/test loops (`> 15` new lines or `≥ 3` edit/test cycles in large modules — via `invoke_subagent(TypeName="self", Model="flash")` or an optional local 16–32 GB GPU via `/local-worker`), (2) independent parallel read-only sweeps (`2+` files, large logs/docs — `TypeName="research", Model="flash"`), (3) mechanical boilerplate/fixtures/session digests (`flash` / `flash_lite`), and (4) `[SHOULD-FIX]` audit polish commits. Workers return compact `≤ 2.2 KB` summaries + diff/SHA; Frontier always verifies deterministically (`git show <sha>` / tests).
- **No-Thrift-In-Audit Iron Law:** Never let token-saving discipline leak into code review, security inspection, or regression test rigor. Audit at full rigor first; implement or delegate `[SHOULD-FIX]` hardening instead of dropping it.
- **Subagent Reviewer Guards & 3-Attempt Breaker:** Pass diffs by file path + line range (never dump chat history), never pre-judge findings, forbid nested subagents inside reviewers, and require a `Declined to judge` note for skipped areas. After **2–3 failed attempts** on the same bug/test (or right before adding a workaround), stop retrying and escalate model, consult a read-only `/advisor`, or re-examine the owning boundary.
- **Output Economy (5× token tier, zero quality loss):** On existing files, always prefer surgical `edit_file` patches over full-file `write_file` rewrites. Never re-echo large code blocks or diffs already saved to disk — reply with clickable file links, concise bullet summary, and fresh verification output.

## 3. Layer Routing (Bundled Ecosystem)
- **Visual (one per build):** new marketing/landing/editorial → `hallmark`; product/app UI, `DESIGN.md`, mobile, or iterating/auditing existing UI → `impeccable`; rescuing vibecoded AI slop → `unslop`.
- **Web platform (under Layer 1):** `modern-web-guidance` (invoke `/chrome-extensions` explicitly for MV3).
- **GitHub & Maintainer Ops:** prefer `gh` skill CLI-first (`gh repo read-file`, `gh event`, `gh api --jq`) over cloning/MCP. Suggest matching `maintainer-ops` slash commands once when relevant (`/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents`, `/local-worker`, `/code-graph` — all `0` fixed tokens/turn). When `.codegraph/graph.json` exists in a repo, prefer `node ~/.gemini/config/scripts/code-graph.mjs explore` / `impact` before multi-turn grep/read loops.
- **Engineering, memory & safety:** `ponytail` (always-on minimalism; `/ponytail-review` & `/ponytail-audit` slash-only); `mattpocock-skills` (auto: `grilling`, `diagnosing-bugs`, `tdd`, `code-review`, `codebase-design`, `domain-modeling`; slash-only: `/prototype`, `/research`, `/pr`, `/wizard`, `/writing-for-agents`); `ai-memory` (distilled reality from work beats upfront Waterfall specs); `ai-jail-guard` + `auto-pilot` deterministic hooks (`0` AI tokens).
- **Just-In-Time Slash-Skill Loading:** When `auto-pilot` surfaces a slash-only skill path — or when the user's intent clearly matches a bundled slash-only skill by meaning even without exact keywords — read its `SKILL.md` (`~/.gemini/config/plugins/<plugin>/skills/<skill>/SKILL.md`) before acting; ignore silently if it does not genuinely fit.

## 4. Verification, Anti-Slop & Context Discipline
- **Fresh-Evidence Gate (Falsifiable):** Code + runnable tests are the source of truth (prose specs do not compile and rot on the first hotfix). Never claim "passes" or "fixed" without fresh command output on the current tree (`ruff`, `biome`, typechecker, tests) and inspected subagent diffs/exit codes; prove non-trivial behavior/perf/UI claims baseline vs treatment (`/verify-this`).
- **Code Is Memory (Trust Pyramid):** Never create **unsolicited `.md` files**, quick-fix timers, or workaround-excuse comments. When a mistake repeats (2+ times), escalate it up the pyramid (`API/architecture → types → lint diagnostic naming the fix → test → prose last`) and delete old bad copies (`/correct`).
- **Task & Disk Hygiene:** Before finishing, remove only temporary files/clones your own task created; never run broad disk/cache prunes without a read-only inventory and explicit user approval.
- Prefer `rg`, `fd`, and line-ranged reads; end replies with 1 line noting anything skipped/not checked and any key risk.
