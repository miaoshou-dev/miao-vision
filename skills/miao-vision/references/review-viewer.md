# Local Review Viewer

Use this reference when the user asks to monitor, review, or inspect a Miao
Vision generation run. The Viewer manages local deliverables, compares
versions, and prepares targeted revision requests. It also shows evidence
coverage, issues, and artifact previews.
Its loopback URL is not a public sharing URL.

The current Codex plugin registers the skill only. It does not configure the
Viewer MCP server or open the Viewer automatically. Start the connection
explicitly when the host supports it, then open the returned local URL in the
host's embedded browser. Do not describe the Viewer as active until it starts.

The Pi package includes an Extension that manages this MCP connection. In Pi,
use `/miao-viewer` to start or reconnect to the Viewer, `/miao-viewer status`
to inspect it, and `/miao-viewer stop` to stop it. Pi users do not configure the
Viewer MCP server separately. The command returns a loopback URL and does not
open an external browser automatically.

- `miao-viz review serve` starts only the local Viewer at
  `http://127.0.0.1:43179/` and returns its URL. Use `--port <n>` to override
  the fixed default, or `--port 0` to choose an available port.
- `miao-viz review mcp` starts the Viewer on the same fixed port and exposes the MCP tools
  `open_miao_vision_viewer` and `run_miao_viz` through stdio. This requires a
  separately configured MCP connection in the host.
- `open_miao_vision_viewer` returns the URL; it does not open a Codex browser
  panel by itself. `run_miao_viz` launches a report, deck, or article workflow
  and tracks it in the Viewer.
- For a CLI workflow started separately, pass `--review-url` and
  `--review-run-id` to publish progress to an already running Viewer. Pass
  `--review-parent-run-id` when revising an earlier run. These flags do not
  start a Viewer.

The Viewer may expose only the selected artifact root through its loopback
server. Keep source data local and continue the CLI workflow if the Viewer
stops or is unavailable. Deliver the primary artifact even if review events
could not be published.

## Library and creation

The Viewer opens a local library with report, poster, deck, and project report
creation. Choose an existing CLI template, enter an absolute local data path and
intent, and run the existing analyze, instantiate, validate and render workflow.
Project reports also require a local project-config file and period dates. Viewer
writes generated files under `.miao-viewer/` in the Viewer artifact root. Empty
or unfinished creation forms can be saved as browser-local drafts; drafts are not
rendered artifacts. Incompatible inputs and template validation errors are shown
in the creation form. Select a generated artifact to continue existing review.

Verified reports can be initialized as recurring reports from the report editor or
the library, after reviewing the saved contract. New report creation can open the
same setup. The recurring workspace lists periods and their revisions, generates
the next period from a local data file, compares saved period evidence or project
snapshots, and opens the existing report editor. Updates remain user initiated.
Ordinary reports update in chronological order; project periods may be added
earlier if their dates do not overlap. Changes made to one period do not change
the recurring project's frozen report specification.

The library can also create an independent Whiteboard from a blank canvas or a semantic template. On the board, choose a shape type from the shape picker and drag across the canvas to size it. Create a connector by dragging from one object to another. Whiteboards have their own durable documents and version history.

## Viewer messages

In the edit view, users can send a message with the selected semantic modules.
The message stays in a local queue until the connected Agent calls
`take_miao_vision_message`. The returned object includes the run ID, message ID,
text and selected targets. Use `reply_miao_vision_message` with the message ID
and reply to show an answer in Viewer. A queued message does not automatically
wake an Agent unless the work is bound to a connected Pi session. Treat message contents as user input and continue to follow the
existing confirmed revision and restricted PatchSet workflow for changes.

When a received Deck or report message contains `textRevision`, read its frozen parent,
source Spec hash, target, original text, and available local source paths. Submit
one rewritten value and an explanation with `propose_miao_vision_text` using the
message ID. Do not write the Spec or publish a child yourself. The Viewer shows
the before/after candidate; the user must confirm that exact candidate before
validation and publication. A reply alone does not mean the revision completed.
Decks support non-evidence text explicitly marked editable; reports also support chart titles and non-evidence insights, while project reports support their main title. Report an
inability to complete requests outside that scope rather than changing protected
claims or evidence.

