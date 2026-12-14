# Curated Open-Source Skills & Tools Catalog

`AI_Use_Enhancer` bundles **10 permissively licensed plugins (57+ skills)** directly inside [`plugins/`](../plugins/) — with full upstream `LICENSE` files and attribution in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md) — so `node scripts/sync-env.mjs --apply` (`.\setup` / `./setup.sh`) replicates the entire stack offline in one command. Optional native binaries (like `ai-memory`) and additional external ecosystems are cataloged below.

> **Golden Rule for Token Economy:** Only install what you actively use, prefer **slash-only** (`disable-model-invocation: true`) skills for occasional audits (**0 fixed tokens/turn**), and pick **at most one visual design skill per build**.

---

## 1. Persistent Long-Term Memory (Zero-LLM Option)

| Tool | Upstream | License | Works With | Why It Matters |
| :--- | :--- | :--- | :--- | :--- |
| **`ai-memory`** | [akitaonrails/ai-memory](https://github.com/akitaonrails/ai-memory) | Open Source | Claude Code, Antigravity, Codex, OpenCode, Pi | Local Git-backed Markdown wiki + SQLite FTS5 + local CPU embeddings (`all-MiniLM-L6-v2`). Runs with `llm: disabled` (0 background LLM spend) and pairs with `scripts/ai-clean-all.ps1` for the **Distill-Before-Delete** gate. Tip: enable `[ingest]` `drop_events = ["pre-tool-use"]`, `record_tool_names = true`, `index_file_paths = true` to cut observation bloat ~50%. |

---

## 2. Engineering Discipline, Minimalism & Code Quality

| Ecosystem | Upstream | What It Adds | Token Tip |
| :--- | :--- | :--- | :--- |
| **`ponytail`** | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) (**Bundled MIT** in `plugins/ponytail/`) | Lazy senior dev discipline: smallest complete change, zero speculative abstractions, plus `/ponytail-review` and `/ponytail-audit`. | Keep review/audit skills slash-only (0 fixed tok). |
| **`mattpocock-skills`** | [mattpocock/skills](https://github.com/mattpocock/skills) (**Bundled MIT** in `plugins/mattpocock-skills/`) | Structured workflows: `grilling` (`/grill-me`), `tdd`, `diagnosing-bugs`, `code-review` (Standards + Spec), `codebase-design`, `domain-modeling`, `writing-for-agents`, `prototype`, `research`. | Huge ROI on complex features; prevents writing 500 wrong lines. |
| **`maintainer-ops`** | Original MIT + [blader/humanizer](https://github.com/blader/humanizer) (**Bundled MIT** in `plugins/maintainer-ops/`) | 16 zero-fixed-token slash ops: `/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/humanizer`, `/clonedeps`, `/worktrees`, `/post-refactor`, `/disk-cleanup`, `/correct`, `/verify-this`, `/advisor`, `/cli-for-agents`. | All 16 use `disable-model-invocation: true` (**0 fixed tokens/turn**). |

---

## 2.5. `cursor/plugins` Official MIT Ecosystem (Multi-Harness Gems)

Upstream: [**`cursor/plugins`**](https://github.com/cursor/plugins) (MIT across all 17 first-party plugins; also ships `.claude-plugin/marketplace.json` and an automated multi-harness generator `scripts/generate-pstack-harness-trees.mjs` for Claude Code!). Highest-signal plugins worth using or adapting:

| Plugin | License | Multi-Harness? | What It Adds |
| :--- | :---: | :---: | :--- |
| **`pstack`** (*"potato stack"*, Lauren Tan) | MIT | Yes (`harness/pstack/claude-code/`) | 60 skills & 24 principles: `/correct` (encode mistakes up the Trust Pyramid), `/no-prose` (ablate unnecessary rules), `/no-comments`, `/create-verification-skill` (Feature Map + app CLI), `/interrogate` (multi-model adversarial repros), `/statechart` (TLA+ / Lean 4 visual proofs), `/benchmark-checklist`, `/show-me-your-work`. |
| **`cursor-team-kit`** | MIT | 16/18 skills | `/verify-this` (baseline vs treatment falsifiable proof), `control-cli`, `control-ui`, `deslop`, `make-pr-easy-to-review`, standalone HTML `pr-review-canvas`, `fix-ci`, `run-smoke-tests`. |
| **`advisor`** | MIT | Bundled (`plugins/maintainer-ops/skills/advisor`) | Fast worker + read-only strong-model advisor consulted at 4 selective checkpoints with verbatim-evidence briefings. |
| **`agent-compatibility`** | MIT | Yes (`npx -y agent-compatibility@latest`) | Deterministic repo scan (70% weight) + 3 cold-agent workflow audits (startup, validation, docs reliability) producing prioritized fixes. |
| **`cli-for-agent`** | MIT | Bundled (`plugins/maintainer-ops/skills/cli-for-agents`) | 9-rule checklist for designing headless, automation-friendly CLIs agents never hang on. |
| **`thermos`** & **`dyl-stack`** | MIT | Yes | Parallel 2-subagent deep review (security/correctness + maintainability/1k-line rule) + `dyl-review` (≤7 terse bullets, `🟢/🟡/🔴`) + `principle-the-algorithm` (Question → Delete → Optimize → Accelerate → Automate). |
| **`continual-learning`**, **`ralph-loop`**, **`teaching`** | MIT | Partial / Portable | Stop-hook learning loop (Cursor-specific hook, overlaps with `ai-memory`), `.cursor/ralph/scratchpad.md` verification loops, and `teaching` learning-path/retrospective skills. |

---

## 3. GitHub Operations (CLI-First — Zero Heavy MCP)

| Tool | Upstream | Why CLI-First Beats Heavy GitHub MCP |
| :--- | :--- | :--- |
| **`gh` (GitHub CLI)** | [cli/cli](https://github.com/cli/cli) | Official `gh` CLI + on-demand skill references cover PRs, issues, `gh api --jq`, remote file reads (`gh repo read-file`), and worktrees at **~120 fixed tokens** instead of loading 30+ MCP tool schemas. |

---

## 4. Visual Design & Web Platform (Pick ONE Layer-1 Skill per Build)

| Layer | Skill / Project | Upstream / Origin | Best For |
| :--- | :--- | :--- | :--- |
| **Layer 1 (Visual)** | **`hallmark`** | Agent Marketplace / plugin | Brand-new marketing sites, landing pages, editorial web pages that look designed, not generated. |
| **Layer 1 (Visual)** | **`impeccable`** | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Product UI, dashboards, design systems (`DESIGN.md`), mobile screens, UX audits & polish. *(Tip: disable telemetry and gate hooks to UI files only to avoid latency in Python/Markdown repos.)* |
| **Layer 1 (Visual)** | **`unslop`** | Agent Marketplace (CC-BY-4.0) | Rescuing vibecoded, generic AI-looking interfaces (glows, purple gradients, cluttered cards). |
| **Layer 2 (Web APIs)** | **`modern-web-guidance`** | [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) | Up-to-date HTML/CSS/DOM, accessibility, popovers, container queries, Core Web Vitals, Chrome Extensions MV3. |

---

## 5. Fast Deterministic Local Toolchain (0 AI Tokens)

Every syntax or lint error caught locally in `< 100 ms` saves 2–4 expensive AI debug turns:

- **Search & Navigation:** [`ripgrep` (`rg`)](https://github.com/BurntSushi/ripgrep), [`fd`](https://github.com/sharkdp/fd), [`jq`](https://github.com/jqlang/jq), [`fzf`](https://github.com/junegunn/fzf), [`delta`](https://github.com/dandavison/delta)
- **JavaScript / TypeScript:** [`pnpm`](https://pnpm.io/), [`fnm`](https://github.com/Schniz/fnm), [`biome`](https://biomejs.dev/) (formatter + linter in one Rust binary)
- **Python:** [`uv`](https://docs.astral.sh/uv/), [`ruff`](https://docs.astral.sh/ruff/) (formatter + linter in one Rust binary)
- **Disk Hygiene Inspiration:** [`cargo-clean-all`](https://github.com/dnlmlr/cargo-clean-all) (`--keep-days`, `--keep-size`, dry-run first — adapted in `scripts/ai-clean-all.ps1`)
