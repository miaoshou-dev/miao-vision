# AGENTS.md

This file provides guidance to Codex and other coding agents when working in this repository.

## Project Overview

Miao Vision is an AI-first, local-first static visualization system. The primary engine is the `miao-viz` CLI in `packages/miao-viz-cli`, which turns local files into shareable HTML artifacts.

Primary outputs:

- Data reports with KPI cards, charts, tables, and evidence-backed insights.
- Browser decks with keyboard navigation and print/PDF support.
- Article infographics from normalized local Markdown or text.

The web app is a lightweight landing, preview, packaging, and distribution surface. It is not the main SQL workspace, and it should not own report/deck/article generation logic.

## Current Repository Shape

```text
packages/miao-viz-cli/       Primary CLI implementation, specs, validation, and renderers
skills/miao-vision/          Source skill, references, and install docs
packages/shared/             Shared type packages
apps/web/                    Svelte landing/distribution app
docs/                        Product, architecture, and implementation plans
tests/                       E2E tests and helpers
test_data/                   CLI and renderer fixtures
videos/miaoshou-promo/       Standalone HyperFrames promo video project
```

Do not edit generated output as source. In particular, avoid source edits under `packages/miao-viz-cli/dist/` and `apps/web/dist/`.

## Development Commands

```bash
npm run dev                # Start the web app dev server
npm run build              # Build the web app and public skill copy
npm run build:cli          # Bundle packages/miao-viz-cli
npm run miao-viz -- ...    # Run the local CLI wrapper
npm run test:run           # Run Vitest once
npm run check              # Svelte/TypeScript checks for the web app
npm run check:size         # Enforce source file size limits
npm run test:e2e           # Playwright E2E tests
npm run pack:skill         # Package the Miao Vision skill
```

For CLI development, prefer `npm run miao-viz -- <command>` so the local wrapper exercises the repository version.

## Primary Workflows

### Data Report

Use the deterministic CLI pipeline for report generation and for testing report-related code changes:

```bash
npm run miao-viz -- data analyze /path/to/data.csv \
  --intent "user intent" \
  --output /tmp/miao-vision/context.json

npm run miao-viz -- data profile /path/to/data.csv \
  > /tmp/miao-vision/profile.json

npm run miao-viz -- spec block instantiate <block-id> \
  --context /tmp/miao-vision/context.json \
  --output /tmp/miao-vision/report.yaml

npm run miao-viz -- spec validate \
  --spec /tmp/miao-vision/report.yaml \
  --profile /tmp/miao-vision/profile.json \
  --context /tmp/miao-vision/context.json \
  --verify

npm run miao-viz -- render report \
  --input /path/to/data.csv \
  --spec /tmp/miao-vision/report.yaml \
  --context /tmp/miao-vision/context.json \
  --output /tmp/miao-vision/report.html
```

When changing evidence, validation, chart selection, or rendering behavior, test the full `analyze -> instantiate/spec -> validate -> render` path.

### Article Infographic

Agents fetch URLs and normalize article content themselves. The CLI accepts local Markdown/text only:

```bash
npm run miao-viz -- render article /tmp/miao-vision/article.md \
  --style editorial \
  --format html \
  --output /tmp/miao-vision/article-infographic.html
```

### Browser Deck

Use `miao-viz render deck` for presentation artifacts:

```bash
npm run miao-viz -- render deck \
  --input /path/to/data.csv \
  --spec /path/to/deck.yaml \
  --output /tmp/miao-vision/deck.html
```

Deck validation should keep returning structured field and spec repair information.

## CLI Architecture

The CLI source is in `packages/miao-viz-cli/src/`.

Core responsibilities:

- Data loading/profiling: `data-loader.ts`, `data-profiler.ts`, `data-query.ts`, `data-transform.ts`.
- Analyze context and evidence: `analyzer.ts`, `context-schema.ts`.
- Public contracts and schemas: `types.ts`, `spec-schema.ts`.
- Spec validation and patch hints: `spec-validator.ts`, `patch-hints.ts`, `directive-resolver.ts`.
- Chart catalog rules: `chart-catalog.ts`.
- Block instantiate workflow: `report-block-registry.ts`, `cli-block.ts`.
- Static report rendering: `html-export.ts`, `svg-renderer.ts`, `themes/`.
- Deck rendering: `deck-types.ts`, `deck-schema.ts`, `deck-validator.ts`, `deck-layouts.ts`, `deck-renderer.ts`.
- Article infographic rendering: `article-infographic.ts`, `article-html.ts`.
- CLI entrypoint and command utilities: `cli.ts`, `cli-utils.ts`, `cli-help.ts`.

CLI commands should preserve structured, machine-readable output using the existing result style:

```ts
{ ok: true, value: ... }
{ ok: false, code: string, message: string, ... }
```

For evidence-related work, do not degrade machine-readable `ok/value` responses, structured errors, evidence ids, `$evidence:` path validation, or patch-hint behavior.

## Agent Skill Architecture

