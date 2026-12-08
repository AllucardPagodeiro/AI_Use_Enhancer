---
name: cli-for-agents
description: Design or audit command-line tools so AI coding agents run them reliably headlessly (non-interactive flags, layered --help with examples, stdin/pipelines, actionable errors, idempotency, --dry-run, and machine-useful output). Adapted from cursor/plugins (cli-for-agent, MIT).
disable-model-invocation: true
---

# `/cli-for-agents` — Agent-Friendly CLI Design Checklist

Human-only CLIs hang or waste tokens on coding agents (interactive arrow menus, giant upfront manuals, cryptic errors). Design and audit every project CLI against these 9 rules:

1. **Non-interactive first:** Every input must be passable via flags (`mycli deploy --env staging`). Only fall back to interactive prompts when flags are missing and stdout/stdin is a TTY.
2. **Layered `--help` without context dumps:** Keep top-level help brief (list subcommands only); let each subcommand own its own `--help` so unused docs never bloat agent context.
3. **Copy-pasteable `Examples` in every `--help`:** Concrete invocations beat long prose for accurate agent pattern matching.
4. **`stdin` & pipeline composability:** Support `--stdin` or piping where natural and emit clean single-value or `--json` outputs suitable for chaining.
5. **Fail fast with actionable errors:** On missing flags or invalid arguments, exit non-zero immediately with a **working example invocation** (and how to list valid values) instead of hanging.
6. **Idempotency:** Agents retry commands. Running the same command twice should safely no-op or report `"already up to date"` rather than duplicating state or corrupting files.
7. **Safe destructive defaults:** Provide `--dry-run` (or read-only default) so agents preview impact before mutating, plus explicit `--yes` / `--confirm` / `--force` for unattended runs.
8. **Predictable `resource verb` symmetry:** Keep command grammar uniform across resources (`service list`, `deploy list`, `config list`).
9. **Machine-useful success output:** Return key-value metadata (IDs, paths, counts, URLs, durations, or `--json`) rather than decorative spinners alone.
