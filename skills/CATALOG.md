# Curated Open-Source Skills & Tools Catalog

`AI_Use_Enhancer` ships **100% original** rules, dual-harness hooks, templates, and cleanup scripts — and **links cleanly to upstream open-source projects** instead of copying third-party code. Your AI assistant can install only the ecosystems that match your stack and harness during `AGENT_INSTALL.md`.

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
| **`ponytail`** | [ponytail](https://github.com/search?q=ponytail+agent+skill) (Marketplace / plugin) | Lazy senior dev discipline: smallest complete change, zero speculative abstractions, plus `/ponytail-review` and `/ponytail-audit`. | Keep review/audit skills slash-only (0 fixed tok). |
| **`mattpocock-skills`** | [mattpocock/skills](https://github.com/mattpocock/skills) | Structured workflows: `grilling` (`/grill-me`), `tdd`, `diagnosing-bugs`, `code-review` (Standards + Spec), `codebase-design`, `domain-modeling`, `writing-for-agents`, `prototype`, `research`. | Huge ROI on complex features; prevents writing 500 wrong lines. |
| **`akitaonrails/my-skills`** | [akitaonrails/my-skills](https://github.com/akitaonrails/my-skills) | Staff/Maintainer ops: `/security-audit`, `/pr-audit`, `/pr-post-audit`, `/iss-audit`, `/github-resolution`, `/release`, `/reflect`, `/clonedeps`, `/worktrees`, `/post-refactor`. | Install as slash-only commands (`disable-model-invocation: true`) so all 10+ cost **0 fixed tokens/turn**. |
| **`humanizer`** | [blader/humanizer](https://github.com/blader/humanizer) | Removes AI-sounding prose tells from docs, READMEs, and technical writing. | Slash-only (`/humanizer`), 0 fixed tokens. |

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