The source skill lives at:

```text
skills/miao-vision/SKILL.md
```

Skill references live under:

```text
skills/miao-vision/references/
```

Packaged or copied skill files, including `apps/web/public/SKILL.md` and `apps/web/dist/SKILL.md`, are not the primary source of truth. Update the source skill and use the existing build/pack flow to refresh generated copies when needed.

Skill docs should describe CLI workflows and agent behavior. They should not duplicate renderer internals or become a second implementation spec for CLI logic.

## Web App Scope

The Svelte app in `apps/web/` supports the website, install/distribution flow, and public assets. Keep generation, validation, profiling, catalog, and rendering logic in `packages/miao-viz-cli`.

Use normal Svelte 5 patterns in `apps/web/src`. Do not import browser-only app modules into CLI code.

## Dependency Boundaries

- CLI code must not depend on browser-only Svelte app code.
- Web app code should not own CLI/product generation logic.
- `packages/shared/` should remain type/schema focused.
- Skill docs should describe workflows rather than duplicate CLI internals.
- Generated and dist files should not be edited as source.
- `videos/miaoshou-promo/` is a standalone HyperFrames project and should stay separate from main CLI architecture.

## Testing Expectations

For documentation-only changes:

```bash
npm run check:size
```

For CLI behavior changes:

```bash
npm run test:run
npm run build:cli
```

For web app changes:

```bash
npm run check
npm run build
```

For deck/browser behavior changes:

```bash
npm run test:e2e
```

For report generation changes, include a workflow-level smoke test that covers `data analyze`, spec block instantiate or spec authoring, `spec validate --context --verify`, and `render report`.

## Code Quality Rules

- Keep non-test `.ts` and `.svelte` files under 500 lines. `npm run check:size` fails over the limit.
- Files over 400 lines are warnings; avoid pushing them closer to the hard limit.
- Split large CLI modules by responsibility instead of extending oversized files.
- Prefer existing schemas, parsers, and structured APIs over ad hoc string manipulation.
- Keep CLI output stable and machine-readable.
- Add focused tests for changes to CLI behavior, schemas, validation, rendering, deck generation, article generation, or skill workflow assumptions.

## Common Pitfalls

- Do not revive old SQL Workspace, Monaco, DuckDB-WASM OPFS, or plugin-heavy browser architecture assumptions in root guidance.
- Do not add URL fetching to the CLI article command; agents should fetch and normalize web content before calling the CLI.
- Do not invent metrics in generated reports. Use `context.evidence`, `$evidence:` directives, and `metricCandidates`.
- Do not use blocked chart types from `context.catalog.blockedCharts`.
- Do not edit packaged skill copies without also updating the source skill.
- Do not treat the web app as the owner of report/deck/article generation.

## Current Priorities

- Improve reliability of `miao-viz data analyze -> spec instantiate -> spec validate -> render report`.
- Keep report insights evidence-grounded and machine-verifiable.
- Move deterministic chart, block, template, and validation knowledge into the CLI to reduce agent token cost.
- Preserve local-first operation: no backend, no data upload, no required API key.
- Keep generated artifacts self-contained and easy to share.

%% lat:begin %%
# Before starting work

Use Lat's knowledge graph to ground each task before changing code.

- Run `lat search` to find sections relevant to your task. Read them to understand the design intent before writing code.

# Post-task checklist (REQUIRED — do not skip)

After EVERY task, before responding to the user:

- [ ] Update `lat.md/` if you added or changed meaningful implemented functionality, architecture, tests, or behavior. Keep it a focused snapshot of the current implemented state, not a journal/changelog. Plans may be drafted in `lat.md/` alongside implementation, with the intent that by commit time they describe what was implemented. Otherwise, keep proposals, hypothetical designs, and future work outside `lat.md/` unless the user explicitly requests them there.
- [ ] Run `lat check` — all validations must pass
- [ ] Do not skip these steps. Do not consider your task done until both are complete.

---

# What is lat.md?

Lat.md is the project's structured knowledge graph for architecture, design decisions, behavior, and tests.

The graph lives in `lat.md/` as cross-linked Markdown describing **what** the project does and **why**. Use it to ground work in actual architecture, and keep it a focused snapshot of the current implemented state rather than a journal or changelog.

Project-specific lat documentation belongs in `lat.md/`. Do not modify this generated instruction file or a generated `lat-md` `SKILL.md` to record project guidance: both are owned by lat tooling and may be replaced by a later `lat init`.

# Commands

Use these commands to navigate and validate the project knowledge graph.

```bash
lat locate "Section Name"      # find a section by name (exact, fuzzy)
lat refs "file#Section"        # find what references a section
lat search "natural language"  # semantic search across all sections
lat external show <handle>      # inspect a pinned external source before cloning it
lat check                      # run full graph and documentation validation
```

Run `lat --help` when in doubt about available commands or options.

