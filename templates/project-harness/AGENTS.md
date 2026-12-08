# Project Agent Rules

> Keep this file under 50 lines. Move recurring mistakes UP the Trust Pyramid (API → Types → Lint diagnostic → Test → Prose last), and delete prose rules once code enforces them.

## Commands (Update for Your Repo)
- **Install:** `pnpm install` (Web/TS) · `uv sync` (Python)
- **Lint / Format:** `biome check .` · `ruff check . && ruff format --check .`
- **Test:** `pnpm test` · `uv run pytest`
- **Build / Typecheck:** `pnpm build` · `uv run pyrefly check`

## Pointers (Load Only When Needed)
- User-facing features & verification entrypoints: [docs/FEATURE_MAP.md](docs/FEATURE_MAP.md)
- Domain terms & architectural decisions: `docs/GLOSSARY.md`, `docs/adr/` (if present)

## Task Routing
- **Ambiguous feature or architecture:** ask 2–4 concise clarifying questions before coding; propose a short plan for multi-file changes.
- **Bug / regression:** reproduce failing test first → isolate root cause → fix once at the shared source → verify green (never bolt on timer/retry workarounds).
- **Repeated mistake (2+ times):** run `/correct` — encode it as an API boundary, type, or lint diagnostic naming the fix, and clean up old copies (*gardening*).
- **UI / frontend:** check `DESIGN.md` & `docs/FEATURE_MAP.md`; attach runtime proof (screenshot/snapshot/test) for visible changes.
- **Before finishing:** run lint + typecheck + relevant tests on the current tree (Fresh-Evidence Gate).

## Hard Invariants (Code Is Memory)
- **No unsolicited Markdown:** never create extra `.md` reports, notes, or rule files unless explicitly asked.
- **No workaround comments or quick-fix timers:** never justify hacks (`setTimeout(..., 0)`, broad `try/catch`, disabled lints) with prose comments; fix the root cause or encode a lint diagnostic.
- **Directory structure = context:** keep module boundaries explicit (`client/` vs `server/` vs `shared/`) and enforce cross-boundary imports via lint/dependency checks, not comments.
- **Never commit secrets:** `.env`, keys, tokens, or scratch dumps.

## Rule → Enforcer Map (Update as Checks Grow)
| Rule | Enforced By |
| :--- | :--- |
| Formatting, unused code & warnings | `biome check` / `ruff check` (PostToolUse `verify-edit.mjs` + CI) |
| Secret paths & workspace blast-radius | `ai-jail-guard` (`PreToolUse`) |
| Cross-boundary imports / banned APIs | *(Add `biome` `noRestrictedImports` / `import-linter` rule here)* |
