---
name: code-graph
disable-model-invocation: true
description: >
  Zero-cloud, zero-MCP Local Code Graph workflow (`scripts/code-graph.mjs`) inspired by SpannerCG.
  Use to answer "how does X work?", trace multi-hop call paths between symbols, compute pre-edit
  blast radius and affected test suites, or run dead-code and circular-dependency audits in one
  deterministic CLI call — cutting multi-turn grep/Read token bloat by up to 50%. Also documents
  when enterprise GCP teams should connect upstream `@google-cloud/spannercg`.
---

# Local Code Graph — Single-Shot Navigation & Blast-Radius Analysis

Replace multi-turn `grep` + full-file `Read` exploration loops with deterministic, single-shot graph queries at **$0 cloud cost** and **0 fixed MCP tokens**.

## 1. Global Script Path (Works in Any Repository)

`sync-env.mjs` installs `code-graph.mjs` globally so every project can use it without copying scripts into the repo:
- **Antigravity:** `~/.gemini/config/scripts/code-graph.mjs`
- **Claude Code:** `~/.claude/hooks/ai-use-enhancer/code-graph.mjs`
- **Inside `AI_Use_Enhancer`:** `scripts/code-graph.mjs`

```bash
# Optional first step: scope languages, fixtures & generated excludes into .codegraph/config.json
node ~/.gemini/config/scripts/code-graph.mjs census .

# Build local graph (.codegraph/graph.json — gitignored, sub-second on typical repos)
node ~/.gemini/config/scripts/code-graph.mjs index .

# Fast incremental sync (SHA-256 delta: re-parses ONLY modified files)
node ~/.gemini/config/scripts/code-graph.mjs sync .
```

## 2. Single-Shot Queries (Use BEFORE Multi-Turn Grep/Read Loops)

Every query also logs exact avoided tokens (`rawReferencedFilesTokens - returnedTokens`) to `~/.ai-use-enhancer/code-graph-usage.jsonl` so the Central Control Hub measures real savings in `#performance` and `#costs`.

- **Understand a feature, bug, or architecture (`explore`):**
  ```bash
  node ~/.gemini/config/scripts/code-graph.mjs explore "how does pricing fallback work" --budget 2400
  ```
  Returns ranked hand-written entry points (generated/mock files ranked last), blast-radius dependents, affected tests, and **verbatim line-numbered source slices (`<n>\t<line>`)** capped to `--budget` tokens.
- **Trace a call path between two endpoints:**
  ```bash
  node ~/.gemini/config/scripts/code-graph.mjs explore "submitPayment writeLedgerEntry"
  ```
  Returns the shortest cross-file call chain (`A → B → C`) and verbatim source of each hop in one call.
- **Check Blast Radius & Affected Test Suites BEFORE Editing (`impact`):**
  ```bash
  node ~/.gemini/config/scripts/code-graph.mjs impact resolveModelRate --depth 3
  ```
- **Static Graph Audits (0 LLM tokens):**
  ```bash
  node ~/.gemini/config/scripts/code-graph.mjs callers <symbol>
  node ~/.gemini/config/scripts/code-graph.mjs callees <symbol>
  node ~/.gemini/config/scripts/code-graph.mjs dead-code
  node ~/.gemini/config/scripts/code-graph.mjs cycles
  node ~/.gemini/config/scripts/code-graph.mjs status
  ```

## 3. Anti-Patterns & Freshness Protocol

1. **Treat returned verbatim source as already Read** — do not immediately re-read the same lines or re-verify graph results with `grep`. Fall back to raw `Read`/`rg` only for unindexed configs/docs or omitted lines.
2. **Respect staleness warnings (`⚠️ Modified on disk since last sync`):** either run `sync` (takes milliseconds) or directly `Read` only the flagged files.
3. **Never index automatically unless the user asked or `.codegraph/graph.json` already exists** — keep unindexed tiny repos fast and ceremony-free.

## 4. Enterprise Multi-Repo Upgrade Path (`@google-cloud/spannercg`)

For large engineering organizations needing **zero-checkout cross-repository graphs**, **compiler-exact SCIP indexes**, and a shared team database on Google Cloud Spanner (or local Docker Spanner Omni with 16 GB RAM), install upstream [`cloudspannerecosystem/spannercg`](https://github.com/cloudspannerecosystem/spannercg) (MIT) instead of the single-repo local engine.
