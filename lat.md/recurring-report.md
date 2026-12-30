# Recurring Report Projects

A verified report can be saved as a project contract and replayed against new-period data without redesign.

`report init` saves a report and its evidence contract; `report update` replays it on new-period data. Projects keep immutable run history, stable evidence IDs and spec hashes, data-contract checks, period outcome briefs, review state, previews, and delivery manifests. `report clean` previews removals and requires explicit confirmation. The command lives in [[packages/miao-viz-cli/src/cli-report.ts#runReportCommand]]. Project task-snapshot reports are a specialization of this workflow; see [[project-report#Project Periodic Report]].

The Viewer can initialize a recurring project from a verified report, present its periods and versions, and run updates using local input. See [[review-viewer#Review Viewer#Recurring reports]].

## Period-specific chart edits

The latest ordinary report supports a local revision or a revision plus one persistent operation. [[packages/miao-viz-cli/src/review/review-period-edit.ts#editPeriod]] previews both outcomes before publishing.

[[packages/miao-viz-cli/src/review/report-chart-operation.ts#reportOperation]] defines explicit, idempotent report orientation and Top N edits. [[packages/miao-viz-cli/src/report-template-replay.ts#replayOperation]] applies an operation to a supported descending Top N chart by stable chart ID. The current document and active template receive the same individual operation independently. [[packages/miao-viz-cli/src/report-template-version.ts#activeTemplate]] verifies the operation chain against the original spec and evidence plan. Updated runs pin a template snapshot for Viewer rendering. [[packages/miao-viz-cli/src/report-data-contract.ts#validateDataContract]] rejects changes to captured single-valued unit columns.

[[tests/e2e/review-sales-period.spec.ts]] exercises temporary Top 5 and persistent orientation on a three-month report, restarts the Viewer before March, checks the run-pinned template, rejects an obsolete revision and changed units, and reads the March artifact offline. [[packages/miao-viz-cli/src/report-template-version.test.ts]] checks legacy projects, corrupted versions, successive operations, and an interrupted head write that leaves the previous template active.
