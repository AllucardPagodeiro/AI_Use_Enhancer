---
name: clonedeps
description: Shallow-clone upstream dependency repositories into a temporary directory for primary-source inspection, then clean up cleanly.
disable-model-invocation: true
---

# Clone Dependencies for Inspection (`/clonedeps`)

Inspect upstream library source code directly instead of guessing from stale memory.

## Procedure

1. Prefer `gh repo read-file` / `gh api` first for 1–3 targeted files (zero disk footprint).
2. When deep cross-file search is needed, shallow-clone into an isolated temp folder (`git clone --depth 1 <repo-url> <tmp-dir>`).
3. Search with `rg` and read only the exact symbol/implementation ranges needed to answer the question with primary-source citations.
4. Delete the temporary clone immediately once the findings are captured so no orphan repos remain on disk.
