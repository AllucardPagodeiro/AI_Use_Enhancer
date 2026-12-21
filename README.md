# AI_Use_Enhancer

> **Turn any AI coding setup (Claude Code, Claude Cowork, Google Antigravity, Cursor, Codex, Gemini CLI) into a fast, safe, token-efficient engineering environment — even if you are not a software engineer.**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

`AI_Use_Enhancer` is a portable, open-source, **ready-to-replicate** AI engineering bundle: **10 plugins (57+ skills), orchestration rules, deterministic 0-token hooks, a zero-dependency Central Control Hub, project templates, and zero-AI-first cleanup scripts**. Clone it on a new computer (home, work, or a friend's PC) and run **one command** to replicate the entire stack across **Google Antigravity** and/or **Claude Code / Cowork**.

---

## Quick Start (1 Command — Replicate Everything on Any PC)

### Option A: One-Command Automatic Replication (`0` AI Tokens)

After cloning this repository (`git clone https://github.com/AllucardPagodeiro/AI_Use_Enhancer.git && cd AI_Use_Enhancer`), run:

```powershell
# Windows (backs up existing configs, installs all 10 plugins / 57+ skills, rules & hooks)
.\setup                                        # or preview first: .\setup --dry-run
.\setup --verify                               # confirm every plugin, rule & hook is active
```

```bash
# macOS / Linux (or any OS with Node.js 18+)
./setup.sh                                     # or preview first: ./setup.sh --dry-run
./setup.sh --verify
```

> **Tip (Work PC / Dev folder):** Pass `--allow-write-root ~/Dev` (e.g. `.\setup --apply --allow-write-root ~/Dev`) to pre-allow your local dev folder in `ai-jail-guard.json` while keeping the rest of your computer protected. Restart your AI IDE / Claude Code after setup so the new plugins and hooks load.

### Option B: Let Your AI Assistant Guide You (No Coding Required)

Open **Claude Code**, **Claude Cowork**, **Google Antigravity**, **Cursor**, or **Codex** and paste this prompt:

```text
Inspect https://github.com/AllucardPagodeiro/AI_Use_Enhancer (clone it locally if needed)
and follow AGENT_INSTALL.md step by step.
Detect my operating system and AI tool first, explain the options in plain language,
ask my preferences before changing anything, back up any existing config before editing,
and run the included self-tests to verify everything works.
```

> ### Guia Rápido em Português (pt-BR)
>
> Não precisa ser programador para usar este kit. Abra o **Claude Code**, **Claude Cowork**, **Antigravity** ou **Cursor** e cole exatamente este pedido:
>
> ```text
> Analise o repositório https://github.com/AllucardPagodeiro/AI_Use_Enhancer (clone localmente se necessário)
> e siga o arquivo AGENT_INSTALL.md passo a passo.
> Detecte meu sistema operacional e qual ferramenta de IA estou usando, explique as opções em linguagem
> simples, pergunte minhas preferências antes de alterar qualquer arquivo, faça backup antes de editar
> e rode os testes inclusos para confirmar que tudo funcionou.
> ```

---

## Central Control Hub (Local Observability, Daily Costs & `ai-memory` Studio)

Launch a **zero-dependency** local dashboard (`http://127.0.0.1:49390`) that reads real token telemetry across **Google Antigravity** and **Claude Code / Cowork**, calculates **daily-quoted USD & BRL costs** (live OpenRouter + Frankfurter ECB rates with 24h cache & inline overrides), measures **tokens & money saved by optimization**, explains every metric via plain-language **`(i)` hover/click buttons (EN / PT-BR)**, and visualizes your live **`ai-memory`** Knowledge Graph — with Dark/Light mode and zero telemetry uploads.

```powershell
# Windows (double-click hub.cmd or run in terminal)
.\hub             # Starts in background (or reuses active server) and opens browser
.\hub -Stop       # Stops cleanly
.\hub -Demo       # Anonymized synthetic showcase mode (zero personal data)
```

```bash
# macOS / Linux (or any OS via Node.js 18+, zero npm install)
./hub.sh          # ./hub.sh --stop | ./hub.sh --demo
node hub/server.mjs --demo
```

### Interactive Token Telemetry & Optimization Savings (`--demo` preview)

![AI_Use_Enhancer Control Hub — Tokens & Overview](docs/assets/hub-overview.png)

### Daily-Quoted Costs (`USD` / `BRL`) & Savings Breakdown (`--demo` preview)

![AI_Use_Enhancer Control Hub — Costs & Savings](docs/assets/hub-costs.png)

### Live `ai-memory` Studio & Knowledge Graph (`--demo` preview)

![AI_Use_Enhancer Control Hub — ai-memory Studio](docs/assets/hub-ai-memory.png)

> See [hub/README.md](hub/README.md) for CLI flags (`--port`, `--demo`, `--json-snapshot`), deep links (`#overview`, `#costs`, `#performance`, `#memory`, `#environment`, `#disk`, `#glossary`), and the loopback-only security model.

---

## What Gets Replicated Automatically (10 Bundled Plugins · 57+ Skills)

Everything below ships right inside [`plugins/`](plugins/) with its original open-source license (see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)) and is installed automatically by `.\setup` / `./setup.sh` (`scripts/sync-env.mjs`) into `~/.gemini/config/` (Antigravity) and/or `~/.claude/` (Claude Code):

