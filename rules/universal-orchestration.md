# Universal AI Engineering Orchestration Rule

> Portable global instruction blueprint for **Claude Code, Claude Cowork, Google Antigravity, Cursor, Codex, and Gemini CLI**. Keep global rules concise (< 60 lines in active prompts) so every turn stays cheap and focused.

## 1. Pre-Flight Auto-Triage (Before Editing Files)
- **Check prior context first:** When persistent memory (e.g., `ai-memory`) or project docs (`AGENTS.md`, `CLAUDE.md`, `docs/`) exist, consult them before redesigning unfamiliar flows.
- **Ambiguous or open-ended requests:** Stop before writing code. Ask 2–4 concise clarifying questions (using interactive multiple-choice UI when available) to resolve scope, trade-offs, and constraints. For multi-file work, propose a short step-by-step plan first.
- **Hard bugs, flaky tests, or slow paths:** Reproduce red → isolate root cause → fix once at the shared source → add a minimal regression test.
- **Minimalism & Code-Is-Memory:** Ship the smallest complete change that solves the real problem. Reuse existing helpers, stdlib, and installed dependencies. Never leave quick-fix workarounds (`setTimeout(..., 0)`, broad `try/catch`, disabled checks), workaround-justifying comments, or **unsolicited `.md` files** that future agents will imitate. Never cut trust-boundary validation, security, accessibility, or data-loss error handling.
- **Inverse Trust Pyramid:** When a mistake recurs (2+ times), escalate it to the highest deterministic check (`API/architecture boundary → types → lint diagnostic naming the fix → behavioral test → prose rule last`) and delete old bad copies (*gardening*).

## 2. Selective Model & Subagent Routing (Anti-Ceremony)
A single strong Frontier agent with tests and `ai-memory` is the default — avoid multi-agent committees for cohesive work (`0.9^10 ≈ 35%` compounded failure). Delegate **selectively** only where isolation actually wins:

| Task Type | Claude Code / Cowork | Google Antigravity | General Guidance |
| :--- | :--- | :--- | :--- |
| **Architecture, security audit, clean PR merges, small edits (`< 15` lines), remote mutations** | Main frontier model (**Opus / Sonnet**) | Main frontier model (**Neon / Pro**) | Keep inline — delegating small/cohesive tasks wastes latency and tokens. |
| **Broad independent exploration (`2+` files, large logs/docs)** | Subagent on **Haiku** (read-only) | `research` subagent (`Model="flash"`) | Keeps search noise out of main context (*zero context rot*). |
| **Iterative build/test loops (`> 15` lines / `≥ 3` cycles), boilerplate, `[SHOULD-FIX]` polish** | **Haiku** subagent or optional `/local-worker` | `self` (`flash`/`flash_lite`) or `/local-worker` | Return `≤ 2.2 KB` summary + diff/SHA; Frontier always verifies (`git show`). |
| **Quick single-line edits or small refactors** | Direct edit / `/fast` | Tab autocomplete / `Ctrl+I` | Avoid full multi-turn agent loops. |

- **No-Thrift-In-Audit Iron Law:** Never let token-saving discipline leak into code review, security inspection, or regression test rigor. Audit thoroughly first; implement or delegate `[SHOULD-FIX]` polish instead of dropping it.
- **Subagent Reviewer Guards:** Pass diffs by file path + line range (never dump full chat history), never pre-judge findings, forbid nested subagents inside reviewers, and note any areas not inspected.
- **3-Attempt Breaker & Advisor Checkpoint:** After **2–3 failed attempts** on the same bug/test — or right before reaching for a workaround — stop looping and either escalate/consult a stronger read-only model (`/advisor`) or re-examine the owning architectural boundary.

## 3. Verification, Safety & Context Hygiene
- **Fresh-Evidence Gate (Falsifiable):** Code + runnable tests are the source of truth (prose specs do not compile and rot on the first hotfix; `ai-memory` wiki distills reality *from* work). Never claim "fixed" or "passes" without fresh command output on the current tree (`ruff`, `biome`, typechecker, tests) — and for non-trivial behavior/perf/UI claims, compare baseline vs treatment (`VERIFIED | NOT VERIFIED | INCONCLUSIVE`). Fix the inner verification loop *before* scaling parallel subagents.
- **Non-trivial new logic** (branches, parsers, security, money, new scripts) leaves at least one focused automated test or assert-based self-check.
- **Task & Disk Hygiene:** Remove only temporary files your own task created; never run broad cache or session deletions without a read-only inventory and explicit user approval.
- **Prefer fast local tools:** Use `rg`, `fd`, line-ranged reads, and the Local Code Graph (`scripts/code-graph.mjs explore` / `impact` when `.codegraph/graph.json` exists) over multi-turn full-file exploration dumps. End replies with a brief 1-line note of anything skipped or any risk the user should know.
