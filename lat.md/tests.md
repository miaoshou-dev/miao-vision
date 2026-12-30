# Test Intent

Tests assert evidence grounding, deterministic validation, chart selection, and static artifact output rather than retired Workspace UI.

## Unit tests

Unit tests cover the analyzer, spec validation, chart catalog, instantiation, rendering, review revisions, and discovery of existing Viewer artifacts.

Tests in [[packages/miao-viz-cli/src]] cover report validation fixes ([[packages/miao-viz-cli/src/report-validation-fixes.test.ts]]), deck behavior ([[packages/miao-viz-cli/src/deck.test.ts]]), and poster rendering ([[packages/miao-viz-cli/src/poster.test.ts]]). Review Viewer tests cover Deck text and chart revision flows, draft state, source recovery, and private publication ([[packages/miao-viz-cli/src/review/review-deck-text.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-chart.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-agent.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-draft-state.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-sources.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-publication.test.ts]]).

## E2E tests

E2E specs exercise the CLI path `profile → render → static artifact checks`.

Specs under [[tests/e2e]] cover deck navigation, PDF/PNG export, poster, evidence lineage, trusted interactive reports, project reports, the review workspace ([[tests/e2e/review-workspace.spec.ts]]), Deck chart revision candidates ([[tests/e2e/review-chart-revision.spec.ts]]), prepared sales evidence counts ([[tests/e2e/evidence-lineage.spec.ts]]), and recurring template persistence after a Viewer restart ([[tests/e2e/review-sales-period.spec.ts]]). [[tests/e2e/landing.spec.ts]] checks each installation tab and its current release link. The suite intentionally does not exercise the retired SQL Workspace or Monaco editor.

## Viewer Workspace

Workspace tests cover empty and populated states and action visibility.

[[tests/e2e/review-recurring.spec.ts]] exercises existing and new report setup, contract review, period updates, overlap rejection, comparison, and reopening. [[packages/miao-viz-cli/src/review/review-recurring-store.test.ts]] checks retention across trimming and restart.

Deck tests verify that opening Agent preserves the slide canvas, labeled toolbar actions stay on one line, and the slide rail link returns to the Viewer library. Report and project browser coverage verifies selected-module and task scope and the focused Agent conversation. [[tests/e2e/review-report-chart-candidate.spec.ts]] checks report chart preview, cancellation, export, and publication; [[tests/e2e/review-project-task-candidate.spec.ts]] checks source changes, retries, snapshots, and regenerated project evidence. [[packages/miao-viz-cli/src/review/review-project-task.test.ts]] checks invalid changes and failed publication, while [[packages/miao-viz-cli/src/review/review-report-recovery.test.ts]] checks hash-bound recovery and missing project configuration.

### Collapses empty version comparisons

With no Viewer runs, comparison controls, previews, change details, and unavailable preview/export actions are hidden while the empty-state message stays visible. After a run appears, preview and comparison controls become available.

## Viewer Home

The Viewer home keeps Whiteboard creation first and presents recent work before the template library.

### Keeps the library hierarchy and Whiteboard entry

The home shows Whiteboard first, uses readable Chinese names and purpose descriptions for creation options, lists recent runs and existing unregistered Viewer HTML artifacts, and opens an artifact with a context-specific return link.

## Viewer Whiteboard

Whiteboard tests cover typed semantic documents, durable snapshots, optimistic save conflicts, and safe handling of corrupt local storage.

### Creates validated semantic templates

Template initialization produces editable semantic nodes and connections for consulting layouts including SWOT and flowcharts, and document validation rejects dangling references.

#### Shows quadrant positions and labeled axes

The Eisenhower template places importance vertically and urgency horizontally, with visible axis directions and editable labels.

#### Shows timeline dates and direction

The timeline template shows a left-to-right arrow, alternating milestone cards, and visible dates for every milestone.

#### Moves parent containers with their contents

Dragging a lane moves all nested nodes by the same canvas delta, preserving their layout inside the parent. Copying a lane with its contents remaps child parent references to the copied lane.

### Keeps multiple whiteboards accessible

Creating a second whiteboard preserves the first record in durable storage, and the editor left sidebar keeps both boards visible and reopenable.

### Persists versions and rejects stale saves

Whiteboard persistence retains immutable snapshots, restores a selected snapshot as a new version, and rejects a save based on an outdated revision.

### Preserves damaged storage

An unreadable Whiteboard index is reported without replacing or clearing the original file.

### Migrates prior document schema

Stored version-one Whiteboards and their version snapshots migrate to page-aware schema without losing objects or connections.

### Serves create and read routes

The local Whiteboard API creates a durable board and reads it by its stable ID without registering a CLI review run.

### Protects saves and reports stale revisions

Whiteboard write endpoints enforce the Viewer loopback origin, and stale revisions return a structured conflict response.

### Serves an independent editor page

The Whiteboard route returns its own editor shell and embeds syntactically valid browser code independently from ReviewRun artifact rendering.

