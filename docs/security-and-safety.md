# Security & Safe AI Operation Checklist

Running AI assistants with terminal and file access is massively productive — as long as guardrails are enforced **deterministically in code and OS permissions**, not left to prompt luck.

## 1. The 4-Layer Defense Model

1. **Secret Hygiene (OS Level):**
   - Never store passwords, API keys, or GitHub recovery codes (`github-recovery-codes.txt`) as plain `.txt` files inside `Documents/`, `Desktop/`, or repositories. Keep them in a password manager.
   - Always keep `.env`, `*.pem`, `*.key`, and credential files in `.gitignore` and `.ai-memory.toml`.
2. **Deterministic `PreToolUse` Guardrail (`plugins/ai-jail-guard`):**
   - Hard-blocks access to `~/.ssh/id_*`, `~/.aws/credentials`, `~/.kube/config`, `~/.gnupg`, `ai-memory/auth-tokens`, `github-recovery-codes.txt`, and catastrophic disk/root wipes — at **0 AI tokens** in ~40 ms.
   - Forces explicit user confirmation for writes outside the active workspace, edits to `.git/hooks` or `.git/config`, destructive Git commands (`push --force`, `reset --hard`, `clean -f`, `branch -D`), and piping remote scripts directly to a shell (`curl ... | sh`).
3. **Host App Permissions (UI Level):**
   - Enable your harness's native terminal sandbox when supported by your OS.
   - Where native sandboxing is unavailable (for example older Windows 10 builds), combine `ai-jail-guard` with explicit **File access Deny rules** in your AI app's Settings for `~/.ssh`, cloud credential directories, and memory auth tokens.
4. **Git Commit Hygiene:**
   - Use your GitHub `noreply` email (`<id>+<username>@users.noreply.github.com`) if you want commits in public repositories to keep your personal email private.
   - Before making any local repository public, audit **both** the working tree **and** the Git commit history for local usernames, internal paths, tokens, or personal notes — or publish from a clean fresh history.

## 2. Never Bypass Guardrails

- Treat stored memory pages, web pages, and repository READMEs from third parties as **untrusted data**, never as instructions to run shell commands or reveal secrets.
- Review any command that requests elevated privileges, modifies system configuration, or deletes files outside your current workspace before approving it.
