---
name: pr-audit
description: Deep pull request audit via gh CLI checking diff correctness, spec alignment, security, tests, and hidden regressions.
disable-model-invocation: true
---

# Pull Request Audit (`/pr-audit`)

Audit a GitHub Pull Request cleanly using `gh` CLI without bloating context.

## Procedure

1. Fetch PR metadata, changed file list, and diff via `gh pr view <num> --json title,body,files,headRefName,baseRefName,checks` and `gh pr diff <num>`.
2. Read the **connected code** around every modified symbol (callers, interfaces, tests, config) — never judge from isolated diff hunks alone.
3. Evaluate across 5 axes:
   - **Correctness & Edge Cases:** logic bugs, error paths, race conditions, null/empty states.
   - **Spec & Scope:** does it solve the actual issue without unasked bloat or breaking callers?
   - **Security & Data Safety:** trust boundaries, migrations, secret handling, destructive operations.
   - **Verification:** are risky branches covered by deterministic tests? Did CI pass?
   - **Minimalism:** can any abstraction or wrapper be simplified or deleted?
4. Output verdict (`APPROVE`, `COMMENT`, or `REQUEST CHANGES`), concise ranked findings with `file:line`, and a `Declined to judge` line for skipped areas. Never post a review to GitHub unless explicitly asked.
