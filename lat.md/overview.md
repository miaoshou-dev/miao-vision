# Miao Vision

Miao Vision turns local data and documents into evidence-backed, self-contained static artifacts.

## Purpose

AI-first, local-first visualization system whose primary engine is the `miao-viz` CLI in [[packages/miao-viz-cli]]. Source data stays on the machine for standard workflows — there is no required backend, account, or API key.

## Artifacts

| Artifact | Output |
| --- | --- |
| Data report | HTML, SVG, PNG, PDF |
| Data poster | HTML, PNG, single-page PDF |
| Recurring report | Versioned HTML/PDF runs |
| Presentation deck | Browser deck or 16:9 PDF |
| Article infographic | HTML, PNG, PDF, JSON, Markdown |

Posters are validated report specs with `layout.preset: poster`; recurring reports replay a verified report on new-period data. See [[report-workflow#Data Report Workflow]], [[deck-workflow#Presentation Deck Workflow]], and [[article-workflow#Article Infographic Workflow]].

## Design guarantees

- Evidence-grounded: displayed claims and metrics trace to deterministic local computations.
- Machine-readable: commands return structured `{ ok, value }` or `{ ok: false, code, message }` results.
- Local-first: standard workflows do not upload source data.
- Shareable: artifacts are self-contained, printable, and carry an explicit delivery state.
- Agent-efficient: catalog, scene, template, validation, and rendering knowledge lives in the CLI.

Optional AI story images and single-shot videos use a separately configured media workflow (Node 22+, `ai-cli`, an AI Gateway key) and are not required for core workflows.
