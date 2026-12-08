# The Inverse Trust Pyramid & Anti-Slop Engineering

> Synthesized from Lauren Tan's (*"Poteto"*, SpaceXSI / Grok Bot, formerly Cursor) AI Engineer Code Summit 2026 talk [**"All Code Is Slop (Except Mine)"**](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine?view=notes) and production patterns in [**`cursor/plugins`**](https://github.com/cursor/plugins) (`pstack`, `advisor`, `cursor-team-kit`, `thermos`).

---

## 1. The Poteto Inverse Trust Pyramid

When agents write code faster than humans can read diffs, quality depends on **moving recurring review decisions as high up the deterministic pyramid as possible** — and shrinking human review to inspecting **proof artifacts** (tests, screenshots, videos, statecharts, formal checks) instead of line-by-line nitpicking.

```mermaid
flowchart TD
    T1["1. CODEBASE & API DESIGN (Widest · Highest Leverage · Lowest Cost)\nMake bad states unrepresentable · Explicit directory boundaries · Delete old workarounds"]
    T2["2. STATIC ANALYSIS (Deterministic · 0 AI Tokens)\nTypes · Compilers · Dependency-graph lints · Lint diagnostics naming the root fix"]
    T3["3. VERIFICATION (Empirical + Formal)\nRunning app + Feature Map + Reusable CLI · Videos/Screenshots · Property-based · TLA+/Lean"]
    T4["4. PROSE (Small Layer · Judgment Calls Only)\nCLAUDE.md / AGENTS.md · Skills — never use prose for rules a linter can enforce"]
    T5["5. HUMAN REVIEW (Narrowest Tip · Highest Cost)\nInspect verification artifacts & product intent, not recurring lint violations"]
    T1 --> T2 --> T3 --> T4 --> T5
```

---

## 2. Six Core Production Practices

### 1. Code Is Memory — Garden Aggressively
Agents condition heavily on the existing repository. One quick workaround (`setTimeout(..., 0)`) acts like a weed: the next agent sees it, copies it, and turns it into the repo's convention.
- **Practice:** Periodically ask an agent *"Walk me through this module"* to spot emerging workarounds early, delete dead code/deprecated patterns immediately, and replace bad examples whenever adding a new rule.

### 2. Nuance Leads to Slop — Prefer Hard Boundaries & Better APIs
APIs that require nuanced judgment (e.g., raw React `useEffect` in product code) are reliably misused by agents.
- **Practice:** Allow nuanced primitives only inside small framework/core modules and **ban them in product code** via lint rules. Reviewers stop debating exceptions.

### 3. Directory Structure Is Context (Backed by Import Lints)
Explicit top-level boundaries (`client/` vs `server/` vs `shared/`, `electron-renderer/` vs `electron-main/`, or hot-path naming like `*.hot.ts`) give agents immediate architectural context while writing — and a dependency-graph lint (`noRestrictedImports`, `import-linter`, `dependency-cruiser`) guarantees the boundary holds even when an agent misses the cue.

### 4. Comments Are Liabilities & Ban Unsolicited Markdown
- **Workaround comments rot:** Stale comments explaining *why* a hack was added convince future agents the hack is intentional. Move guidance into **lint diagnostics** that fire at the exact moment a rule is broken and point to the real API/fix.
- **Unsolicited Markdown:** Agents often spawn extra `.md` reports or over-rotate a one-off user correction into a permanent rule. Ban creating new `.md` documentation files unless explicitly requested.

### 5. Escalate Every Correction Up the Ladder (`/correct`)
When you correct an agent for a mistake that happened twice, **don't just append another bullet to `CLAUDE.md` / `AGENTS.md`**:
1. **Eliminate via architecture/API** (one owner, one supported path).
2. **Enforce via types or lint diagnostic** naming the exact replacement (fail on new violations if legacy ones remain).
3. **Garden old copies** so agents stop imitating them.
4. **Add a behavioral test** that actually fails when behavior breaks.
5. **Write prose last**, only for true judgment calls — and delete the prose rule once enforced by code.

### 6. Give the Agent a Running App, a Feature Map & a Reusable Verification CLI
- Maintain a lightweight **`docs/FEATURE_MAP.md`** (user-facing vocabulary: *what features exist → how users reach them → what proves they work*).
- Package repeatable driving commands (Playwright/CDP/CLI wrappers for `snapshot`, `screenshot`, `aria-click`) so agents don't waste tokens re-figuring out how to operate the app on every run.
- For high-stakes stateful/concurrent flows, combine runtime checks with **property-based testing** (Hypothesis / fast-check / Bombadil) or **statechart / formal specs** (TLA+ / Lean).

---

## 3. Token Economics: The 70/30 Rule & Order of Automation

Production teams shipping thousands of agent PRs/month report spending **~70% of daily tokens on verification** and only **~20–30% on generating patches**.

**Strict Order Before Scaling Multiple Agents:**
1. Fix the inner loop first: **APIs + deterministic lints**.
2. **Garden** old bad examples out of the repo.
3. Build repeatable **runtime/behavioral verification**.
4. **Only then** scale parallel subagents or background automations.

> Automating a broken inner loop doesn't create a "software factory" — it multiplies repair tokens exponentially.
