---
name: iss-audit
description: Triage and audit GitHub issues via gh CLI to validate repro steps, check duplicates, assess root cause, and recommend next actions.
disable-model-invocation: true
---

# GitHub Issue Audit (`/iss-audit`)

Triage one or more GitHub issues cleanly with `gh` CLI before committing implementation effort.

## Procedure

1. Read the issue and comments (`gh issue view <num> --json title,body,labels,comments,state`) and search for duplicates (`gh issue list --search "<keywords>"`).
2. Trace the referenced files/symbols in the codebase using `rg` and line-ranged reads to confirm whether the bug still reproduces on `main` or if the feature conflicts with existing design.
3. Classify the issue (`Confirmed Bug`, `Needs Repro`, `Duplicate`, `Feature Request`, `Out of Scope`) and estimate blast radius.
4. Return a crisp maintainer brief: root-cause hypothesis (with `file:line`), suggested labels, smallest fix plan, and a draft response (never post publicly without confirmation).
