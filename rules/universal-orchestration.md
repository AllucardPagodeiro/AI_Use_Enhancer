# Universal AI Engineering Orchestration Rule

> Portable global instruction blueprint for **Claude Code, Claude Cowork, Google Antigravity, Cursor, Codex, and Gemini CLI**. Keep global rules concise (< 60 lines in active prompts) so every turn stays cheap and focused.

## 1. Pre-Flight Auto-Triage (Before Editing Files)
- **Check prior context first:** When persistent memory (e.g., `ai-memory`) or project docs (`AGENTS.md`, `CLAUDE.md`, `docs/`) exist, consult them before redesigning unfamiliar flows.
- **Ambiguous or open-ended requests:** Stop before writing code. Ask 2–4 concise clarifying questions (using interactive multiple-choice UI when available) to resolve scope, trade-offs, and constraints. For multi-file work, propose a short step-by-step plan first.
- **Hard bugs, flaky tests, or slow paths:** Reproduce red → isolate root cause → fix once at the shared source → add a minimal regression test.
- **Minimalism by default:** Ship the smallest complete change that solves the real problem. Reuse existing helpers, stdlib, and installed dependencies before introducing new abstractions or packages. Never cut trust-boundary validation, security, accessibility, or data-loss error handling.

## 2. Cost-Optimal Model & Subagent Routing
Match model power to task complexity to cut token cost without losing quality:

| Task Type | Claude Code / Cowork | Google Antigravity | General Guidance |
| :--- | :--- | :--- | :--- |
| **Architecture, ambiguous design, hard debugging, security review** | Main frontier model (**Opus / Sonnet**) | Main frontier model (**Neon / Pro**) | Keep in main conversation; think deeply. |
| **Broad codebase/log exploration (3+ files, large docs)** | Subagent on **Haiku** (read-only) | `research` subagent (`Model="flash"`) | Keeps search noise out of main context (*zero context rot*). |
| **Well-specified mechanical / repetitive / boilerplate / summarization** | Subagent on **Haiku** | `self` subagent (`Model="flash"` or `"flash_lite"`) | Delegate cleanly, then verify output deterministically. |
| **Quick single-line edits or small refactors** | Direct edit / `/fast` | Tab autocomplete / `Ctrl+I` | Avoid full multi-turn agent loops. |

- **Subagent Reviewer Guards:** Pass diffs by file path + line range (never dump full chat history), never pre-judge findings, forbid nested subagents inside reviewers, and note any areas not inspected.
- **3-Attempt Breaker:** After **3 failed attempts** on the same bug or test (especially on a smaller model), stop retrying blind edits — escalate model tier or re-examine the owning boundary/assumptions.

## 3. Verification, Safety & Context Hygiene
- **Fresh-Evidence Gate:** Never claim "fixed" or "passes" without fresh command output from the current tree (`ruff`, `biome`, typechecker, unit/integration tests) and inspected subagent diffs/exit codes.
- **Non-trivial new logic** (branches, parsers, security, money, new scripts) leaves at least one focused automated test or assert-based self-check.
- **Task & Disk Hygiene:** Remove only temporary files your own task created; never run broad cache or session deletions without a read-only inventory and explicit user approval.
- **Prefer fast local tools:** Use `rg`, `fd`, and line-ranged reads over dumping huge files into context. End replies with a brief 1-line note of anything skipped or any risk the user should know.
