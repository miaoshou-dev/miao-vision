# Viewer Whiteboard implementation snapshot

This note records the implemented native Viewer Whiteboard and the remaining integration gaps.

## Source and license

The adjacent `../open-artifacts` checkout was inspected at revision `b30040e9e59effb77962a96abc68db716319765b`. The geometry sources in `crates/miao-whiteboard-geom/src/` were copied unchanged under Apache-2.0, with the upstream `LICENSE` and applicable attribution in `NOTICE`. The crate pins the upstream-compatible `wasm-bindgen = 0.2.117`, `libm = 0.2.16`, and `ryu = 1.0.23`. Native tests run offline. WASM builds require the matching Rust target and wasm-bindgen CLI and are documented in `crates/miao-whiteboard-geom/build-wasm.sh`.

## Implemented behavior

| Area | Implementation | Verification |
| --- | --- | --- |
| Viewer artifact and templates | Durable independent boards with blank, quadrant, timeline, mind-map, user-story, and service-blueprint templates | Model and store tests |
| Structured document | Version-two pages, per-page views, typed note, shape, stroke, and image payloads, semantic structures, connectors, style, timer | Zod validation, migration tests |
| Durable persistence | Atomic local index, 30 snapshots per board, optimistic revision checks, restore-as-new-version, corrupt-file preservation | Store and API tests |
| Canvas | Create/edit text, notes, shapes and containers, select/multi-select, marquee, move with nearby edge/center snapping guides, resize, rotate, duplicate, delete, drag-to-connect from objects or side handles with live target highlighting, pen, add image, pan, pinch zoom, page navigation, grid toggle | Browser E2E verifies pointer hit testing and marquee dispatch through WASM, side-handle connections, plus manual browser checks |
| Placement and controls | Shape type picker for rectangle, ellipse, diamond, and pill; drag-to-size shape placement; one-shot return to Select; labelled SVG line icons; collision-aware placement for newly created notes; selection toolbar placed by measured bounds; selected-node side connector handles; compact icon toolbar with hover labels; multi-selection edge/center alignment and distribution; duplicate, copy, and layer-order actions | Browser E2E verifies click-only creates no shape, drag creates the chosen shape, repeated notes avoid heavy overlap, side handles connect to a target, and the selection toolbar clears the selected object |
| Editing and export | Keyboard shortcuts, selection formatting, local undo/redo, autosave, history, meeting timer, SVG/PNG export | Browser E2E and API runtime syntax test |
| Geometry source | Open Artifacts Rust geometry source with license, built WASM binding, Viewer asset routes, elbow connector routing, top-element hit testing, and marquee selection | Rust tests plus browser module-load, connector, pointer-hit, and marquee E2E |
| Native board files and scale | Validated JSON import/export, Project localStorage copy migration, and 500-node/500-connection reload fixture | Browser import/export E2E; first render about 31 ms on host Chromium |

## Interaction comparison against Open Artifacts

| Reference behavior at `b30040e9e59effb77962a96abc68db716319765b` | Previous Miao implementation gap | Current correction |
| --- | --- | --- |
| `tools/arrow.ts` starts on pointer-down, previews while moving, snaps the released end to a node or leaves it free | `review-whiteboard-runtime.ts` required two clicks on nodes and had no preview or drag capture | Pointer drag preview, node hit binding, free-end fallback, live target highlighting, endpoint detachment/reattachment, straight, elbow, and curved routes with direct curve-handle and fine-offset adjustments; WASM-positioned draggable handles move valid elbow legs and save manual bends; independent start/end arrowhead or circle styles; editable labels, and a click-to-pick alternate are implemented and E2E-tested |
| `tools/place.ts` creates a 180×180 note centered on its placement point; shape defaults are modest and tool placement can hand back to Select | Miao used a 300×180 node anchored at the click's top-left and produced a fixed 160×120 shape on a canvas click | New notes are 180×180 and centered. Shapes require choosing a type and dragging to set their dimensions, then return to Select |
| `ui/Toolbar.tsx` groups tools, labels controls, and uses responsive accessible buttons and trays | Miao used one flat row of Unicode glyphs with hidden labels and no shape-kind picker | Main tools now use named groups, compact labels, SVG line icons, and a shape-kind menu. Icon proportions and the complete app shell still differ from the reference |
| `ui/SelectionBar.tsx` positions its floating actions relative to actual selection geometry and viewport | Miao clamped the toolbar using a hard-coded 460-pixel estimate | The toolbar measures its rendered size and chooses an above/below position outside the selection when space permits |
| Upstream pointer tests exercise gesture routing, side-dot actions, and arrow binding | Miao's first browser checks only asserted template-rendered connector paths, not drawing a connection; hit testing and marquee stayed in TypeScript | The browser suite now checks persisted node-to-node drag connections, side-handle connections, WASM hit testing and marquee, shape type and drag sizing, moved-node edge/center snapping, multi-node alignment, and selection menu actions |

## Boundaries and remaining work

The Viewer Whiteboard is stored independently from ReviewRuns, Specs, evidence, and render artifacts. The API request limit is 512 KiB. The editor loads the generated WASM module and uses Rust elbow routing, node hit testing, and marquee selection, with TypeScript fallback on module failure. Newly created notes search nearby positions when their default placement would cover more than 70 percent of an existing page object. Existing note placement is preserved. The performance value above records reload-to-500-node-DOM availability for one fixture. Migration preserves the source Project localStorage values and creates a separate new board. Native Agent context/revision handoff, cross-tab merge UI, full screen-reader interaction, spatial culling, and frame-by-frame drag/zoom profiling remain to be implemented. The toolbar icon geometry and shell navigation, richer selection commands and Agent integration still differ from Open Artifacts. Alignment guides currently cover axis-aligned object edges and centers. The grid currently stores visibility and snapping as the same toggle.
