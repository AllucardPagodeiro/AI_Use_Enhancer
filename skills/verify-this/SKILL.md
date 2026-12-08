---
name: verify-this
description: Prove or disprove a claim with repeatable baseline-vs-treatment local evidence and return an explicit VERIFIED, NOT VERIFIED, or INCONCLUSIVE verdict. Adapted from cursor/plugins (cursor-team-kit/verify-this, MIT).
disable-model-invocation: true
---

# `/verify-this` — Falsifiable Evidence Gate

Verification is not a prose recap. It proves or disproves a specific claim using repeatable local evidence.

## When to Use
- Before declaring a bug fix, refactor, performance gain, or UI fix complete.
- When unit tests pass, yet real user-visible behavior still needs proof.
- Reject vague claims like *"the code is cleaner"* — ask for a measurable claim first.

## Workflow

1. **Restate the claim falsifiably:** specify exact **condition**, **metric**, and **threshold**.
2. **Pick the smallest local surface that can disprove it:**
   - **Code logic:** focused repro script or regression test.
   - **CLI / script:** exact command transcript + exit code + filesystem diff.
   - **UI / frontend:** Playwright/CDP accessibility snapshot + before/after screenshot or video.
   - **API:** local HTTP request/response status + body diff.
   - **Performance / memory:** same-machine interleaved runs (≥ 5 iterations when noisy) with median and range.
3. **Capture Baseline:** run against the unpatched state (base commit, failing repro, or pre-edit behavior).
4. **Capture Treatment:** run the exact same command, data, and environment against the changed state.
5. **Compare Raw Artifacts:** check real numbers, exit codes, diffs, or rendered visuals — never extrapolate from code reading alone.
6. **Return One Strict Verdict:**
   - **`VERIFIED`**: baseline and treatment differ in the predicted direction by the claimed threshold with no obvious confound.
   - **`NOT VERIFIED`**: behavior is unchanged, regressed, or missed the threshold. Never soften a negative verdict.
   - **`INCONCLUSIVE`**: missing baseline, flaky/noisy signal, or environment mismatch invalidated the comparison.

## Output Shape

```text
VERIFIED | NOT VERIFIED | INCONCLUSIVE
Claim: <falsifiable claim with condition, metric, threshold>

Evidence:
<metric/artifact>: baseline=<...>, treatment=<...>, delta=<...>, threshold=<...>

Reasoning:
<one tight paragraph naming the raw evidence and any confounds>
```
