# Data Report Workflow

Deterministic pipeline: analyze data into context, author or instantiate a report spec, validate it, and render self-contained HTML.

The pipeline is `analyze → instantiate/spec → validate → render`. Reports bind displayed values and claims to computed evidence through `$evidence:` directives so insights stay machine-verifiable.

## Analyze context and evidence

`data analyze` builds an evidence pack; `profile` and `query` supply deterministic field facts and aggregations.

[[packages/miao-viz-cli/src/analyzer.ts#analyzeDataset]] produces an [[packages/miao-viz-cli/src/context-schema.ts#AnalyzeContext]] with field roles, metric candidates, evidence, chart catalog, blocked-chart reasons, assumptions, and prompt rules. [[packages/miao-viz-cli/src/data-profiler.ts#profileDataset]] computes field types, roles, statistics, distributions, correlations, and quality warnings; [[packages/miao-viz-cli/src/data-query.ts#queryDataset]] runs deterministic aggregations with filters, grouping, sorting, and limits.

## Spec authoring

Report specs are `AgentReportSpec` values ([[packages/miao-viz-cli/src/types.ts#AgentReportSpec]]). `spec block`, `spec template`, and `spec scene` compile deterministic CLI knowledge into ordinary editable specs before hand-authoring. Block knowledge lives in [[packages/miao-viz-cli/src/report-block-registry.ts#BLOCK_REGISTRY]].

## Validation

Validation returns structured errors plus JSON Patch repairs, with `--verify` and `--strict` tightening evidence checks.

[[packages/miao-viz-cli/src/spec-validator.ts#validateReportSpec]] validates schema, evidence paths, claim checks, and catalog rules. `--patch-hints` adds JSON Patch repairs via [[packages/miao-viz-cli/src/patch-hints.ts#generatePatchHints]]. `--verify` checks provenance coverage with [[packages/miao-viz-cli/src/provenance-validator.ts#validateProvenance]]. `--strict` turns warnings into hard errors, including blocked-chart and `$evidence` path violations.

## Chart catalog

The chart catalog is code-owned and evolves independently of prose docs.

[[packages/miao-viz-cli/src/chart-catalog.ts#CHART_CATALOG]] merges core, extended, P0, P1, and gantt catalogs with baseline rules. `miao-viz spec catalog --for-llm` is the authoritative source for chart types, variants, encodings, and anti-patterns. Allowed types are listed in [[packages/miao-viz-cli/src/spec-schema.ts#MVP_CHART_TYPES]].

## Rendering

[[packages/miao-viz-cli/src/cli-render.ts#runRenderGroup]] dispatches `render report`; [[packages/miao-viz-cli/src/trusted-html-render.ts#renderReportHtmlWithTrust]] produces the HTML artifact. Charts render to SVG via [[packages/miao-viz-cli/src/svg-renderer.ts#renderChartSvg]], and themes resolve through [[packages/miao-viz-cli/src/themes/index.ts#getTheme]]. Output formats are HTML, SVG, PNG, and PDF.

## Question coverage

[[packages/miao-viz-cli/src/analyzer-intent.ts#parseIntent]] prefers an explicit correction or one unambiguous field name per role. [[packages/miao-viz-cli/src/chart-ranking.ts#buildRecommendedPlan]] orders the available chart types by task.

[[packages/miao-viz-cli/src/report-question-coverage.ts#reportQuestionCoverage]] checks grouped evidence and sorted chart references for ranking and trend requests. This diagnostic is separate from numerical verification. [[packages/miao-viz-cli/src/evidence-view-model.ts#buildEvidenceViewModel]] distinguishes preparation counts, evidence-filter counts, and result counts. [[packages/miao-viz-cli/src/data-preparation-lineage.ts#readPreparationLineage]] verifies preparation counts against a hash of the analyzed rows. [[packages/miao-viz-cli/src/evidence-view-model.test.ts]] and [[tests/e2e/evidence-lineage.spec.ts]] cover known and unavailable counts in the report UI.

## Confirmed order preparation

[[packages/miao-viz-cli/src/data-prepare.ts#runPrepare]] writes a new local JSON dataset from an explicit status exclusion and order ID policy. [[packages/miao-viz-cli/src/data-prepare.ts#prepareRows]] removes exact repeated orders and rejects conflicting rows or missing IDs.

The policy can be reused on each period before the standard report workflow. `--lineage-output` saves a count summary tied to the exact prepared rows. Passing it to `data analyze --preparation-lineage` carries verified input, excluded, duplicate, and output counts into the context and report evidence drawer.