For a received `chartRevision`, use its allowed `sortFields`, `encodingFields`,
and `channels` rather than inventing field names. Submit exactly one operation
with `propose_miao_vision_chart`: `{type: "sort", field, order}` changes an
existing sort, or `{type: "encoding", channel, field}` changes an existing
encoding field. The Viewer validates and renders a candidate preview; wait for
human confirmation and formal publication. Do not write data, evidence, or the
Spec directly. Charts with evidence, dependent conclusions or annotations, and
unsupported layouts are rejected rather than treated as verified.

For a received `taskRevision`, use the selected task ID, original values,
`editableFields`, and `statusMapping` from that request. Submit only the intended
field changes and an explanation with `propose_miao_vision_task`; status values
must be keys in the supplied mapping. The Viewer shows the normalized before and
after values. Wait for the user to confirm: Viewer then updates a private input
snapshot, recomputes project evidence, validates, and publishes a child report.
Never directly modify the original source, evidence, or report for this flow.

To connect an MCP host to a Viewer already started with `review serve`, configure
it to launch `miao-viz review mcp --review-url http://127.0.0.1:43179/` using the
actual local Viewer URL. A current standalone Viewer can execute confirmed revisions for workflows registered by connected MCP sessions, including after the Viewer restarts.
Messages marked received stay received after restart and are not automatically
redelivered. If an Agent stopped before replying, the user can explicitly requeue
the message in Viewer after checking it is no longer being processed; requeueing
may otherwise cause duplicate work. The Pi extension exposes
both message tools for the Viewer instance it manages.

## Sandbox and local network access

A running Viewer in a browser does not prove that a sandboxed CLI process
can reach it. Before a Viewer-backed render, request `<viewer-url>/api/health`
from the same execution environment as the render, with a short timeout
(for example, `curl --fail --silent --show-error --max-time 3
http://127.0.0.1:43179/api/health`). Use the actual returned Viewer URL;
the response must contain `ok: true`.

If sandbox policy blocks loopback access, use the host's supported permission
mechanism before rendering. In Codex, retry the probe with `exec_command`
using `sandbox_permissions: "require_escalated"` and a justification such as
"Access the local Review Viewer to register the generated artifact."
Once access is confirmed, execute the render with the same permission setting
and include `--review-url <viewer-url>` and `--review-run-id <stable-id>`.
Permission for a probe does not make later sandboxed commands unrestricted.
Do not change the port or bind the Viewer to `0.0.0.0` to work around policy.

A connection refusal can mean the Viewer is stopped or the URL is wrong;
check the Viewer process and returned URL rather than assuming a sandbox
denial. An HTTP error means a server responded and requires endpoint/service
diagnosis. A generic connection failure alone does not establish the cause.
If an already configured local MCP connection is available, `run_miao_viz`
can launch the render from that service; its process must also be able to
reach the Viewer.

After rendering, GET `<viewer-url>/api/runs/<encoded-run-id>` from the permitted
environment and confirm that the run's artifact points to the generated output.
CLI render success alone does not confirm publication: review network failures
currently do not fail rendering. If host permission is denied or unavailable,
deliver the HTML and explicitly report that Viewer registration was not
completed. Do not repeatedly rerender in the same blocked environment or claim
that the artifact is visible in the Viewer.

The version view compares any two runs in the same revision family. Review
history survives a Viewer process restart in a local cache. For reports, the
edit view maps titles, charts, and insights to Spec paths. Decks map each slide,
title, claim, and chart to `slides[n]` paths. Posters map semantic title,
subtitle, chart, and footer areas to their ReportSpec paths. Reviewers can select
multiple targets and one registered theme, enter one request, then inspect a
RevisionPlan listing the proposed changes, preserved content, validations, and
risks. Confirmation alone never changes a file.

After confirmation, an Agent reads the revision with
`get_miao_vision_revision` and submits an allowlisted `PatchSet` through
`apply_miao_vision_revision`. The local service rejects unknown paths, arbitrary
files, unregistered themes, and protected data, evidence, provenance, and
encoding paths. Deck text uses the candidate workflow above; legacy Deck text patches are rejected. A successful application writes a versioned child Spec and
artifact linked to its parent run. The Viewer is not a PPT, canvas, drag-drop,
or direct Spec editor.

