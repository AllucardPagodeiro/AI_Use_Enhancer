# Third-Party Notices & Open-Source Attribution

`AI_Use_Enhancer` bundles the following permissively licensed open-source agent plugins and skills so users can replicate a complete, offline-ready AI engineering setup in a single command (`node scripts/sync-env.mjs --apply`). Each bundled component retains its full original `LICENSE` file inside its directory.

| Bundled Path | Upstream Project | Copyright / Author | License |
| :--- | :--- | :--- | :---: |
| [`plugins/ponytail/`](plugins/ponytail/) | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | Copyright (c) 2026 DietrichGebert | MIT |
| [`plugins/modern-web-guidance-plugin/`](plugins/modern-web-guidance-plugin/) | [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) | Google LLC / Chrome Team | Apache-2.0 |
| [`plugins/impeccable/`](plugins/impeccable/) | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Paul Bakaus & Impeccable Contributors | Apache-2.0 |
| [`plugins/hallmark/`](plugins/hallmark/) | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | Copyright (c) 2026 Hallmark Contributors | MIT |
| [`plugins/unslop/`](plugins/unslop/) | [heydamir/unslop](https://github.com/heydamir/unslop) | Damir / Unslop Contributors (see [`CITATION.cff`](plugins/unslop/CITATION.cff)) | CC-BY-4.0 |
| [`plugins/mattpocock-skills/`](plugins/mattpocock-skills/) | [mattpocock/skills](https://github.com/mattpocock/skills) | Matt Pocock | MIT |
| [`plugins/github-cli/`](plugins/github-cli/) | [cli/cli](https://github.com/cli/cli) | Copyright (c) 2019 GitHub Inc. | MIT |
| [`plugins/maintainer-ops/skills/humanizer/`](plugins/maintainer-ops/skills/humanizer/) | [blader/humanizer](https://github.com/blader/humanizer) | Copyright (c) 2025 Siqi Chen | MIT |

## Original Components (`AI_Use_Enhancer` — MIT)

- [`plugins/ai-jail-guard/`](plugins/ai-jail-guard/) — Dual-harness deterministic safety guardrail (`PreToolUse`, inspired by [akitaonrails/ai-jail](https://github.com/akitaonrails/ai-jail)).
- [`plugins/auto-pilot/`](plugins/auto-pilot/) — Zero-token `/compact` context watchdog & missing-harness detector.
- [`plugins/maintainer-ops/`](plugins/maintainer-ops/) — 15 original zero-fixed-token slash-only engineering & ops skills (alongside vendored `humanizer` MIT).
- [`hub/`](hub/), [`scripts/`](scripts/), [`rules/`](rules/), [`templates/`](templates/), [`docs/`](docs/) — Central Control Hub, cross-platform replicator (`sync-env.mjs`), cleanup pipeline, rules, templates, and guides.
