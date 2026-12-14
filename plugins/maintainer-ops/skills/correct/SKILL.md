---
name: correct
description: Turn repeated agent mistakes in this repository into deterministic checks at the highest enforcing level (Architecture -> Types -> Lint diagnostic -> Test -> Prose last) and clean up old bad copies. Adapted from cursor/plugins (pstack/correct, MIT).
disable-model-invocation: true
---

# `/correct` — Escalate Mistakes Up the Trust Pyramid

When you keep correcting AI agents for the same mistake, change the repository so the next agent **cannot** repeat it.

Assume every future contributor is an agent that sees only the files it opened, copies the nearest example, and takes the shortest path that compiles.

## Workflow

### 1. Find Mistake Classes
Inspect recent commits, reverts, PR review comments, agent rules (`CLAUDE.md`, `AGENTS.md`), and workaround-justifying comments (`// workaround`, `// temporary`, `setTimeout(..., 0)`). Group recurring issues into **classes** (a class counts once it happened twice).

### 2. Fix Each Class at the Highest Level That Works
Always pick the highest feasible tier before falling back to prose:

1. **Architecture / API design:** Give each concern one owner and one supported API. Hide internals behind module boundaries; replace hand-synced lists with one source of truth; delete dead code and legacy workarounds agents might copy (*gardening*).
2. **Types & Static Analysis / Lints:** Make the bad state fail typechecking or linting (`biome`, `ruff`, `eslint`, `import-linter`). Write the lint error message so it **names the exact file, type, or API to use instead**. If legacy occurrences are widespread, enforce on changed/new lines first and plan cleanup.
3. **Behavioral Test:** Add or tighten a test that genuinely fails when the bug returns and stays green across internal refactors.
4. **Prose Rule (Last Resort):** Only for irreducible judgment calls that cannot be checked mechanically.

### 3. Prove & Record
- Prove every new check **fails** against a real past mistake (or minimal repro) and **passes** after cleanup.
- Run the exact same verification command locally and in CI.
- Update the compact `Rule → Enforcer` table in `AGENTS.md` / `CLAUDE.md` — and **delete** any prose rule that is now mechanically impossible.

## Output Format
For each mistake class report: **Evidence** (commits/files) · **Level chosen** (1–4) · **Why a higher level did not work** · **Proof the check catches the mistake** · **Old copies cleaned up**.