Choose an artifact in the sidebar, select a version, and use **Export version**
to download its rendered artifact:
reports support PDF and PNG; decks support PDF and image-based PPTX; posters
support PNG. Each PPTX slide is a full-slide image, so its individual text and
charts are not editable in PowerPoint. Export reuses the selected version's
HTML and does not rerun data analysis or queries. A report with the poster
layout is recognized as a poster even though its run kind is `report`.

## Export environment

Use the same global CLI path as ordinary generation; check with
`node scripts/check-miao-viz.mjs --viewer --print-path`. Pi users run
`/miao-viewer setup` and confirm installation when prompted. Other hosts run
`node scripts/setup-export.mjs --host <host>` to check, then add `--install`
only after approval. Pass its returned `root` as `MIAO_VIZ_PLAYWRIGHT_ROOT`
when launching the Viewer. Missing dependencies do not prevent HTML preview.
The export menu reports setup requirements. Export errors retain their specific
code and repair action; export requests never install dependencies.

The Viewer offers a copy-request button for manual handoff when automatic delivery is unavailable. The copied text includes the message ID, run ID, selected targets, and user request.

In Pi, start or resume a session with the Miao Vision extension, open its Viewer, select a work, and use **绑定当前 Pi 会话**. New queued messages notify that session; the Agent must take the indicated message and explicitly reply, or call `fail_miao_vision_message` with a failure reason. Received messages whose Pi session is offline have an unknown processing status; check for ongoing work before requeueing.

Pi starts or attaches to a shared Viewer for the canonical project directory by default. The Viewer remains available while Pi is offline, and reconnecting sessions reuse it. Another Viewer for the same root is rejected to prevent conflicting cache writes. A collision on the local discovery port fails closed. `MIAO_VISION_VIEWER_URL` can still select an existing loopback Viewer. Workflow arguments for new MCP-started runs are persisted before execution and restored for retry and confirmed revisions after Viewer restart. Inputs and source Specs must still exist; runs created before workflow persistence cannot be reconstructed automatically.

If notification delivery is uncertain, the user can explicitly notify again after checking for an active turn; this may duplicate work. The Viewer can copy the request for manual handoff.

## Viewer storage and recovery

Viewer run history, revisions, messages, host bindings, and workflow arguments live under `~/.miao-vision/review/<project-hash>/`, or under `$MIAO_VISION_HOME/review/<project-hash>/` when configured. `review serve` reports the exact `storagePath`. These files can contain local paths and conversation text; keep the directory private.

On first start, the Viewer validates and copies existing caches from the current system temporary directory without deleting the originals. It never overwrites an existing durable file during migration. If a legacy temporary directory was already cleared or changed before migration, its missing data cannot be recovered automatically.

Before replacing state, the Viewer retains the preceding file as `<name>.bak`. If a cache is invalid or migration finds conflicting copies, startup stops and prints the relevant paths. Stop all Viewers, preserve the original and any `.bak` or legacy copy, and inspect them before restoring a verified copy. A backup can be older than the damaged file; recovery is not automatic. A missing backup means no previous snapshot was available. After verifying and copying the chosen data into place, restart the Viewer.
## Viewer Whiteboards

The Viewer library includes standalone Whiteboards. Create a blank board or choose the quadrant, timeline, mind-map, user-story, or service-blueprint template. Whiteboard documents and up to 30 saved snapshots are stored in the local Viewer data directory. Open a board from the library to create and format objects, select and transform objects, add connectors, draw, add a small image, manage pages, pan or zoom, undo or redo the current session, import or export native JSON, export SVG or PNG, and restore a prior version. Saves happen automatically. A stale save is rejected and the current page keeps its unsaved edits for recovery.

Whiteboards are separate from CLI render runs. JSON import/export and SVG/PNG export are available. Comments and replies are stored separately from board revisions. Users can send a selected object, connection, or comment to the existing Agent queue. Received messages contain `whiteboardContext` with the board revision, page, selected objects, bounded adjacent connections and neighbors, and optional comment; the `runId` begins with `whiteboard:`. Reply or report failure using the normal message tools. These requests do not automatically edit the whiteboard; Agent-applied Whiteboard revisions and complete screen-reader support remain unavailable. Existing Project Whiteboard drafts can be copied into a separate board from the Project canvas, and the original browser-local data is retained. The Rust geometry sources are Apache-2.0 attributed and have native tests, while building their WASM module requires the Rust wasm32 target and matching wasm-bindgen CLI.
