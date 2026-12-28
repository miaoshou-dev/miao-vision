# Test Intent

Tests assert evidence grounding, deterministic validation, chart selection, and static artifact output rather than retired Workspace UI.

## Unit tests

Unit tests cover the analyzer, spec validation, chart catalog, instantiation, rendering, and review revisions.

Tests in [[packages/miao-viz-cli/src]] cover report validation fixes ([[packages/miao-viz-cli/src/report-validation-fixes.test.ts]]), deck behavior ([[packages/miao-viz-cli/src/deck.test.ts]]), and poster rendering ([[packages/miao-viz-cli/src/poster.test.ts]]). Review Viewer tests cover Deck text and chart revision flows, draft state, source recovery, and private publication ([[packages/miao-viz-cli/src/review/review-deck-text.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-chart.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-agent.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-draft-state.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-sources.test.ts]], [[packages/miao-viz-cli/src/review/review-deck-publication.test.ts]]).

## E2E tests

E2E specs exercise the CLI path `profile → render → static artifact checks`.

Specs under [[tests/e2e]] cover deck navigation, PDF/PNG export, poster, evidence lineage, trusted interactive reports, project reports, the review workspace ([[tests/e2e/review-workspace.spec.ts]]), and Deck chart revision candidates ([[tests/e2e/review-chart-revision.spec.ts]]). [[tests/e2e/landing.spec.ts]] checks each installation tab and its current release link. The suite intentionally does not exercise the retired SQL Workspace or Monaco editor.

## Viewer Whiteboard

Whiteboard tests cover typed semantic documents, durable snapshots, optimistic save conflicts, and safe handling of corrupt local storage.

### Creates validated semantic templates

Template initialization produces editable semantic nodes and connections, and document validation rejects dangling references.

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

Browser coverage verifies Whiteboard creation, node dragging and alignment snapping, live connector preview and target feedback, sticker hover and keyboard-focus previews, click or Enter placement, WASM hit testing, and saved history.

Browser tests also cover shape placement and sizing, note collision avoidance, selection toolbar placement, multi-selection alignment and action menus, page switching, refresh recovery, and import/export.

### Snaps moved nodes to nearby alignment guides

Moving a node near another node's edge or center aligns it and displays guides during the drag. Multi-selection can align nodes by edge, center, or distribute them, and the selection menu exposes duplicate, copy, and layer-order commands.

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

Connector route, curve offset, elbow jog, direct curve-handle movement, endpoint style, and label edits persist with the document and emit valid, updated SVG path geometry.

### Drags route legs and locks multi-selection
Moving a connector leg persists a valid manual route. Locking mixed or unlocked multi-selection locks every selected node, and the next action unlocks them together.

## Report evaluation corpus

Ten small tasks exercise report questions, ambiguity, missing values, and periodic data, with documented manual scoring.

[[test_data/evaluation]] contains task inputs and expected facts; six cases use public data, including documented modifications, and four use synthetic data. [[scripts/evaluate-report-corpus.mjs]] runs a fixed-block CLI smoke test and saves stage results; it does not measure Agent quality or replace manual evaluation. [[scripts/evaluation-gold.test.mjs]] independently recomputes stored facts; [[scripts/evaluation-project.test.mjs]] exercises a two-period project report. [[scripts/evaluation-recurring.test.mjs]] checks recurring activity totals and newly entered categories using an English-field control. [[scripts/evaluate-adaptive.mjs]] records a catalog-selected technical baseline, and [[scripts/prepare-evaluation.mjs]] prepares task input bundles without answer keys. [[scripts/summarize-evaluation.mjs]] validates completed manual reviews and aggregates facts, evidence, pass counts, and revision rounds. [[test_data/evaluation/baselines/2026-11-09-facts.json]] records a manual fact audit of the catalog baseline, not an Agent evaluation.
