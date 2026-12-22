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