| Layer | Bundled Plugin | License | What It Enables Immediately |
| :--- | :--- | :---: | :--- |
| **Safety & Context** | [`ai-jail-guard`](plugins/ai-jail-guard/) + [`auto-pilot`](plugins/auto-pilot/) | MIT | Blocks secret reads (`~/.ssh`, `.env`, recovery codes), asks before out-of-workspace writes/destructive Git, routes matching slash-only skills on demand, and guards `/compact` & selective offload at **0 fixed AI tokens**. |
| **Minimalism** | [`ponytail`](plugins/ponytail/) | MIT | Always-on lazy senior dev rule (`rules/AGENTS.md`) + 6 skills (`/ponytail-review`, `/ponytail-audit`, `/ponytail-debt`, `/ponytail-gain`). |
| **Engineering Workflows** | [`mattpocock-skills`](plugins/mattpocock-skills/) | MIT | 27 structured workflows (`grilling`, `tdd`, `diagnosing-bugs`, `code-review`, `codebase-design`, `domain-modeling`, `prototype`, `research`, `pr`, `wizard`, `writing-for-agents`). |
| **Web Platform** | [`modern-web-guidance-plugin`](plugins/modern-web-guidance-plugin/) | Apache-2.0 | Up-to-date HTML/CSS/DOM best practices (`modern-web-guidance`) + Manifest V3 (`chrome-extensions`). |
| **Visual Design (Layer 1)** | [`impeccable`](plugins/impeccable/) + [`hallmark`](plugins/hallmark/) + [`unslop`](plugins/unslop/) | Apache-2.0 / MIT / CC-BY-4.0 | Product UI + fast UI-only hook (`impeccable`), new marketing/landing pages (`hallmark`), and AI-slop rescue (`unslop`). Pick **one** per build. |
| **GitHub CLI-First** | [`github-cli`](plugins/github-cli/) | MIT | `gh` CLI skill (`gh repo read-file`, `gh api --jq`, PRs, issues, worktrees) at ~120 fixed tokens instead of heavy GitHub MCPs. |
| **Maintainer Slash Ops** | [`maintainer-ops`](plugins/maintainer-ops/) | MIT | **18 slash-only skills (`0` fixed tokens/turn):** `/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents`, `/local-worker`, `/code-graph`. |
| **Optional Native Binary** | **`ai-memory`** ([upstream releases](https://github.com/akitaonrails/ai-memory/releases/latest)) | MIT | Local Git wiki + SQLite FTS5 + 384d CPU embeddings. Not committed as a binary; `sync-env.mjs` auto-runs `ai-memory install-self-routing` whenever `ai-memory` is on `PATH`. |

---

## Engineering Philosophy (Anti-Ceremony & Evidence-First)

This kit intentionally avoids "Harness / Loop / Graph Engineering" hype and Waterfall-2.0 prose specs:

1. **Single strong Frontier agent + tests + `ai-memory` is the default** — multi-agent committees multiply failure modes (`0.9^10 ≈ 35%`) and break implicit design coherence on linear coding tasks.
2. **Selective Delegation, never blanket delegation** — keep `< 15`-line edits, clean PR merges, architecture, security inspection, and remote Git mutations on Frontier; delegate only high-leverage iterative build/test loops (`> 15` lines / `≥ 3` cycles), independent parallel read-only scans, and `[SHOULD-FIX]` polish (to Fast cloud tiers or an optional local 16–32 GB GPU via `/local-worker`).
3. **No-Thrift-In-Audit Iron Law** — never let token-saving discipline weaken code review, security checks, or regression assertions (*Thrift Leakage*).
4. **Code + Tests + Distilled Wiki > Upfront Specs** — prose specs don't compile and rot on the first hotfix; `ai-memory` distills durable decisions *from* completed work so you can switch harnesses freely without losing context.

---

## Why This Exists (The 5 Core Problems It Solves)

| Everyday Problem with AI Coding | How `AI_Use_Enhancer` Fixes It | Token Cost |
| :--- | :--- | :---: |
| **Vague prompt → AI writes 500 wrong lines** | **Pre-Flight Auto-Triage** ([rules/universal-orchestration.md](rules/universal-orchestration.md)) makes the AI ask focused clarifying questions *before* writing code. | Saves ~60–80% rework |
| **Expensive model wasted on mechanical tasks** | **Automatic Model Routing** sends broad searches & mechanical edits to fast/cheap tiers (**Haiku** in Claude Code, **Hydrogen/Flash** in Antigravity), saving **Opus/Sonnet/Neon** for architecture & hard bugs. | Cuts routine spend dramatically |
| **Long chats silently get slow, dumb & costly** | **[plugins/auto-pilot/](plugins/auto-pilot/)** monitors session length locally and reminds you to run `/compact` at **0 AI tokens**. | **0 tokens** |
| **AI accidentally touches secrets or runs risky commands** | **[plugins/ai-jail-guard/](plugins/ai-jail-guard/)** runs a local `PreToolUse` guardrail blocking SSH/AWS/recovery-code reads and requiring confirmation outside your project or on destructive Git commands. | **0 tokens** (~40 ms) |
| **AI wastes 40–60% of turns grepping & reading files** | **Local Code Graph** ([scripts/code-graph.mjs](scripts/code-graph.mjs) + `/code-graph`, inspired by [SpannerCG](https://github.com/cloudspannerecosystem/spannercg)) returns entry points, call paths, blast radius, affected tests & line-numbered source in **1 CLI call** — at **$0 cloud cost** and **0 fixed MCP tokens**. | Cuts exploration up to ~50% |
| **AI caches & old sessions eat gigabytes of disk** | **Zero-AI-First Cleanup** ([scripts/ai-clean-all.ps1](scripts/ai-clean-all.ps1) + [scripts/extract-session-digest.mjs](scripts/extract-session-digest.mjs)) cleans caches at 0 tokens and enforces a **Distill-Before-Delete** gate so valuable knowledge is summarized into memory before old logs are ever removed. | **0 tokens** (Tier A + triage) |

---

## Multi-Harness Compatibility

| Component | Claude Code & Cowork | Google Antigravity | Cursor / Codex / Gemini CLI | OS Support |
| :--- | :---: | :---: | :---: | :---: |
| **Central Control Hub (`hub/server.mjs`)** | Native (`~/.claude/projects`) | Native (`~/.gemini/antigravity/brain`) | Demo + `ai-memory` / Toolchain | Win / macOS / Linux |
| **`AGENT_INSTALL.md` auto-onboarding** | Native | Native | Native | Win / macOS / Linux |
| **Universal Rules (`CLAUDE.md` / `AGENTS.md`)** | Native (`~/.claude/CLAUDE.md`) | Native (`~/.gemini/config/rules/`) | Native | Win / macOS / Linux |
| **`plugins/ai-jail-guard` (`PreToolUse`)** | Native (`hooks.claude.json`) | Native (`hooks.antigravity.json`) | Adaptable | Win / macOS / Linux |
| **`plugins/auto-pilot` (context + harness)** | Native (`hooks.claude.json`) | Native (`hooks.antigravity.json`) | Adaptable | Win / macOS / Linux |
| **`templates/project-harness/` (`verify-edit`)** | Native | Native | Native | Win / macOS / Linux |
| **`scripts/extract-session-digest.mjs`** | Supports `~/.claude/projects` | Supports `~/.gemini/antigravity/brain` | Extensible | Win / macOS / Linux |
| **`scripts/ai-clean-all.ps1`** | Windows (PowerShell 7+) | Windows (PowerShell 7+) | Windows (PowerShell 7+) | Windows |

---

## Repository Map

```text
AI_Use_Enhancer/
├── AGENT_INSTALL.md                  # Safe, step-by-step protocol any AI follows to adapt this kit to your PC
├── THIRD_PARTY_NOTICES.md            # Complete upstream attribution & SPDX licenses for all bundled plugins
├── setup.cmd / setup.sh              # One-command cross-platform replicator (Antigravity + Claude Code)
├── hub.cmd / hub.sh                  # One-click / one-word background start & stop launchers (Win / macOS / Linux)
├── hub/                              # Zero-dependency Central Control Hub (tokens, daily USD/BRL costs, glossary & ai-memory Studio)
│   ├── server.mjs                    # Loopback-only HTTP server with Host/Origin/CSRF guards
│   ├── collector.mjs                 # Streams Antigravity + Claude Code logs, ai-memory, toolchain & hooks
│   ├── pricing.mjs                   # Daily OpenRouter token prices + Frankfurter USD->BRL FX (24h local cache)
│   ├── demo-data.mjs                 # Anonymized synthetic dataset for safe --demo previews
│   ├── test-hub.mjs                  # Isolated automated Hub API, pricing, security, glossary & collector tests
│   └── public/                       # Bilingual EN/PT-BR UI, didactic (i) tooltips, Glossary, SVG charts & Knowledge Graph
├── rules/                            # Drop-in global orchestration rules (CLAUDE.md, AGENTS.md, universal)
├── plugins/                          # All 10 bundled plugins (57+ skills, each with its original LICENSE)
│   ├── ai-jail-guard/                # Deterministic PreToolUse safety guardrail (Claude Code + Antigravity)
│   ├── auto-pilot/                   # Zero-token /compact watchdog & missing-harness detector
│   ├── ponytail/                     # MIT — Lazy senior dev rule + 6 minimalism/review skills
│   ├── modern-web-guidance-plugin/   # Apache-2.0 — Modern HTML/CSS/DOM & Chrome Extensions MV3
│   ├── impeccable/                   # Apache-2.0 — Product UI craft, design systems & automated detector
│   ├── hallmark/                     # MIT — Editorial marketing & landing page design system
│   ├── unslop/                       # CC-BY-4.0 — Rescuing AI-looking interfaces
│   ├── mattpocock-skills/            # MIT — 27 engineering workflows (grilling, tdd, diagnosing-bugs, code-review...)
│   ├── github-cli/                   # MIT — CLI-first gh skill (~120 tok, 0 heavy MCP)
│   └── maintainer-ops/               # MIT — 16 zero-fixed-token slash-only ops & audit skills (incl. humanizer)
├── skills/CATALOG.md                 # Ecosystem notes, cursor/plugins MIT gems & optional external binaries (ai-memory)
├── templates/project-harness/        # Copy-ready starter kit (AGENTS.md, CLAUDE.md, FEATURE_MAP.md, verify-edit)
├── scripts/
│   ├── sync-env.mjs                  # Cross-platform replicator (--dry-run | --apply | --verify)
│   ├── test-sync-env.mjs             # Isolated automated replicator & bundled-plugins test suite
│   ├── impeccable-ui-hook.mjs        # Cross-platform fast UI-only scope filter for impeccable hooks
│   ├── ai-clean-all.ps1              # Read-only-first Windows disk cleaner with hardened memory gate
│   ├── extract-session-digest.mjs    # Zero-AI streaming session triager & ~3 KB pre-digester (Claude + Antigravity)
│   ├── test-cleanup-pipeline.mjs     # Isolated automated test suite (touches zero real user data)
│   ├── start-hub.ps1                 # Portable Windows Hub background start/stop helper
│   └── bootstrap-windows.ps1         # Idempotent Windows CLI toolchain installer (winget + uv/ruff/biome/gh)
└── docs/
    ├── claude-code-and-cowork-guide.md  # Friendly guide specifically for Claude Code & Cowork users
    ├── engineering-trust-pyramid.md     # Inverse Trust Pyramid, gardening, anti-slop & 70/30 verification guide
    ├── token-optimization-playbook.md   # Deep playbook on model routing, /compact, hooks & Lazy MCP
    ├── architecture-and-concepts.md     # Visual architecture + plain-English glossary for beginners
    └── security-and-safety.md           # Practical OpSec checklist for safe AI coding
```

---

## Verify Everything Locally (Zero Side Effects)

All included hooks and cleanup scripts ship with isolated self-tests that run in temporary folders and never touch your personal files:

```bash
node plugins/ai-jail-guard/scripts/test-guard.mjs
node plugins/auto-pilot/scripts/test-autopilot.mjs
node scripts/test-cleanup-pipeline.mjs
node hub/test-hub.mjs
node scripts/test-sync-env.mjs
```

---

## Credits & Upstream Ecosystem

This repository contains original orchestration rules, dual-harness hooks, templates, and documentation inspired by and curated alongside outstanding open-source projects — see [skills/CATALOG.md](skills/CATALOG.md) for direct upstream links, licenses, and official installation commands (including `cursor/plugins` MIT skills such as `pstack`, `advisor`, `cursor-team-kit`, `cli-for-agent`, `agent-compatibility`, plus `ai-memory`, `ponytail`, `mattpocock-skills`, `modern-web-guidance`, `hallmark`, `impeccable`, `unslop`, `cli/cli`, `akitaonrails/my-skills`, and `cargo-clean-all`, and Lauren Tan's *"All Code Is Slop (Except Mine)"*).

## License

[MIT](LICENSE)
