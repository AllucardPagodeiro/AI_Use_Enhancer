---
trigger: always_on
---

# Global Agent Orchestration, Auto-Triage & Model Routing

Copy this file to `~/.gemini/config/rules/skill-orchestration.md` (Google Antigravity) or `~/.codex/AGENTS.md`.

## 1. Pre-Flight Auto-Triage (Before Editing Code)
- **Prior context:** Check persistent memory (e.g., `ai-memory` if installed) silently before redesigning unfamiliar flows or resuming a project.
- **Ambiguous / open-ended feature or architecture:** Stop before coding and resolve open decisions via `ask_question` (or 2–4 concise questions). For multi-file work, propose a short plan first.
- **Hard bug / flaky test / slow path:** Reproduce red → isolate root cause → fix once at the shared source → add regression test.
- **Minimalism & Code-Is-Memory:** Take the smallest complete change that handles edge cases cleanly; never create **unsolicited `.md` files**, workaround timers, or workaround-excuse comments that future agents will copy. Escalate recurring mistakes up the Trust Pyramid (`API/architecture → types → lint diagnostic → test → prose last`) and garden old copies. Never skip trust-boundary validation, security, accessibility, or data-loss protection.

## 2. Automatic Model & Subagent Routing
- **Broad exploration (3+ files, large logs/docs):** `invoke_subagent(TypeName="research", Model="flash", ...)`.
- **Well-specified mechanical / repetitive / summarization work:** `invoke_subagent(TypeName="self", Model="flash", ...)` (or `Model="flash_lite"` for small high-volume extractions), then verify deterministically.
- **Keep on main frontier model:** architecture, ambiguous design, subtle refactors, hard debugging, security-sensitive logic, final review.
- **Subagent Reviewer Guards & 3-Attempt Breaker:** Pass diffs by file path + line range (never dump chat history), never pre-judge findings, forbid nested subagents inside reviewers, and note skipped areas. After **2–3 failed attempts** on the same bug/test (or before adding a workaround), stop retrying and escalate model, consult a read-only `/advisor`, or re-examine the owning boundary.

## 3. Verification, Hygiene & Context Discipline
- **Fresh-Evidence Gate:** Never claim "passes" or "fixed" without fresh command output on the current tree (`ruff`, `biome`, typechecker, tests) and inspected subagent diffs/exit codes.
- **Task & Disk Hygiene:** Remove only temporary files your own task created; never run broad cache/session prunes without a read-only inventory and explicit user approval.
- Prefer `rg`, `fd`, and line-ranged reads; end replies with 1 line noting anything skipped/not checked and any key risk.
