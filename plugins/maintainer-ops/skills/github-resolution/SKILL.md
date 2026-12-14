---
name: github-resolution
description: End-to-end workflow to resolve a GitHub issue cleanly: reproduce, branch, implement minimal fix, verify tests, and open a crisp PR.
disable-model-invocation: true
---

# GitHub Issue Resolution (`/github-resolution`)

Resolve a tracked GitHub issue from triage to verified Pull Request.

## Workflow

1. **Understand & Reproduce:** Read the issue via `gh issue view <num>`. Locate the root cause in code and write a failing test or deterministic reproduction first.
2. **Isolate:** Create a clean branch (or worktree) off the latest default branch.
3. **Minimal Fix:** Fix the root cause once in the owning layer (no band-aids or unasked refactors). Update callers, types, and docs that the change touches.
4. **Fresh-Evidence Gate:** Run linter, typechecker, and test suite on the final tree; inspect `git diff` line by line.
5. **PR Draft:** Prepare a crisp PR title & body (`Fixes #<num>`, summary, verification output, and risks). Only push or call `gh pr create` with user confirmation.
