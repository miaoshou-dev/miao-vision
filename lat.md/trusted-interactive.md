# Trusted Interactive Reports

Interactive reports include safe local filters and detail views; trusted delivery fails closed unless an explicit data-exposure policy passes.

[[packages/miao-viz-cli/src/trusted-artifact.ts#packageTrustedArtifact]] validates a share-safety manifest before writing the artifact. `--trusted` validation requires `--strict`, `--verify`, `--context`, and an `interactions.dataPolicy`; `ShareSafetyStatus` reports `safe`, `review`, or `restricted`. Interactive HTML has soft and hard size budgets ([[packages/miao-viz-cli/src/trusted-artifact.ts#INTERACTIVE_HTML_HARD_BUDGET_BYTES]]).
