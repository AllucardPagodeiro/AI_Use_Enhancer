# Project Agent Rules

> Keep this file under 50 lines. Store long design specs in `docs/` and link to them rather than pasting prose here.

## Commands (Update for Your Repo)
- **Install:** `pnpm install` (Web/TS) · `uv sync` (Python)
- **Lint / Format:** `biome check .` · `ruff check . && ruff format --check .`
- **Test:** `pnpm test` · `uv run pytest`
- **Build / Typecheck:** `pnpm build` · `uv run pyrefly check`

## Task Routing
- **Ambiguous feature or architecture:** ask 2–4 concise clarifying questions before coding; propose a short plan for multi-file changes.
- **Bug / regression:** reproduce failing test first → isolate root cause → fix once at the shared source → verify green.
- **UI / frontend:** check `DESIGN.md` (if present); apply at most one visual skill (`hallmark`, `impeccable`, or `unslop`) + modern HTML/CSS/JS best practices.
- **Before finishing:** run lint + typecheck + relevant tests on the current tree (Fresh-Evidence Gate).

## Invariants
- Never commit secrets, `.env` files, API keys, or local scratch dumps.
- Prefer the smallest complete change that handles edge cases cleanly; add one focused test for non-trivial new logic.
- Update docs/specs when changing public interfaces or CLI flags.
