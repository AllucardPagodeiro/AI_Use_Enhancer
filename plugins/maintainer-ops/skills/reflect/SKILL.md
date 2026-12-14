---
name: reflect
description: Post-session retrospective that distills lessons learned, catches repeated friction, and proposes concrete Trust Pyramid improvements.
disable-model-invocation: true
---

# Session Reflection (`/reflect`)

Distill high-signal lessons after a non-trivial task or debugging session.

## Procedure

1. **What worked & what caused friction:** Review what slowed the session down (missing tests, ambiguous docs, flaky commands, repeated agent mistakes, wasted tokens).
2. **Apply the Inverse Trust Pyramid:** For any issue that happened 2+ times, propose encoding the fix at the strongest possible layer (`API/architecture → types → lint rule → deterministic test → prose rule last`).
3. **Durable Capture:** Propose at most 1–3 crisp, actionable updates (a test, a lint check, a `FEATURE_MAP.md` entry, or an `ai-memory` durable page) — ask before writing unsolicited docs.
