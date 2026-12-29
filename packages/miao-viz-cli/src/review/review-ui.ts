import { deckChartRuntime } from './review-deck-chart-ui'
import { projectTaskRuntime } from './review-project-task-ui'
import { reportTitleRuntime } from './review-report-title-ui'
import { deckAgentRuntime } from './review-deck-agent-ui'
import { deckConflictRuntime } from './review-deck-conflict-ui'
import { deckTextDraftRuntime } from './review-deck-text-drafts'
import { deckDraftRuntime, deckDraftStyle } from './review-deck-drafts'
import { regionRuntime, regionStyle } from './review-region-ui'
import { whiteboardRuntime, whiteboardStyle } from './review-whiteboard'
import { workspaceRuntime, workspaceViewsStyle } from './review-workspace-views'
import { workspaceStyle } from './review-workspace-style'
import { conversationMarkup, conversationRuntime, conversationStyle } from './review-conversation-ui'
import { homeMarkup, homeStyle, homeRuntime } from './review-home'
import { reviewUiStyle } from './review-ui-style'
import { reviewUiMarkup } from './review-ui-markup'
import { reviewUiRuntime } from './review-ui-runtime'
import { targetRuntime } from './review-target-ui'
import { recurringMarkup, recurringRuntime, recurringStyle } from './review-recurring-ui'
import { recurringWorkspaceStyle } from './review-recurring-style'

export function reviewViewerHtml(): string {
  const liveStyle = `.version-panel{min-height:480px}.real-report{display:block;width:100%;height:440px;border:1px solid #e5e7df;border-radius:8px;background:white}.edit-preview .real-report{height:640px;margin-top:12px}.real-report.deck-preview,.edit-preview .real-report.deck-preview{height:auto;aspect-ratio:16/9;background:#141413}.empty-preview{padding:48px 20px;color:#68736e;font-size:12px;text-align:center}.version strong,.version small{overflow-wrap:anywhere}.diff-row span{overflow-wrap:anywhere}.diff-row.navigable{cursor:pointer}.diff-row.navigable:hover{background:#e2f0eb}.diff-row.navigable:focus-visible{outline:2px solid #176a69;outline-offset:2px}.target small{overflow-wrap:anywhere}.quick-guide{margin-top:18px;padding:16px 18px;background:#e4eee8;border:1px solid #b9d0c5;border-radius:12px}.quick-guide[hidden]{display:none}.guide-head{display:flex;align-items:start;justify-content:space-between;gap:12px}.guide-eyebrow{font-size:9px;font-weight:800;letter-spacing:.12em;color:#176a69}.guide-head h2{font-size:15px;margin-top:3px}.guide-close{border:0;background:transparent;color:#55736a;font-size:22px;line-height:1;padding:0 3px}.guide-paths{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:14px}.guide-path{display:flex;gap:10px;align-items:start}.guide-number{font:700 11px ui-monospace,Menlo,monospace;color:#176a69;background:#f8fbf8;border-radius:5px;padding:5px}.guide-path strong{font-size:11px}.guide-path p,.guide-note{font-size:10px;line-height:1.55;color:#526760}.guide-path p{margin-top:3px}.guide-note{margin-top:13px;padding-top:10px;border-top:1px solid #bed2c8}@media(max-width:750px){.real-report{height:360px}.edit-preview .real-report{height:470px}.real-report.deck-preview,.edit-preview .real-report.deck-preview{height:auto}.guide-paths{grid-template-columns:1fr;gap:12px}.quick-guide{padding:14px}}`
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Miao Vision Review Viewer</title><style>${reviewUiStyle}${liveStyle}${homeStyle}${conversationStyle}${workspaceStyle}${workspaceViewsStyle}${deckDraftStyle}${whiteboardStyle}${regionStyle}${recurringStyle}${recurringWorkspaceStyle}</style></head><body>${homeMarkup}${recurringMarkup}${reviewUiMarkup.replace('</aside></div></section>', conversationMarkup + '</aside></div></section>')}<script>${deckDraftRuntime}${deckTextDraftRuntime}${deckConflictRuntime}${deckAgentRuntime}${deckChartRuntime}${projectTaskRuntime}${reportTitleRuntime}${targetRuntime}${reviewUiRuntime}${homeRuntime}${conversationRuntime}${whiteboardRuntime}${workspaceRuntime}${regionRuntime}${recurringRuntime}</script></body></html>`
}
