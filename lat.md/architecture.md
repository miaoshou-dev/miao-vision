# Architecture

The CLI owns all generation, validation, profiling, catalog, and rendering logic; the web app is a thin distribution surface.

## Package boundaries

- [[packages/miao-viz-cli]] — primary engine: data loading/profiling, analyze context, spec validation, chart catalog, and static rendering.
- [[apps/web]] — Svelte 5 landing, preview, install, and distribution app; it does not own generation logic.
- [[packages/shared]] — type/schema-focused shared packages.
- [[skills/miao-vision]] — agent skill describing CLI workflows and agent behavior.

CLI code must not import browser-only app code; web app code must not own report/deck/article generation. `packages/miao-vision-pi` (a Pi extension) is excluded from the npm workspaces.

## CLI entry and command groups

The entrypoint is [[packages/miao-viz-cli/src/cli.ts#main]]. Command groups:

| Group | Commands |
| --- | --- |
| `data` | `profile`, `query`, `analyze` |
| `spec` | `validate`, `catalog`, `block`, `template`, `scene`, `summary`, `diff`, `inspect`, `interaction` |
| `deck` | `analyze`, `instantiate`, `validate` |
| `render` | `report`, `deck`, `article` |
| `report` | `init`, `update`, `info`, `history`, `clean` |
| `artifact` | `plan`, `instantiate`, `validate`, `memory` |
| `review` | `serve`, `mcp` |
| `diagnose` | environment/export diagnostics |

## Machine-readable contract

Every command returns `{ ok: true, value }` on success or `{ ok: false, code, message, ... }` on failure ([[packages/miao-viz-cli/src/types.ts#AgentResult]]). Validation failures include structured errors and JSON Patch hints instead of prose-only messages.

## Source-size rule

Non-test `.ts`/`.svelte` files must stay under 500 lines (`npm run check:size`); files over 400 lines are warnings. Large modules are split by responsibility rather than extended.
