# Test Intent

Tests assert evidence grounding, deterministic validation, chart selection, and static artifact output rather than retired Workspace UI.

## Unit tests

Unit tests cover the analyzer, spec validation, chart catalog, instantiation, rendering, and review revisions.

Tests in [[packages/miao-viz-cli/src]] cover report validation fixes ([[packages/miao-viz-cli/src/report-validation-fixes.test.ts]]), deck behavior ([[packages/miao-viz-cli/src/deck.test.ts]]), and poster rendering ([[packages/miao-viz-cli/src/poster.test.ts]]).

## E2E tests

E2E specs exercise the CLI path `profile → render → static artifact checks`.

Specs under [[tests/e2e]] cover deck navigation, PDF/PNG export, poster, evidence lineage, trusted interactive reports, and project reports. [[tests/e2e/landing.spec.ts]] checks each installation tab and its current release link. The suite intentionally does not exercise the retired SQL Workspace or Monaco editor.

## Report evaluation corpus

Ten small tasks exercise report questions, ambiguity, missing values, and periodic data, with documented manual scoring.

[[test_data/evaluation]] contains task inputs and expected facts; six cases use public data, including documented modifications, and four use synthetic data. [[scripts/evaluate-report-corpus.mjs]] runs a fixed-block CLI smoke test and saves stage results; it does not measure Agent quality or replace manual evaluation. [[scripts/evaluation-gold.test.mjs]] independently recomputes stored facts; [[scripts/evaluation-project.test.mjs]] exercises a two-period project report. [[scripts/evaluation-recurring.test.mjs]] checks recurring activity totals and newly entered categories using an English-field control. [[scripts/evaluate-adaptive.mjs]] records a catalog-selected technical baseline, and [[scripts/prepare-evaluation.mjs]] prepares task input bundles without answer keys. [[scripts/summarize-evaluation.mjs]] validates completed manual reviews and aggregates facts, evidence, pass counts, and revision rounds. [[test_data/evaluation/baselines/2026-11-09-facts.json]] records a manual fact audit of the catalog baseline, not an Agent evaluation.
