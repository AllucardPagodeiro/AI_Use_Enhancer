# AI_Use_Enhancer — Central Control Hub

Zero-dependency local observability dashboard for your AI coding environment (**Google Antigravity** and **Claude Code / Cowork**), featuring live token telemetry, **daily-quoted USD & BRL cost tracking**, **measurable optimization savings**, bilingual **EN / PT-BR** interface with plain-language **`(i)` explainers**, and a dedicated **`ai-memory` Studio**.

## One-Click Start & Stop

Requires only **Node.js 18+** (`npm install` is **not** needed — zero third-party packages).

```powershell
# Windows (1 word in terminal, or double-click hub.cmd in Explorer)
.\hub                   # Starts in background (or reuses active server) and opens browser
.\hub -Stop             # Stops the background Hub cleanly
.\hub -Demo             # Opens safe synthetic preview (zero personal data)
```

```bash
# macOS / Linux
chmod +x ./hub.sh       # first time only
./hub.sh                # Starts in background (or reuses active server) and opens browser
./hub.sh --stop         # Stops the background Hub cleanly
./hub.sh --demo         # Opens safe synthetic preview (zero personal data)
```

```bash
# Direct Node.js CLI (any OS)
node hub/server.mjs                  # Live local telemetry -> http://127.0.0.1:49390
node hub/server.mjs --demo           # Safe synthetic preview
node hub/server.mjs --json-snapshot  # Emit JSON snapshot to stdout and exit
```

Deep links are supported via `#overview`, `#costs`, `#performance`, `#memory`, `#environment`, `#disk`, and `#glossary` (or `?view=performance&lang=pt`).

## What You Can Inspect

1. **Tokens & Overview (`#overview`)** — Cross-filterable KPIs (including **Tokens Saved by Optimization**), daily stacked Token Consumption chart (Cache Read / Uncached Input / Output), Model Distribution donut + legend, Usage by Project, Cache Efficiency & Tier Offload, and searchable Sessions table. Every metric, legend term, and chart carries a didactic **`(i)` hover/click explainer** in both **EN** and **PT-BR**.
2. **Costs & Savings (`#costs`)** — Simulates the market value of your token consumption in **USD & BRL** using daily public pay-per-token **API list prices** (fetched anonymously once per 24h from **OpenRouter** `/api/v1/models`) paired with daily **`USD → BRL`** exchange rates (**Frankfurter / ECB**, with offline fallback). On flat subscriptions or quota plans, this acts as a value benchmark — not an extra API bill. Visualizes daily API projection, value by model, value by project, **AI_Use_Enhancer Optimization Savings** breakdown, and an inline editable pricing table.
3. **Performance & Impact (`#performance`)** — Live performance assessment ranking all 8 active optimization technologies/measures (Prompt Cache, Fast/Balanced Offload, Slash-Only Skills, Lean Global Rules, CLI-First + 0-tok Hooks, `/compact` Intensity, `Ponytail` Output Conciseness, `ai-memory` Noise Filter), paired with a day-by-day **Historical Optimization Performance** trend chart against target benchmarks and dynamically generated prioritized improvement actions.
3. **`ai-memory` Studio (`#memory`)** — Live server status (`ai-memory status --json`), interactive **Knowledge Graph** (`Projects ↔ Wiki Pages ↔ Tags & Entities`), **Ingestion & Indexing Pipeline** funnel, SQLite storage/spool/runtime telemetry, searchable **Wiki Explorer** with native `<dialog>` Markdown reader, and non-destructive `Compact SQLite` behind explicit confirmation.
4. **Environment & Stack (`#environment`)** — 17-tool CLI toolchain versions, installed plugins breakdown (total vs. `0`-fixed-token slash-only skills), global rule budgets, and active deterministic hooks.
5. **Disk & Retention (`#disk`)** — Brain session Distill-Before-Delete status and on-demand **Read-Only Disk Inventory** (`ai-clean-all.ps1 -Json` on Windows).
6. **Technical Glossary & Concept Map (`#glossary`)** — Interactive 4-pillar SVG concept map and searchable bilingual (**EN / PT-BR**) glossary connecting all 25 technical terms across the Hub with plain-language explanations, everyday analogies, clickable cross-references, and direct deep-links from every `(i)` tooltip.

## Privacy & Security Model

- **Loopback-only binding:** listens exclusively on `127.0.0.1` and rejects non-loopback `Host` headers (DNS-rebinding defense).
- **Zero telemetry upload:** daily pricing & FX lookups (`GET /api/pricing`) perform anonymous read-only `GET` requests to public OpenRouter and Frankfurter endpoints (cached locally for 24h) — **zero** local tokens, project names, or logs ever leave your machine.
- **CSRF protection on actions:** `POST` endpoints require loopback `Origin` plus `X-Hub-Action: 1`.
- **Path-traversal guard:** `/api/memory/page` resolves canonical paths strictly inside the `ai-memory/wiki` root.
- **No destructive deletes:** the UI can never delete files or sessions; it only exposes read-only inspection and non-destructive `ai-memory compact --confirm`.

## Automated Self-Tests

```bash
node hub/test-hub.mjs
```
