---
name: security-audit
description: Structured read-only security audit covering secrets, auth boundaries, injection, path traversal, SSRF, and dependency hygiene.
disable-model-invocation: true
---

# Security Audit (`/security-audit`)

Run a read-only security review of the target repository or diff before shipping.

## Audit Passes

1. **Secrets & PII:** Scan tracked files and recent commits (`rg` / `git log -p -n 5`) for API keys, private keys, `.env` leaks, tokens, recovery codes, or hardcoded local user paths.
2. **Trust Boundaries & Input Validation:** Inspect every external boundary (HTTP routes, CLI args, file paths, IPC/hooks, webhooks). Verify canonical path containment against traversal (`../`), strict `Host`/`Origin`/CSRF validation on local servers, and parameterized SQL/shell calls (`execFile`, never shell string interpolation).
3. **Auth & Permissions:** Verify authentication, authorization, least-privilege defaults, and fail-closed error handling (never fall through to `allow` on parse errors).
4. **Dependencies & Supply Chain:** Check lockfiles and run the ecosystem's audit command (`npm audit`, `pnpm audit`, `uv`/`pip-audit`, `cargo audit`) if installed.

## Output Format

Report findings ranked by severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) with `file:line`, concrete exploit scenario, and minimal fix. Explicitly list any areas not inspected.
