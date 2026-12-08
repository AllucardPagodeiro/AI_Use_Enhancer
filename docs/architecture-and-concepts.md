# Architecture & Core Concepts (Visual Guide)

This page explains how all pieces of an optimized AI coding environment fit together — written so both beginners and experienced engineers share the same mental model.

## Layered Architecture

```mermaid
flowchart TD
    U["User Request (Claude Code / Cowork / Antigravity / Cursor)"] --> R["Layer 1: Global Rules (CLAUDE.md / AGENTS.md)\nPre-Flight Triage + Model Routing + Minimalism"]
    R --> H["Layer 2: Deterministic Hooks (0 AI Tokens, ~40 ms)\nai-jail-guard (Safety) + auto-pilot (/compact) + verify-edit (ruff/biome)"]
    H --> M{"Route by Complexity"}
    M -->|"Architecture / Hard Bug / Review"| F["Frontier Model\n(Opus / Sonnet / Neon)"]
    M -->|"Search 3+ Files / Boilerplate / Digest"| L["Isolated Fast Subagent\n(Haiku / Hydrogen / Flash)"]
    F --> S["Layer 3: Curated Skills & CLI Tools\n(Slash-only ops at 0 tok + CLI-first gh/rg/fd)"]
    L --> S
    S --> MEM["Layer 4: Local Persistent Memory (ai-memory)\nGit Wiki + SQLite FTS5 + Local CPU Embeddings"]
    MEM -.->|"Distill-Before-Delete Gate"| CLN["Layer 5: Zero-AI-First Cleanup\nai-clean-all.ps1 + extract-session-digest.mjs"]
```

---

## Plain-English Glossary (For Non-Technical Users)

- **Rule (`CLAUDE.md` / `AGENTS.md`):** Standing instructions loaded automatically at the start of every chat. Keep them short and high-signal so you don't pay extra tokens on every turn.
- **Skill (`SKILL.md`):** A specialized instruction manual loaded *only when needed* (progressive disclosure). **Slash-only skills** (`disable-model-invocation: true`) cost **0 tokens** until you explicitly type `/command`.
- **Hook (`PreToolUse`, `PostToolUse`, `SessionStart`):** A tiny local program (Node.js/script) triggered automatically by your AI app before or after actions. Runs in milliseconds at **0 AI tokens** — ideal for security checks (`ai-jail-guard`), instant linting (`verify-edit`), and `/compact` reminders (`auto-pilot`).
- **Subagent:** A fresh, temporary AI helper spawned for one narrow job (searching 20 files, summarizing a session, running a review). Because it uses a cheap/fast model (**Haiku** / **Hydrogen**) and keeps noisy output out of your main chat, it both saves money and keeps your main AI sharp.
- **Context Rot & `/compact`:** As a chat grows very long, every turn resends the entire history (costly) and earlier details get diluted (lower quality). `/compact` summarizes the conversation cleanly while keeping key decisions.
- **MCP (Model Context Protocol):** A standard way for AI apps to call external tools (like `ai-memory`). Watch out for MCP servers that expose dozens of large tool schemas eagerly; prefer CLI tools or Lazy-MCP loading.
- **Distill-Before-Delete:** A rule enforced in code (`scripts/ai-clean-all.ps1`): delete caches and temporary clones freely (Tier A), but never delete old session transcripts (Tier B) until their durable decisions and lessons have been distilled into a tiny (~1–2 KB) searchable memory note.