### Creates and edits a native Whiteboard

Browser coverage verifies Whiteboard creation and editing, direct return to the Viewer library, alignment and connector behavior, stickers, WASM hit testing, and saved history.

Template views fit on first open and when a fitted viewport resizes, while the left library sidebar remains available.

Browser tests also cover shape placement and sizing, note collision avoidance, selection toolbar placement, keyboard node selection and F2 text editing, multi-selection alignment, grouping and ungrouping, page switching, page rename and reorder, confirmed deletion, refresh recovery, narrow-viewport selection controls, and import/export. Freehand strokes persist with adjustable color and width, short strokes retain document-valid minimum dimensions, and erasing a stroke can be undone. Text edits that exceed the node limit are capped before autosave. New text objects enter editing immediately, and font size, font family, custom text color, left/center/right alignment, and shape outline color and width changes made during editing persist. The text tool also edits text inside existing shapes and saves the shape font size. Canvas nodes and connectors expose accessible names and pressed states, tool and keyboard selection state are announced, keyboard focus supports Enter selection, C-plus-Enter connector creation, and F2 node text editing, and the 500-node fixture verifies offscreen culling and distant-node rendering after pointer and keyboard pan.

### Snaps moved nodes to nearby alignment guides

Moving a node near another node's edge or center aligns it and displays guides during the drag. Multi-selection can align nodes by edge, center, or distribute them, and the selection menu exposes duplicate, copy, and layer-order commands.

### Persists comments and replies independently

Comments and replies persist outside board revisions, validate anchors and origins, and retain their original position when an object is removed.

### Hands selected context to the Agent queue

Selected objects and adjacent connections are delivered through the durable Agent queue with revision checks and idempotent request IDs.

### Exposes durable Whiteboard operations through MCP

The local Review MCP advertises Whiteboard list, read, create, save, version-list, and restore tools. Tool writes use the Viewer API's revision checks and validated durable store.

### Stores image assets separately and preserves history

Legacy inline images migrate on save; content-addressed assets survive reload and version restore, while missing references cannot be saved.

### Saves and imports larger image documents

The Whiteboard API extracts legacy inline images when saving or importing and preserves their bytes in separate content-addressed assets. Browser coverage checks an image follows the full pointer drag and retains its position after reload.

### Imports native Whiteboard JSON safely

Native Whiteboard imports are validated before a new durable board is created, and invalid documents cannot replace existing boards.

### Migrates Project local drafts without losing free lines

Project Whiteboard migration copies local objects and free-endpoint lines into a new durable Whiteboard while leaving the original draft available.

### Routes Project migration requests safely

The Project migration endpoint applies same-origin protection and returns a durable new board with mapped free-line endpoints.

### Keeps the board available when WASM fails

When geometry asset loading fails, the Whiteboard shows a retry path and keeps the persisted document available through its fallback interaction code.

### Embeds a copy migration control in Project whiteboards

The existing Project Whiteboard exposes a same-origin action that copies its browser-local objects and lines to a separate durable Viewer Whiteboard.

### Edits a migrated free endpoint in the browser

Project line endpoints remain selectable and draggable after migration, including reattachment to a note.

Connector route, color, width, curve offset, elbow jog, direct curve-handle movement, endpoint style, and label edits persist with the document and export valid, updated SVG geometry.

### Drags route legs and locks multi-selection
Moving a connector leg persists a valid manual route. Locking mixed or unlocked multi-selection locks every selected node, and the next action unlocks them together.

## Report evaluation corpus

Ten small tasks exercise report questions, ambiguity, missing values, and periodic data, with documented manual scoring.

[[test_data/evaluation]] contains task inputs and expected facts; six cases use public data, including documented modifications, and four use synthetic data. [[scripts/evaluate-report-corpus.mjs]] runs a fixed-block CLI smoke test and saves stage results; it does not measure Agent quality or replace manual evaluation. [[scripts/evaluate-sales-workflow.mjs]] records automated three-period CLI stage times and input hashes, separate from human review time. [[scripts/summarize-sales-evaluation.mjs]] validates six comparison rows and summarizes human-time and quality scores. [[test_data/evaluation/sales/automated-cli-baseline.json]] holds three automated CLI runs and their fact counts. [[scripts/evaluation-gold.test.mjs]] independently recomputes stored facts; [[scripts/evaluation-project.test.mjs]] exercises a two-period project report. [[scripts/evaluation-recurring.test.mjs]] checks recurring activity totals and newly entered categories using an English-field control. [[scripts/evaluate-adaptive.mjs]] records a catalog-selected technical baseline, and [[scripts/prepare-evaluation.mjs]] prepares task input bundles without answer keys. [[scripts/summarize-evaluation.mjs]] validates completed manual reviews and aggregates facts, evidence, pass counts, and revision rounds. [[test_data/evaluation/baselines/2026-11-09-facts.json]] records a manual fact audit of the catalog baseline, not an Agent evaluation.
