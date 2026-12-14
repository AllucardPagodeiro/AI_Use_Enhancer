---
name: pr-post-audit
description: Post-merge verification audit checking main branch health, CI status, release impact, and follow-up cleanup after a PR lands.
disable-model-invocation: true
---

# Post-Merge PR Audit (`/pr-post-audit`)

Verify repository health immediately after a PR is merged into the default branch.

## Checklist

1. Fetch the merged commit and CI run status (`gh pr view <num> --json mergeCommit,mergedAt,state` and `gh run list -L 5`).
2. Inspect for merge skew: stale docs, broken links, missed callers from concurrent merges, or failing post-merge workflows.
3. Verify cleanup: merged feature branch deleted (or safe to delete), linked issues updated/closed, and no leftover temporary files or debug logs.
4. Report exact pass/fail status and any follow-up fix PR needed.
