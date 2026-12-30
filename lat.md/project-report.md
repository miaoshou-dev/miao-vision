# Project Periodic Report

A project periodic report turns a task snapshot into a self-contained Chinese-language status report with KPIs, Gantt, milestones, and an agile kanban board.

## Workflow

Project reports are built once, then replayed on later periods through `report init` / `report update`.

The path is `data analyze --project-config` → `spec block instantiate project-status` → `spec validate` → `render report`, then [[packages/miao-viz-cli/src/cli-report.ts#runReportCommand]] for later periods. Config requires stable task IDs, explicit status mappings, and date boundaries. [[packages/miao-viz-cli/src/project-analysis.ts#addProjectEvidence]] injects project evidence into the analyze context; [[packages/miao-viz-cli/src/project-snapshot.ts#normalizeProjectSnapshot]] normalizes rows into a ProjectSnapshot.

## Rendering

[[packages/miao-viz-cli/src/project-report-html.ts#renderProjectReportHtml]] renders the self-contained HTML report. When rendered from a ReportSpec, its title supplies the visible heading and document title; other project report workflows retain the project name by default.

Sections include a task-count completion ratio, status distribution, Gantt, milestones, cross-period changes, problems and actions, and an agile kanban board grouping tasks into todo / in_progress / blocked / done columns.

## Domain rules

Task snapshots require stable IDs and explicit status mappings; no business risk is invented.

Completion ratio is a task-count ratio, not overall project progress; cancelled tasks are excluded. The report never invents owner, deadline, cause, critical path, or forecast. Missing task IDs require review and are not treated as completed. Statuses are [[packages/miao-viz-cli/src/project-config.ts#projectStatusSchema]].

## Confirmed commitments

An optional committed_for column maps an explicit delivery period start. [[packages/miao-viz-cli/src/project-period-brief.ts#buildProjectPeriodBrief]] matches the baseline commitments to current task IDs and preserves evidence references.

Only open baseline tasks committed to the current start date qualify. Missing tasks require review. A done status without a date does not establish on-time delivery. [[packages/miao-viz-cli/src/project-report.test.ts]] checks exclusions and missing IDs.
