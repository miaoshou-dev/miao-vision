# Review Viewer

An optional local surface for monitoring runs, comparing versions, requesting scoped revisions, and exporting versions.

`miao-viz review serve` starts the Viewer; `review mcp` starts it with a local stdio MCP integration. Render commands publish stages to the Viewer via a review URL and run id. The controlled revision flow lets reviewers select semantic modules, enter one request, confirm a revision plan, then have an agent apply an allowlisted PatchSet into a versioned child artifact. Data, evidence, provenance, and arbitrary spec paths remain protected. Implementation lives under [[packages/miao-viz-cli/src/review]].

## Viewer library and creation

The local Viewer opens a library with type and template entry points for reports, posters, decks, and project reports.

[[packages/miao-viz-cli/src/review/review-create.ts#viewerTemplates]] exposes the existing report and poster template registry plus supported data-driven deck patterns. [[packages/miao-viz-cli/src/review/review-create.ts#createViewerArtifact]] runs the existing CLI analyze, instantiate, validation, and render commands with local input paths; project reports additionally require a project configuration and reporting dates. Generated files are placed under the Viewer artifact root and the rendered run is registered in Viewer. The creation endpoint requires a same-origin loopback request. Creation errors are displayed without claiming a finished artifact.

The library lists the existing templates and recent runs; unfinished creation forms can be stored as browser-local drafts. The original comparison, revision, and title-edit views remain accessible from the library.

## Agent messages

The Viewer offers a local message queue for an Agent to read and answer in the selected artifact context.

[[packages/miao-viz-cli/src/review/review-conversation.ts#ReviewConversationStore]] persists waiting, received, replied, and explicitly failed messages with their selected targets. Client request IDs deduplicate retries; received requests can be requeued and waiting requests explicitly renotified.

[[packages/miao-viz-cli/src/review/review-host.ts#ReviewHostBindings]] persists run ownership and tracks Pi liveness. Pi notifies the owner, and MCP tools explicitly take, reply, or report failure. A received request whose owner is offline is displayed as having an unknown processing state; the user decides whether to retry it.

[[packages/miao-viz-cli/src/review/review-instance.ts#claimReviewInstance]] claims a loopback discovery port for the canonical artifact root and prevents concurrent Viewer servers from independently writing its caches. Pi starts or attaches to a shared Viewer that stays running when sessions disconnect. Multiple Pi sessions share its URL. A discovery-port collision with another service fails closed.

[[packages/miao-viz-cli/src/review/review-workflows.ts#ReviewWorkflowStore]] persists validated workflow arguments before execution, with paths resolved against the originating MCP working directory. Viewer restart restores these arguments for retry and confirmed revisions; malformed caches fail closed. Previously unrecorded workflows cannot be recovered automatically. [[packages/miao-vision-pi/extensions/runtime.test.mjs]] covers restart, retry, revision, missing inputs, and a separate caller working directory. Manual request copying and MCP retrieval remain available.

## Durable Viewer storage

Viewer state uses a per-project directory under the configured Miao Vision home so it survives ordinary system restarts.

[[packages/miao-viz-cli/src/review/review-paths.ts#reviewStoragePaths]] selects `MIAO_VISION_HOME/review/<root-hash>` or `~/.miao-vision/review/<root-hash>`. Once the Viewer has claimed the project, [[packages/miao-viz-cli/src/review/review-storage.ts#prepareReviewStorage]] validates and copies legacy temporary caches without deleting them. A migration marker prevents old temporary data from overwriting later changes. Conflicting or malformed data stops startup with paths for manual recovery.

[[packages/miao-viz-cli/src/review/review-atomic.ts#writeReviewData]] writes private atomic snapshots and keeps the previous version as `.bak`. A failed write does not commit a new in-memory state; corrupted originals are preserved for inspection. Backups may be older and are not restored automatically.
