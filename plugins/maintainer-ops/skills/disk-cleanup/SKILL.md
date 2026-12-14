---
name: disk-cleanup
description: Zero-AI-first disk cleanup and Distill-Before-Delete knowledge retention workflow. Runs deterministic scripts at 0 AI tokens and delegates semantic distillation ONLY for genuine undistilled sessions to an isolated fast-tier subagent (Haiku / Flash).
disable-model-invocation: true
---

# Disk Cleanup (Zero-AI-First + Fast-Tier Distillation Only)

Separates regenerable disk bloat (90–95% of disk usage — cleaned at **0 AI tokens**) from context-bearing session transcripts, enforcing a strict **Distill-Before-Delete** gate backed by `ai-memory` (or a local Markdown archive).

## Delegation Matrix

| Stage | Responsibility | Executor | AI Cost |
| :--- | :--- | :--- | :---: |
| **1. Inventory & Safety Audit** | Scan stale build folders (`node_modules`, `.venv`, `dist`), package/IDE caches, and agent sessions (`Kind`, `TempMB`, `LogsMB`, `MemoryStatus`: `Distilled`/`RawStub`/`None`). | `scripts/ai-clean-all.ps1` (read-only) | **0 tokens** |
| **2. Tier A Cleanup** | Prune IDE caches, `uv`/`pnpm`/`pip`/`npm` + `_npx`, `ai-memory compact --confirm`, and stale `scratch/` + `browser_sandbox/`. | `scripts/ai-clean-all.ps1 -RoutineTierA` | **0 tokens** |
| **3. Tier B Triage & Pre-Digest** | Stream Antigravity & Claude Code transcripts, filter out active/distilled/subagent/worker/trivial sessions, compress substantive sessions (`MB -> ~2–4 KB`). | `node scripts/extract-session-digest.mjs --pending` | **0 tokens** |
| **4. Semantic Distillation** | Read **ONLY** the `~2–4 KB` pre-digest file(s), save durable `notes/archive/*.md` notes citing `Source session: <uuid>`, verify searchability. | Isolated fast-tier subagent (**Haiku** in Claude Code; **Flash / Flash-Lite** in Antigravity) | **Minimal (~2–4k fast tokens)** |
| **5. Approved Tier B Deletion** | Verify `MemoryStatus == Distilled` (code gate blocks `RawStub` and `None`) and delete only user-approved paths via `-SelectPathsFile`. | `scripts/ai-clean-all.ps1 -Apply -SelectPathsFile` | **0 tokens** |

## Hard Rules

1. **Always run read-only inventory first** and obtain explicit user approval before running `-Apply` inside chat.
2. **Never load raw `transcript.jsonl` into the main frontier model.** Always pre-digest via `extract-session-digest.mjs` first, then pass ONLY the compact `.digest.md` path(s) to an isolated fast-tier subagent.
3. **Never delete protected paths:** `$HOME`, `.git/`, `.env*`, source code, `~/.claude/`, `~/.gemini/config/`, `ai-memory` data directory, or any active/recent session.

## Workflow

1. **Inventory (Windows):**
   ```powershell
   pwsh -NoProfile -File "<REPO>/scripts/ai-clean-all.ps1" -KeepDays 14 -MinMB 5
   ```
2. **Triage & Pre-Digest (Windows / macOS / Linux — Antigravity + Claude Code):**
   ```bash
   node "<REPO>/scripts/extract-session-digest.mjs" --pending --out-dir ./tmp-digests --json
   ```
3. **Distill ONLY `needsDistill` sessions (if any):**
   - Dispatch ONE isolated fast-tier subagent (**Haiku** on Claude Code; `Model="flash"` or `"flash_lite"` on Antigravity) with ONLY the generated `.digest.md` paths.
   - Save durable lessons to `ai-memory` (`memory_write_page`, `scope: "global"`, citing `Source session: \`<uuid>\``) or a local archive folder, verify via `memory_query`, then remove `./tmp-digests`.
4. **Execute Approved Cleanup:**
   - Run `-RoutineTierA` for approved Tier A caches/temp, and `-Apply -SelectPathsFile` for any explicitly approved `Distilled` Tier B folders.
   - Report exact MB reclaimed, new free disk space, and archive pages written.
