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

### A. Claude Code & Claude Cowork (`~/.claude/`)

1. **Global Rules (`~/.claude/CLAUDE.md`):**
   - If `~/.claude/CLAUDE.md` does not exist, copy `rules/CLAUDE.md` (adapted to the user's preferred language and stack).
   - If it already exists, back it up and merge the missing sections (`Pre-Flight Triage`, `Model Routing: Opus/Sonnet vs Haiku`, `3-Attempt Breaker`, `Fresh-Evidence Gate`) cleanly without deleting the user's personal preferences.
2. **Deterministic Hooks (`~/.claude/settings.json`):**
   - Copy `plugins/ai-jail-guard/scripts/guard.mjs` and `plugins/auto-pilot/scripts/autopilot.mjs` to a stable local folder (e.g., `~/.claude/hooks/ai-use-enhancer/`).
   - Back up `~/.claude/settings.json` and merge the hook entries from `plugins/ai-jail-guard/hooks.claude.json` and `plugins/auto-pilot/hooks.claude.json`, replacing `<REPO_OR_INSTALL_DIR>` with the user's actual absolute path.
   - Verify Node.js (`node -v`, v18+ required) is on `PATH`.
3. **Skills & Project Templates:**
   - Copy the portable slash-only skills (`skills/{advisor,cli-for-agents,correct,disk-cleanup,verify-this}/SKILL.md`, all **0 fixed tokens/turn**) into `~/.claude/skills/` if desired.
   - Show the user how to copy `templates/project-harness/` (which includes `AGENTS.md`, `CLAUDE.md`, `docs/FEATURE_MAP.md`, and `verify-edit.mjs`!) into any new project folder.
   - Optional repo audit: run `npx -y agent-compatibility@latest` (from `cursor/plugins`) on any active project to check agent readiness.
4. **Optional Cowork Note:** For non-technical Claude Cowork sessions (documents, spreadsheets, research, everyday automation), emphasize **Pre-Flight Triage** (clarifying questions before doing bulk work), **`/compact`** on long chats, and **`ai-jail-guard`** protecting personal files outside the chosen working folder.

### B. Google Antigravity (`~/.gemini/config/`)

1. **Global Rule:**
   - Copy `rules/AGENTS.md` to `~/.gemini/config/rules/skill-orchestration.md` (keeping YAML frontmatter `---\ntrigger: always_on\n---`, required for Antigravity to load it automatically).
   - Merge carefully if the user already has a rule file there.
2. **Plugins (`ai-jail-guard` & `auto-pilot`):**
   - Copy `plugins/ai-jail-guard/` and `plugins/auto-pilot/` into `~/.gemini/config/plugins/`.
   - Rename/configure `hooks.antigravity.json` -> `hooks.json` inside each plugin, updating the absolute path to `guard.mjs` / `autopilot.mjs` for the user's machine.
   - Do **not** hand-edit `~/.gemini/config/config.json`; guide the user to enable/verify plugins in the Antigravity UI if needed.
3. **Zero-Fixed-Token Slash Skills:**
   - Copy `skills/{advisor,cli-for-agents,correct,disk-cleanup,verify-this}/SKILL.md` into `~/.gemini/config/skills/` (or a plugin) and point `disk-cleanup` script paths to where the user cloned `AI_Use_Enhancer`. All 5 set `disable-model-invocation: true` (**0 fixed tokens/turn**).

### C. Cursor / Codex / Gemini CLI

- Copy `rules/universal-orchestration.md` into the harness's global/project rules location (`.cursor/rules/`, `~/.codex/AGENTS.md`, or `~/.gemini/GEMINI.md`).
- Copy `templates/project-harness/` into active repositories.
- Use `scripts/extract-session-digest.mjs` and `scripts/ai-clean-all.ps1` (Windows) as standalone CLI tools.

### D. Optional External Ecosystems (`skills/CATALOG.md`)

Never copy-paste third-party source code from memory. For any external ecosystem the user opts into (e.g., `ai-memory`, `ponytail`, `mattpocock-skills`, `modern-web-guidance`, `hallmark`, `impeccable`, `unslop`, `gh`), follow the official upstream installation instructions linked in `skills/CATALOG.md`.

---

## Phase 3 — Mandatory Verification (Fresh-Evidence Gate)

Before declaring setup complete, run:

```bash
node plugins/ai-jail-guard/scripts/test-guard.mjs
node plugins/auto-pilot/scripts/test-autopilot.mjs
node scripts/test-cleanup-pipeline.mjs
node hub/test-hub.mjs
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
