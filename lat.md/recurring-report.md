# Recurring Report Projects

A verified report can be saved as a project contract and replayed against new-period data without redesign.

`report init` saves a report and its evidence contract; `report update` replays it on new-period data. Projects keep immutable run history, stable evidence IDs and spec hashes, data-contract checks, period outcome briefs, review state, previews, and delivery manifests. `report clean` previews removals and requires explicit confirmation. The command lives in [[packages/miao-viz-cli/src/cli-report.ts#runReportCommand]]. Project task-snapshot reports are a specialization of this workflow; see [[project-report#Project Periodic Report]].

The Viewer can initialize a recurring project from a verified report, present its periods and versions, and run updates using local input. See [[review-viewer#Review Viewer#Recurring reports]].
