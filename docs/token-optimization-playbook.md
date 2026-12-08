# Token Optimization Playbook (Multi-Harness)

> **Principle:** Spend frontier-model intelligence on **decisions, architecture, and hard bugs** — and delegate scanning, linting, safety checks, context monitoring, and repetitive edits to **0-token deterministic code** or **fast-tier subagents**.

---

## 1. Choose the Right Execution Layer

| Task | Best Executor | Why It Saves Tokens |
| :--- | :--- | :--- |
| Linting, formatting, syntax checks | Local Rust CLIs (`ruff`, `biome`) via `PostToolUse` hook | Catches typos in `< 100 ms` at **0 tokens** instead of 2–4 AI debug turns. |
| Secret protection, blast-radius safety | `plugins/ai-jail-guard` (`PreToolUse`) | Deterministic guardrail at **0 tokens**, independent of prompt drift. |
| Detecting long chats / missing project setup | `plugins/auto-pilot` (`SessionStart` + `PreInvocation`/`UserPromptSubmit`) | Reminds you to run `/compact` at **0 tokens**. |
| Single-line completions & small edits | Editor Tab / Inline Edit (`Ctrl+I`) / `/fast` | Zero full-conversation history resent. |
| Broad codebase search (3+ files), huge logs, boilerplate | Isolated fast subagent (**Haiku** on Claude Code; **Flash / Hydrogen** on Antigravity) | Isolates noise outside main window (*zero context rot*). |
| Ambiguous features, architecture, subtle bugs, security | Frontier model (**Opus / Sonnet** or **Neon / Pro**) + Pre-Flight Triage | Asking 3 questions upfront avoids throwing away 500 wrong lines. |

---

## 2. Five High-Leverage Token Multipliers

1. **Slash-only skills for occasional workflows (`disable-model-invocation: true`):**
   Every skill visible to the model adds pointer tokens on *every single turn*. Keeping occasional workflows (security audit, PR audit, release, disk cleanup) as slash-only commands brings their fixed overhead to **0 tokens/turn**.
2. **CLI-first over bloated MCP servers:**
   Loading 30–50 MCP tool schemas eagerly can burn 15k–25k tokens on every turn. Prefer fast CLIs (`gh` for GitHub, `rg`/`fd` for search) or harnesses with **Lazy-MCP** (where only tool names load until called, cutting a 27-tool memory server from ~22k tokens to ~150 tokens/turn).
3. **Minimalism beats speculative code:**
   Output tokens cost ~3–5× more than cached input tokens — and bloated code also bloats every future read. Reuse existing helpers, standard library features, and installed dependencies; skip unrequested abstractions.
4. **Compact project rules (`< 50` lines):**
   Keep each repo's `AGENTS.md` / `CLAUDE.md` short: build/test commands, task routing, invariants, and *links* to deeper docs (loaded only when needed).
5. **Zero-LLM persistent memory (`ai-memory`):**
   Local Git wiki + SQLite FTS5 + local CPU embeddings (`all-MiniLM-L6-v2`) lets you resume a project weeks later with *"what did we decide about X?"* instead of re-explaining context or pasting whole files.
6. **Spend ~70% on verification, ~20–30% on generation — and fix the inner loop first:**
   High-velocity production teams (*"All Code Is Slop (Except Mine)"*) invest most tokens in proving changes work (deterministic lints → gardening old workarounds → runtime/property verification via `/verify-this` and `docs/FEATURE_MAP.md`). Never scale parallel subagents on top of an unverified inner loop — it multiplies repair token spend.
7. **Use the `/advisor` pattern for routine work on fast models:**
   Run day-to-day execution on a cheaper/faster model (**Sonnet/Haiku** or **Hydrogen**) and consult a strong read-only model (**Opus** / **Pro**) at most 3–4 times at high-leverage checkpoints (major architecture choice, stuck after 2 attempts / before a workaround, pre-completion on >2 files). See [docs/engineering-trust-pyramid.md](engineering-trust-pyramid.md).

---

## 3. Zero-AI-First Disk Hygiene & Knowledge Retention

AI coding accumulates gigabytes of caches, `node_modules`, `.venv`, and multi-MB session transcripts. Never delete old sessions blindly — use the **5-stage Distill-Before-Delete pipeline**:

| Stage | Action | Executor | AI Cost |
| :--- | :--- | :--- | :---: |
| **1. Inventory** | Scan project artifacts, caches, and sessions (`Kind`, `TempMB`, `LogsMB`, `MemoryStatus`: `Distilled`/`RawStub`/`None`). | `scripts/ai-clean-all.ps1` | **0 tokens** |
| **2. Tier A Cleanup** | Clean IDE caches, `npm`+`_npx`/`pnpm`/`uv`/`pip`, `ai-memory compact --confirm`, stale `scratch/` & `browser_sandbox/`. | `scripts/ai-clean-all.ps1 -RoutineTierA` | **0 tokens** |
| **3. Tier B Pre-Digest** | Stream Antigravity & Claude Code transcripts, filter active/distilled/subagent/worker/trivial sessions, compress substantive sessions (`MB → ~2–4 KB`). | `scripts/extract-session-digest.mjs` | **0 tokens** |
| **4. Semantic Distillation** | Read **only** the `~2–4 KB` pre-digests in an isolated fast subagent and write durable archive notes citing `Source session: <uuid>`. | **Haiku** / **Flash** subagent (only when pending > 0) | **~2–4k fast tokens** |
| **5. Verified Deletion** | Re-check `MemoryStatus == Distilled` (raw heuristic stubs are refused by code) and remove approved folders via `-SelectPathsFile`. | `scripts/ai-clean-all.ps1 -Apply` | **0 tokens** |
