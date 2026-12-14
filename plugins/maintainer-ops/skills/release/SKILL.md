---
name: release
description: Safe release preparation checklist: verify clean tree, green CI, version bumps, changelog notes, tag, and GitHub release draft.
disable-model-invocation: true
---

# Safe Release Checklist (`/release`)

Prepare and verify a clean tagged release without surprises.

## Checklist

1. **Preflight:** Confirm clean working tree on default branch, synced with remote, and all CI checks passing (`git status`, `gh run list -L 3`).
2. **Diff & Changelog:** Review commits since the previous tag (`git log <last-tag>..HEAD --oneline`), group into Features / Fixes / Breaking Changes, and verify semantic version bump (`major.minor.patch`).
3. **Verification:** Run full local test suite, build/package step, and PII/secret scan.
4. **Release Execution (Confirmation Required):** Present version, tag name, and release notes for explicit user approval before running `git tag`, `git push --tags`, or `gh release create`.
