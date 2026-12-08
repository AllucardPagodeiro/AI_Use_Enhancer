# AI_Use_Enhancer — Central Control Hub

Zero-dependency local observability dashboard for your AI coding environment (**Google Antigravity** and **Claude Code / Cowork**), with live token telemetry, interactive cross-filtering, and a dedicated **`ai-memory` Studio**.

## Launch in One Command

Requires only **Node.js 18+** (`npm install` is **not** needed — zero third-party packages).

```bash
# Live local telemetry (reads your real local logs, ai-memory, plugins & toolchain)
node hub/server.mjs
# -> http://127.0.0.1:49390

# Safe synthetic showcase mode (zero personal data — ideal for demos & screenshots)
node hub/server.mjs --demo
```

### CLI Options

| Flag | Description |
| :--- | :--- |
| `--port <number>` | Bind loopback port (default: `49390`). |
| `--demo` | Serve anonymized synthetic telemetry instead of reading local files. |
| `--json-snapshot` | Print the full telemetry JSON snapshot to `stdout` and exit (`0` tokens, pipeable to `jq`). |
| `--help`, `-h` | Show usage summary. |

Deep links are supported via `#overview`, `#memory`, `#environment`, and `#disk` (or `?view=memory`).

## What You Can Inspect

1. **Tokens & Overview (`#overview`)** — Cross-filterable KPIs, daily stacked Token Consumption chart (Cache Read / Uncached Input / Output), Model Distribution donut + legend, Usage by Project, Cache Efficiency & Tier Offload (Frontier / Balanced / Fast), and searchable Sessions table. Clicking any day, model, project, or tier cross-filters every other chart simultaneously across `24h` / `7d` / `30d` / `All` and `Total` / `Active` / `Calls`.
2. **`ai-memory` Studio (`#memory`)** — Live server status (`ai-memory status --json`), interactive **Knowledge Graph** (`Projects <-> Wiki Pages <-> Tags & Entities`) with hover neighborhood tracing and click-to-read, **Ingestion & Indexing Pipeline** funnel (hook events -> policy noise dropped -> SQLite -> FTS5 -> local 384d embeddings), SQLite storage/spool/runtime telemetry, searchable **Wiki Explorer** with native `<dialog>` Markdown viewer, and non-destructive `Compact SQLite` behind explicit confirmation.
3. **Environment & Stack (`#environment`)** — 17-tool CLI toolchain versions (`rg`, `fd`, `jq`, `gh`, `uv`, `ruff`, `biome`, `node`, `git`, etc.), installed plugins breakdown (showing total skills vs `0`-fixed-token slash-only skills), global rule files with byte/token budgets, and active deterministic hooks.
4. **Disk & Retention (`#disk`)** — Brain session Distill-Before-Delete breakdown and on-demand **Read-Only Disk Inventory** (`ai-clean-all.ps1 -Json` on Windows).

## Security Model

- **Loopback-only binding:** listens exclusively on `127.0.0.1` and rejects non-loopback `Host` headers (DNS-rebinding defense).
- **CSRF protection on actions:** `POST` endpoints require loopback `Origin` plus `X-Hub-Action: 1`.
- **Path-traversal guard:** `/api/wiki-page` resolves canonical paths strictly inside the `ai-memory/wiki` root.
- **No destructive deletes:** the UI can never delete files or sessions; it only exposes read-only inspection and non-destructive `ai-memory compact --confirm`.

## Automated Self-Tests

```bash
node hub/test-hub.mjs
```
