---
name: post-refactor
description: Post-refactor verification sweep catching dead exports, stale references, orphan files, broken tests, and doc drift.
disable-model-invocation: true
---

# Post-Refactor Sweep (`/post-refactor`)

Verify a refactoring left zero dangling references, dead code, or silent regressions.

## Sweep Checklist

1. **Orphan & Stale Reference Scan:** Search (`rg`) for renamed/deleted symbols, old file paths, unused imports, and stale config or CI entries across the whole repo (including docs and tests).
2. **Dead Code Removal:** Delete unused helper wrappers, compatibility shims no longer referenced, and temporary scratch files created during the refactor.
3. **Behavioral Equivalence:** Run full typecheck, linter, and test suite on the current tree; compare `git diff --stat` to confirm scope stayed tightly bounded.
4. Report exact command results and any remaining follow-up items.
