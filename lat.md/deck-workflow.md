# Presentation Deck Workflow

Decks are data-driven, document-driven, or hybrid; Markdown/text is analyzed into a DeckContext, with optional `--data` adding evidence for hybrid decks.

[[packages/miao-viz-cli/src/deck-content-analyzer.ts#analyzeDeckDocument]] converts local Markdown/text into a DeckContext; [[packages/miao-viz-cli/src/deck-content-analyzer.ts#analyzeHybridDeckDocument]] adds structured data. [[packages/miao-viz-cli/src/deck-knowledge-registry.ts#instantiateDeck]] produces a DeckSpec for deterministic intents (executive-brief, business-review, topic-explainer, project-update, proposal). [[packages/miao-viz-cli/src/deck-validator.ts#validateDeckFields]] validates the spec against the profile, and [[packages/miao-viz-cli/src/deck-renderer.ts#renderDeckHtml]] renders browser decks with keyboard navigation and 16:9 PDF export (one slide per page). Deck validation returns structured field and spec repair information.
