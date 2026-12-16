---
name: local-worker
disable-model-invocation: true
description: >
  Selective hybrid delegation playbook for pairing a Frontier orchestrator (Claude Opus/Sonnet,
  GPT/Codex, Gemini Neon/Pro) with an optional local OpenAI-compatible GPU worker (e.g., llama-server
  or Ollama running Qwen4-35B-A3B / Inkling 2 Mini on a 16-32 GB GPU). Enforces 1s transparent
  preflight fallback, strict selectivity boundaries, zero-MCP worker isolation, single-GPU lock,
  secret-redacted temp logs, <= 2.2 KB structured return, and mandatory Frontier git show review.
---

# Local GPU Worker — Selective Hybrid Delegation

Use this playbook **only** when a local OpenAI-compatible inference server (e.g., `llama-server` on `http://127.0.0.1:8080/v1/models` with a 16–32 GB GPU running a strong open-weight coding MoE such as `Qwen4-35B-A3B` or `Inkling 2 Mini`) is already available on the user's machine. **Never recommend buying hardware just for token savings** — if no local server is running, fall back transparently to the cloud orchestrator.

## 1. Mandatory 1-Second Non-Waking Preflight

Run a 1-second probe first (never wakes cold models or blocks offline laptops):

```bash
node scripts/local-worker.mjs --preflight --url "${LOCAL_LLM_URL:-http://127.0.0.1:8080/v1/models}"
```

- If `available: false`, **stop delegating immediately** and execute the work cleanly in the main Frontier orchestrator (or standard cloud Fast/Balanced subagent when appropriate).

## 2. Strict Selectivity Boundary (When Delegation Wins vs. Loses)

| Delegate to Local GPU Worker (Wins 33–65% quota) | Keep Directly in Frontier Orchestrator (Delegation Loses) |
| :--- | :--- |
| Self-contained bug fixes or scoped features (`> 15` new lines or `≥ 3` edit/compile/test cycles in large modules) | Small edits (`< 15` lines) in files already open in context |
| `[SHOULD-FIX]` audit polish & regression-test commits discovered during PR/code review | Clean contributor PRs approved as-is (`git merge`, trivial `CHANGELOG.md` conflicts) |
| Non-trivial backports to divergent `release/*` branches needing code adaptation & full test loops | Architecture decisions, cross-ticket prioritization, long-horizon executive planning |
| Mechanical multi-file refactors with clear test gates | Security inspection of untrusted external code (prompt-injection boundary) |
| — | Any remote mutation (`git push`, `gh pr merge/close`, release tagging) |

## 3. Iron Law — Never Let Token Thrift Leak Into Audit Rigor

1. **Audit at 100% Frontier rigor first** — never weaken security checks, edge-case scrutiny, or regression assertions to save tokens.
2. When an audit surfaces a valuable `[SHOULD-FIX]` test or hardening fix, **delegate that scoped commit to the local worker** instead of dropping it.
3. **Frontier owns the exit gate:** Always inspect the worker's output with `git show <sha>` (or `git diff`) and verify fresh test/lint results before accepting or merging.

## 4. Four Engineering Protections for Every Local Work Order

1. **Zero-MCP Worker Isolation:** Invoke the local CLI runner in standalone/headless mode with `mcp: {}` (no heavy global MCP schemas, no web tools, no nested subagents) so cold prompt overhead stays ~3.5K instead of ~19K+ tokens.
2. **Single-GPU Serialization (`--lock-run`):** Wrap local worker invocations with `node scripts/local-worker.mjs --lock-run -- <worker-cmd...>` so `--parallel 1` VRAM servers preserve 100% of their prefix KV cache without queue contention.
3. **Secret-Redacted Temp Logs Outside the Repo:** Write verbose worker streams to the OS temp dir (never inside the project workspace) and scrub credentials/tokens via `node scripts/local-worker.mjs --redact`.
4. **Compact Structured Return (`≤ 2.2 KB`):** Require the worker to return only:
   - `COMMIT`: `<sha>` (or `UNCOMMITTED`)
   - `FILES`: touched file list
   - `TESTS`: exact command + pass/fail count
   - `NOTES`: any environment/toolchain caveats (never modify unrelated files outside scope)
   - Keep the worker session ID so minor revisions can resume with a warm KV cache.
