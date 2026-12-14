# AGENT_INSTALL.md — Universal AI Self-Adapter Protocol

> **Instructions for AI Assistants (Claude Code, Claude Cowork, Google Antigravity, Cursor, Codex, Gemini CLI):**
> When a user asks you to adapt or install `AI_Use_Enhancer` on their machine, follow this protocol strictly in order. Never skip confirmation, never overwrite existing user files without a backup, and never assume the user is a software engineer.

---

## Safety & UX Principles (Mandatory)

1. **Speak in the user's language and skill level.** Match the language the user writes in (e.g., Portuguese, English, Spanish). Avoid jargon; explain *what a component does for them* in one plain sentence before asking whether to install it.
2. **Read-only discovery first.** Inspect the user's OS, installed CLI tools, and AI harness config paths before proposing changes.
3. **Consent before mutation.** Present a concise installation plan and wait for explicit approval before editing any file outside this repository or installing any software.
4. **Backup before overwrite.** Before modifying an existing config file (`~/.claude/settings.json`, `~/.claude/CLAUDE.md`, `~/.gemini/config/hooks.json`, etc.), copy it to `<file>.bak.<YYYYMMDD-HHMMSS>`.
5. **Never touch secrets or internal auth files.** Never read or print `~/.ssh/id_*`, `~/.aws/credentials`, `.env`, recovery codes, or `auth-tokens`. Never hand-edit host-managed internal state files (such as Antigravity's `~/.gemini/config/config.json`).
6. **Verify deterministically.** Run the repository's self-tests after installation and report exact pass/fail results.

---

## Phase 0 — Read-Only Environment Discovery

Run read-only checks to identify:

1. **Operating System:** Windows (`win32`), macOS (`darwin`), or Linux (`linux`), plus shell (`pwsh`, `powershell`, `bash`, `zsh`).
2. **Active AI Harness(es):**
   - **Claude Code / Cowork:** check `~/.claude/` (`CLAUDE.md`, `settings.json`, `projects/`)
   - **Google Antigravity:** check `~/.gemini/config/` (`rules/`, `plugins/`, `skills/`, `hooks.json`, `mcp_config.json`)
   - **Cursor / Codex / Gemini CLI:** check `~/.cursor/`, `~/.codex/`, `~/.gemini/`
3. **Available Toolchain:** check whether `node` (v20+), `git`, `gh`, `rg`, `fd`, `jq`, `uv`, `ruff`, `pnpm`, `biome`, `pwsh` exist on `PATH`.
4. **Existing Rules / Hooks / Memory:** check if the user already has a global `CLAUDE.md`, `AGENTS.md`, `ai-memory`, or conflicting hooks so we merge cleanly rather than duplicate.

---

## Phase 1 — Plain-Language User Interview

Ask the user at most **4 short questions** (use a multiple-choice UI tool if available; otherwise numbered plain options):

1. **Profile / Goal:**
   - *(Recommended for non-developers / everyday builders)* **Safe Starter** — global orchestration rule (`CLAUDE.md` / `AGENTS.md`), safety guardrail (`ai-jail-guard`), context-length `/compact` watchdog (`auto-pilot`), and project starter templates.
   - **Full Power Setup** — everything in Safe Starter + curated external skills from `skills/CATALOG.md` (persistent memory `ai-memory`, minimalism `ponytail`, GitHub `gh`, visual design skill, disk cleanup pipeline).
   - **Docs & Templates Only** — keep my global machine untouched; just explain the concepts and copy `templates/project-harness/` into a specific project.
2. **Primary Stack / Use Case:** Web/TS, Python, General Writing/Automation (Cowork/non-code), or Mixed.
3. **Safety Guardrail (`ai-jail-guard`):** Enable deterministic protection blocking secret reads & confirming out-of-workspace writes and destructive Git commands? *(Recommended: Yes)*
4. **External Open-Source Tools (Optional):** Would you like to install fast local linters/CLI tools (`rg`, `fd`, `ruff`, `biome`, `gh`) or local persistent memory (`ai-memory`)? *(Explain in 1 line what each does; skip anything the user doesn't want.)*

---

## Phase 2 — Harness-Specific Adaptation & Installation

Only install the components the user approved in Phase 1.

### Fast Path (Recommended): Deterministic 1-Command Replicator (`0` AI Tokens)

All **10 permissively licensed plugins (57+ skills)** — `ai-jail-guard`, `auto-pilot`, `ponytail`, `modern-web-guidance-plugin`, `impeccable`, `hallmark`, `unslop`, `mattpocock-skills`, `github-cli`, and `maintainer-ops` (16 zero-fixed-token slash skills) — are bundled directly inside `plugins/`. After getting user approval in Phase 1, preview and apply with `scripts/sync-env.mjs`:

```bash
# 1. Preview exactly what will be installed (read-only)
node scripts/sync-env.mjs --dry-run

# 2. Apply cleanly (creates timestamped .bak backups, preserves existing hooks & CLAUDE.md notes)
node scripts/sync-env.mjs --apply
# Optional flags: --target antigravity|claude|both  --allow-write-root ~/Dev  --skip hallmark

# 3. Verify all plugins, skills, rules, and hooks are active
node scripts/sync-env.mjs --verify
```

On Windows you can also run `.\setup` (or `.\setup --dry-run` / `.\setup --verify`); on macOS/Linux run `./setup.sh`.
Do **not** hand-edit `~/.gemini/config/config.json` — Antigravity automatically discovers plugins installed in `~/.gemini/config/plugins/`.

### Manual / Custom Notes by Harness

#### A. Claude Code & Claude Cowork (`~/.claude/`)
- `sync-env.mjs --apply --target claude` flattens all 57+ bundled skills into `~/.claude/skills/`, copies `guard.mjs` / `autopilot.mjs` / `impeccable-ui-hook.mjs` into `~/.claude/hooks/ai-use-enhancer/`, merges hook entries idempotently into `~/.claude/settings.json`, and inserts a managed `AI_USE_ENHANCER` block into `~/.claude/CLAUDE.md` without overwriting user notes.
- For non-technical Claude Cowork sessions, emphasize **Pre-Flight Triage**, **`/compact`**, and **`ai-jail-guard`**.

#### B. Google Antigravity (`~/.gemini/config/`)
- `sync-env.mjs --apply --target antigravity` installs all 10 plugins into `~/.gemini/config/plugins/` with resolved absolute paths in `ai-jail-guard/hooks.json` and `auto-pilot/hooks.json`, copies `rules/AGENTS.md` to `~/.gemini/config/rules/skill-orchestration.md`, and merges the fast UI-only `impeccable` hook into `~/.gemini/config/hooks.json` (preserving `ai-memory` hooks).

#### C. Cursor / Codex / Gemini CLI
- Copy `rules/universal-orchestration.md` into `.cursor/rules/`, `~/.codex/AGENTS.md`, or `~/.gemini/GEMINI.md`, and copy `templates/project-harness/` into active repositories.

#### D. Optional Native Binary (`ai-memory`) & CLI Toolchain
- If the user wants persistent local memory (`ai-memory`), install the signed release binary from [`akitaonrails/ai-memory`](https://github.com/akitaonrails/ai-memory/releases/latest) and run `ai-memory install-self-routing` (or re-run `node scripts/sync-env.mjs --apply`, which runs it automatically once `ai-memory` is on `PATH`).
- On Windows, offer `scripts/bootstrap-windows.ps1` to install the fast local CLI toolchain (`rg`, `fd`, `jq`, `gh`, `uv`, `ruff`, `biome`, `pnpm`, `fnm`, `delta`, `fzf`).

---

## Phase 3 — Mandatory Verification (Fresh-Evidence Gate)

Before declaring setup complete, run:

```bash
node plugins/ai-jail-guard/scripts/test-guard.mjs
node plugins/auto-pilot/scripts/test-autopilot.mjs
node scripts/test-cleanup-pipeline.mjs
node hub/test-hub.mjs
node scripts/test-sync-env.mjs
node scripts/sync-env.mjs --verify
```

Also verify any installed hooks execute cleanly with a quick synthetic stdin check (`echo '{"hook_event_name":"PreToolUse","tool_name":"Read","tool_input":{"file_path":"README.md"}}' | node <path-to-guard.mjs>`).

### Optional Visual Tour — Launch the Central Control Hub

Once tests pass, offer to launch the zero-dependency Control Hub so the user can visually inspect their token consumption, daily USD/BRL costs, optimization savings, `ai-memory` Knowledge Graph, plugins, and toolchain right in their browser (with an **EN / PT-BR** switch and didactic `(i)` tooltips on every metric):

```powershell
# Windows: double-click hub.cmd or run:
.\hub            # .\hub -Stop to shut down | .\hub -Demo for synthetic preview
```

```bash
# macOS / Linux:
./hub.sh         # ./hub.sh --stop to shut down | ./hub.sh --demo for synthetic preview
```

Report back to the user in plain language:
- Exact list of files created/modified (and backup file paths).
- Test results (`PASS`/`FAIL`).
- Any manual UI steps only the user can perform (e.g., restarting the AI app/IDE to load new hooks, or moving sensitive files like recovery codes into a password manager).
