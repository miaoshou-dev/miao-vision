// Align the recurring workspace with the shared Viewer shell and report editor.
export const recurringWorkspaceStyle = String.raw`
#recurringPage{display:grid;grid-template-columns:224px minmax(0,1fr);padding:0;overflow:hidden;background:#111117;color:#f5f1fb;font:13px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
#recurringPage[hidden]{display:none}
#recurringPage .recurring-sidebar{height:100vh;min-width:0;overflow:auto;padding:20px 14px;background:#201e27;border-right:1px solid #3a3546}
#recurringPage .recurring-brand{display:flex;align-items:center;gap:10px;margin:1px 9px 22px;font-size:14px;font-weight:780}
#recurringPage .recurring-brand span{display:grid;place-items:center;width:31px;height:31px;border-radius:9px;background:#ad91ff;color:#211a30;font-weight:850}
#recurringPage #recurringBack{display:flex;align-items:center;width:100%;min-height:36px;padding:0 12px;text-align:left;background:#302b39;border:1px solid #4a4357;border-radius:12px;color:#f5f1fb;font-size:11px;font-weight:650}
#recurringPage .recurring-list{margin-top:28px;border:0;border-radius:0;background:transparent}
#recurringPage .recurring-list-heading{display:flex;align-items:center;justify-content:space-between;padding:0 10px 8px;color:#a39bad}
#recurringPage .recurring-list-heading h2{margin:0;font-size:10px;font-weight:780;letter-spacing:.08em}
#recurringPage .recurring-list-heading small{font-size:10px}
#recurringPage .recurring-period{width:100%;margin:3px 0;padding:10px 11px!important;border:1px solid transparent;border-radius:9px;background:transparent;color:#e9e3f0;font-size:12px;font-weight:650}
#recurringPage .recurring-period:hover{background:#302b39}
#recurringPage .recurring-period.active{background:#393143;border-color:#ad91ff80;color:#f5f1fb}
#recurringPage .recurring-period small{margin-top:4px;color:#b6afc4;font-size:10px;font-weight:400;line-height:1.5}
#recurringPage .recurring-main{display:flex;flex-direction:column;width:100%;max-width:1840px;min-width:0;height:100vh;min-height:0;margin:0 auto;padding:18px 20px 16px}
#recurringPage .recurring-page-head{flex:none;align-items:center;min-height:64px;margin:0 2px 14px}
#recurringPage .recurring-kicker{color:#ad91ff;font-size:10px;font-weight:750;letter-spacing:.08em}
#recurringPage .recurring-page-head h1{margin:4px 0 2px;font-size:20px;line-height:1.25;font-weight:650}
#recurringPage .recurring-page-head p{margin:0;color:#b6afc4;font-size:11px}
#recurringPage #recurringNewPeriod{min-height:36px;padding:0 13px;border-radius:12px;background:#ad91ff;border-color:#ad91ff;color:#211a30;font-size:11px;font-weight:700}
#recurringPage .recurring-layout{display:grid;flex:1;grid-template-columns:minmax(0,1fr) 320px;gap:0;min-height:0}
#recurringPage .recurring-canvas{min-height:0;padding:12px 18px 14px;border:1px solid #302b39;border-right:0;border-radius:14px 0 0 14px;background:#17151d}
#recurringPage .recurring-canvas-head{flex:none;padding:0 2px 10px;color:#b6afc4;font-size:11px}
#recurringPage .recurring-canvas iframe{width:100%;height:100%;min-height:0;margin:0;border-radius:11px;box-shadow:0 16px 48px #0006}
#recurringPage .recurring-canvas-actions{flex:none;gap:6px;align-self:center;margin:12px 0 0;padding:5px;border:1px solid #3a3546;border-radius:14px;background:#202020}
#recurringPage .recurring-canvas-actions button{height:34px;min-height:34px;padding:0 11px;border:0;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px;white-space:nowrap}
#recurringPage .recurring-canvas-actions button:hover:not(:disabled){background:#43384f}
#recurringPage .recurring-canvas-actions button:disabled{opacity:.4;cursor:default}
#recurringPage .recurring-info{height:100%;min-height:0;overflow:auto;padding:0;border:1px solid #302b39;border-left-color:#3a3546;border-radius:0 14px 14px 0;background:#201e27}
#recurringPage .recurring-info-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;min-height:45px;padding:0 14px;border-bottom:1px solid #3a3546;background:#201e27;font-size:13px;font-weight:700}
#recurringPage .recurring-info-content{padding:16px}
#recurringPage .recurring-info h3{margin:0 0 14px;font-size:13px;font-weight:650;line-height:1.5}
#recurringPage .recurring-info p{margin:7px 0;color:#b6afc4;font-size:11px;line-height:1.55}
#recurringPage .recurring-info h2{margin:22px 0 10px;padding-top:16px;border-top:1px solid #3a3546;font-size:11px;color:#d9d2e1}
#recurringPage .recurring-version{width:100%;margin:4px 0;padding:9px 10px;text-align:left;border:1px solid #4a4357;border-radius:8px;background:#1b1922;color:#e9e3f0;font-size:11px}
#recurringPage .recurring-version.active{border-color:#ad91ff;background:#393143}
#recurringPage button:focus-visible,#recurringComparePage button:focus-visible,#recurringComparePage select:focus-visible{outline:2px solid #ad91ff;outline-offset:2px}
#recurringPage button[hidden]{display:none!important}
#recurringComparePage{background:#111117;font:13px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
#recurringComparePage .recurring-page-head,#recurringComparePage .recurring-compare-selects,#recurringComparePage .recurring-compare-grid,#recurringComparePage .recurring-changes{width:100%;max-width:1840px;margin-left:auto;margin-right:auto}
#recurringComparePage .recurring-compare-grid>div,#recurringComparePage .recurring-changes{background:#24212b;border-color:#3a3546;box-shadow:none}
@media(max-width:1100px){#recurringPage{grid-template-columns:170px minmax(0,1fr)}#recurringPage .recurring-layout{grid-template-columns:minmax(0,1fr) 286px}}
@media(max-width:850px){#recurringPage{display:flex;flex-direction:column;overflow:auto}#recurringPage .recurring-sidebar{height:auto;overflow:visible;padding:12px 14px;border-right:0;border-bottom:1px solid #3a3546}#recurringPage .recurring-brand{display:none}#recurringPage .recurring-list{margin-top:14px}#recurringPage .recurring-list #recurringPeriods{display:flex;gap:6px;overflow:auto}#recurringPage .recurring-period{min-width:165px;width:auto;flex:0 0 165px}#recurringPage .recurring-main{height:auto;min-height:calc(100vh - 145px);padding:14px}#recurringPage .recurring-page-head{align-items:flex-start;flex-direction:row}#recurringPage .recurring-layout{grid-template-columns:1fr;gap:10px}#recurringPage .recurring-canvas{height:65vh;min-height:430px;border:1px solid #302b39;border-radius:14px}#recurringPage .recurring-info{height:auto;max-height:none;border:1px solid #302b39;border-radius:14px}#recurringPage .recurring-info-head{position:static}}
@media(max-width:520px){#recurringPage .recurring-page-head{gap:10px}#recurringPage .recurring-page-head h1{font-size:16px}#recurringPage #recurringNewPeriod{padding:0 9px;font-size:10px;white-space:nowrap}#recurringPage .recurring-canvas{padding:10px;height:60vh;min-height:380px}#recurringPage .recurring-canvas-actions{max-width:100%;overflow:auto}#recurringComparePage .recurring-compare-selects{flex-direction:column;align-items:flex-start}}
`