If `lat search` fails because no API key is configured, explain to the user that semantic search requires a key provided via `LAT_LLM_KEY` (direct value), `LAT_LLM_KEY_FILE` (path to key file), or `LAT_LLM_KEY_HELPER` (command that prints the key). Supported key prefixes: `sk-...` (OpenAI) or `vck_...` (Vercel). If the user doesn't want to set it up, use `lat locate` for direct lookups instead.

# Syntax primer

Lat uses stable section ids, wiki links, source links, and code references to connect documentation with implementation.

- **Section ids**: `lat.md/path/to/file#Heading#SubHeading` — full form uses project-root-relative path (e.g. `lat.md/tests/search#RAG Replay Tests`). Short form uses bare file name when unique (e.g. `search#RAG Replay Tests`, `cli#search#Indexing`).
- **Wiki links**: `[[target]]` or `[[target|alias]]` — cross-references between sections. Can also reference repository paths or source code: `[[schema.sql]]`, `[[src/components]]`, `[[src/foo.ts#myFunction]]`.
- **Link specificity**: When documenting implemented behavior, prefer the narrowest relevant source-symbol link over a whole-file link. Use whole-file or directory links when discussing the module or resource as a whole, or when no supported symbol represents the target. If prose names a symbol, link that symbol directly.
- **Repository path links**: Wiki links without a `#` fragment may target any existing file or directory inside the project. Unsupported formats validate but cannot be opened by Lat; fragments require a `lat.md/` section or supported source file.
- **Source code links**: Wiki links in `lat.md/` files can reference functions, classes, constants, and methods in supported source files. Use the full path: `[[src/config.ts#getConfigDir]]`, `[[src/server.ts#App#listen]]` (class method), `[[lib/utils.py#parse_args]]`, `[[src/lib.rs#Greeter#greet]]` (Rust impl method), `[[src/app.go#Greeter#Greet]]` (Go method), `[[src/app.h#Greeter]]` (C struct). When prose names an implementation symbol or a behavior governed by one, link the symbol instead of using a bare code span or copying its literal value. Prefer `[[src/config.ts#DEFAULT_TIMEOUT]]` (or an aliased form) over a bare identifier or copied value. `lat check` validates these exist.
- **Code refs**: `// @lat: [[section-id]]` (JS/TS/Rust/Go/C/PHP) or `# @lat: [[section-id]]` (Python/PHP) — ties source code to concepts

# Diagrams

Default to prose. Reserve Mermaid diagrams for concepts involving more than seven interacting subjects (such as components, states, or stages) with complex sequencing, branching, or dependencies that prose alone makes hard to follow.

The subject count alone does not justify a diagram; omit diagrams for simple sequences or relationships that a short paragraph or list explains clearly. A diagram should give users and later agents an overview of the interactions.

Keep each diagram focused on one process, use readable labels, and explain the important decisions in surrounding prose with precise source-symbol links. Prefer a small overview or several focused diagrams over one dense diagram. Use fenced `mermaid` blocks and run `lat check` to validate syntax and readability.

# Test specs

Key tests can be described as sections in `lat.md/` files (e.g. `tests.md`). Add frontmatter to require that every leaf section is referenced by a `// @lat:` or `# @lat:` comment in test code:

```markdown
---
lat:
  require-code-mention: true
---
# Tests

Authentication and authorization test specifications.

## User login

Verify credential validation and error handling for the login endpoint.

### Rejects expired tokens
Tokens past their expiry timestamp are rejected with 401, even if otherwise valid.

### Handles missing password
Login request without a password field returns 400 with a descriptive error.
```

Every section MUST have a description — at least one sentence explaining what the test verifies and why. Empty sections with just a heading are not acceptable. (This is a specific case of the general leading paragraph rule below.)

Each test in code should reference its spec with exactly one comment placed next to the relevant test — not at the top of the file:

```python
# @lat: [[tests#User login#Rejects expired tokens]]
def test_rejects_expired_tokens():
    ...

# @lat: [[tests#User login#Handles missing password]]
def test_handles_missing_password():
    ...
```

Do not duplicate refs. One `@lat:` comment per spec section, placed at the test that covers it. `lat check` will flag any spec section not covered by a code reference, and any code reference pointing to a nonexistent section.

# Section structure

Concise opening paragraphs give every section a stable overview for validation and discovery.

Every section in `lat.md/` **must** have a leading paragraph — at least one sentence immediately after the heading, before any child headings or other block content. The first paragraph must be ≤250 characters (excluding `[[wiki link]]` content). This paragraph serves as the section's overview and is used in search results, command output, and RAG context — keeping it concise guarantees the section's essence is always captured.

```markdown
# Good Section

Brief overview of what this section documents and why it matters.

More detail can go in subsequent paragraphs, code blocks, or lists.

## Child heading

Details about this child topic.
```

```markdown
# Bad Section

## Child heading

Details about this child topic.
```

The second example is invalid because `Bad Section` has no leading paragraph. `lat check` validates this rule and reports errors for missing or overly long leading paragraphs.
%% lat:end %%
