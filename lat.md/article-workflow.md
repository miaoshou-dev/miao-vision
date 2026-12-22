# Article Infographic Workflow

The CLI turns normalized local Markdown or text into visual article infographics; URL fetching belongs to the calling agent.

[[packages/miao-viz-cli/src/article-infographic.ts#generateInfographicFromFile]] renders an infographic from local Markdown/text. Styles are [[packages/miao-viz-cli/src/article-infographic.ts#ARTICLE_STYLES]] (editorial, executive, minimal); formats include HTML, JSON, Markdown, PNG, and PDF. A complete InfographicSpec ([[packages/miao-viz-cli/src/article-infographic.ts#InfographicSpec]]) can be supplied for controlled compositions. The CLI intentionally does not fetch remote pages.
