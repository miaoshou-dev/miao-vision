// Shared workspace layout for report, poster, deck and project artifacts.
export const workspaceStyle = `
.app{--canvas:#181c1a;--nav:#202522;--paper:#252b27;--panel:#303a33;--ink:#e7eee8;--muted:#9baaa0;--line:#39453d;--teal:#a4d9b6;--teal-dark:#a4d9b6;--teal-soft:#314a3a;--green:#b6dfc1;grid-template-columns:224px minmax(0,1fr);background:var(--canvas);color:var(--ink)}
.app .sidebar{position:sticky;top:0;height:100vh;overflow:auto;padding:20px 14px;gap:20px;border-color:var(--line)}
.app .brand{order:-2}.app .back-home{order:-1;margin:0;background:#303a33;color:var(--ink);border-color:#465149;text-align:left}.app .mark{background:#a4d9b6;color:#183b28}.app .side-section-label{color:#8d9b91}.app .project,.app .version.selected{background:#303a33}.app .project select{background:#202522;color:var(--ink);border-color:#465149}.app .version:hover{background:#303a33}.app .version .node{background:#202522}.app .version.selected .node{background:#a4d9b6}.app .aside-foot{border-color:var(--line)}
.workspace-outline{min-width:0}.outline-item{display:block;width:100%;padding:10px 11px;text-align:left;color:#b8c5bb;background:transparent;border:0;border-radius:7px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.outline-item:hover,.outline-item.active{background:#35443a;color:#e5f5e9}.workspace-label{color:#a4d9b6;font-size:10px;font-weight:700;letter-spacing:.1em;margin-bottom:10px}
.app .main{padding:24px 28px 40px}.app .top h1{font:650 22px/1.2 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;letter-spacing:-.02em}.app .top p{color:var(--muted)}.app .ghost{background:#303a33;color:var(--ink);border-color:#465149}.app .pill{background:#314a3a}.app .tabs{margin-top:23px;border-color:var(--line)}.app .tab{color:#a2b0a6}.app .tab.active{color:#e8f4eb}.app .tab.active:after{background:#a4d9b6}.app .quick-guide{background:#26392d;border-color:#465c4b}.app .guide-head h2,.app .guide-path strong{color:var(--ink)}.app .guide-path p,.app .guide-note{color:#b6c8ba}.app .guide-number{background:#394d3e;color:#c0e7ca}
.app .edit-layout{grid-template-columns:minmax(0,1fr) 330px;gap:16px}.app .edit-preview{background:#303631;padding:22px;min-height:calc(100vh - 210px)}.app .edit-panel{background:#222824;border:1px solid #37423a;padding:20px;align-self:start}.app .edit-preview .real-report{height:calc(100vh - 300px);min-height:540px;border:0;box-shadow:0 8px 24px #0004;background:#fff}.app[data-kind="deck"] .edit-preview .real-report{height:auto;min-height:0;aspect-ratio:16/9}.app .target{background:#1c221e;color:#e4ede6;border-color:#435046}.app .target.active{background:#354c3c;border-color:#8ab998}.app .target small,.app .hint,.app .section-sub{color:#a2b0a6}.app .chip{background:#1c221e;color:#dce7de;border-color:#465149}.app .chip.active{background:#354c3c;color:#d0f0db;border-color:#83ae90}.app .prompt,.app .conversation textarea{background:#1c221e;color:#e8f1e9;border-color:#465149}.app .primary{background:#a4d9b6;color:#173927}.app .primary:hover{background:#bce8c9}.app .conversation-message{background:#303a33}.app .conversation-head span{color:#c4e8cd}.app .conversation-note,.app .conversation label{color:#a2b0a6}.app .export-menu{background:#252b27}.app .export-menu button{color:#e7eee8}.app .export-menu button:hover{background:#354c3c}
.app .summary,.app .version-panel,.app .diff-list{background:#252b27}.app .pick{background:#303a33}.app .pick select{color:#e7eee8}.app .diff-row .after{color:#e7eee8}.app .signal span,.app .swap{background:#303a33;color:#cde7d3}.app .diff-row.navigable:hover{background:#354c3c}
.deck-stage-tools{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-bottom:16px;color:#a7b5aa;font-size:12px}.deck-stage-tools[hidden]{display:none}.deck-stage-tools button{width:34px;height:34px;border:1px solid #465149;border-radius:8px;background:#252b27;color:#e7eee8;font-size:22px}.deck-stage-tools button:disabled{opacity:.4}.deck-stage-note{margin-left:8px}.app[data-kind="deck"] .edit-preview{background:#141615;display:flex;flex-direction:column;justify-content:center}.app[data-kind="deck"] .edit-preview .real-report{margin:auto 0}.app[data-kind="deck"] .edit-panel{border-radius:8px}.app[data-kind="deck"] .outline-item{padding:9px;background:#252a26}.app[data-kind="deck"] .outline-item.active{outline:2px solid #88c49b}.app[data-kind="deck"] .workspace-outline{max-height:55vh;overflow:auto}@media(max-width:1100px){.app{grid-template-columns:190px minmax(0,1fr)}.app .edit-layout{grid-template-columns:1fr}.app .edit-panel{order:0}.app .edit-preview{min-height:0}}
/* Deck uses a dedicated editor shell inside the Viewer, while other artifact types keep the review layout. */
.app[data-kind="deck"]{height:100vh;min-height:0;grid-template-columns:204px minmax(0,1fr);overflow:hidden}
.app[data-kind="deck"]>.sidebar{height:100vh;min-height:0;position:relative;padding:18px 14px;background:var(--nav);gap:0}
.app[data-kind="deck"]>.sidebar>*:not(.workspace-outline){display:none}
.app[data-kind="deck"] .workspace-outline{display:flex;flex-direction:column;max-height:none;height:100%;min-height:0;overflow:hidden}
.app[data-kind="deck"] #outlineHeading{padding:3px 4px 14px;color:var(--ink);font-size:13px;letter-spacing:0;text-transform:none}
.app[data-kind="deck"] #outlineList{min-height:0;overflow:auto;padding:2px 4px 12px}
.app[data-kind="deck"] .deck-order{position:relative;align-items:flex-start;gap:0;margin:0 0 12px;padding:0 0 0 28px}
.app[data-kind="deck"] .deck-order>.outline-item{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:7px;padding:5px;background:transparent;border:1px solid transparent;border-radius:9px;white-space:normal}
.app[data-kind="deck"] .deck-order>.outline-item:before{content:counter(deck-slide);counter-increment:deck-slide;position:absolute;right:calc(100% + 8px);top:15px;color:#a2b0a6;font-size:12px}
.app[data-kind="deck"] #outlineList{counter-reset:deck-slide}
.app[data-kind="deck"] .deck-order>.outline-item.active{background:#303a33;border-color:#59665c;outline:0;box-shadow:0 0 0 2px #77a5df}
.app[data-kind="deck"] .deck-order>.outline-item>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#bdc8bf;font-size:11px;line-height:1.4;padding:0 3px 2px}
.app[data-kind="deck"] .slide-thumbnail{display:block;width:100%;height:auto;aspect-ratio:16/9;pointer-events:none;background:#1b201c;border:1px solid #4b554d;border-radius:6px}
.app[data-kind="deck"] .deck-order>button[aria-label]{position:absolute;z-index:1;right:7px;bottom:8px;width:26px;height:25px;padding:0;border:1px solid #556158;border-radius:6px;background:#202522;color:var(--ink);opacity:0;transition:opacity .15s ease}
.app[data-kind="deck"] .deck-order:hover>button[aria-label],.app[data-kind="deck"] .deck-order:focus-within>button[aria-label]{opacity:1}
.app[data-kind="deck"] .deck-order>button[aria-label]:disabled{display:none}
.app[data-kind="deck"] #deckDraftControls{display:flex;align-items:flex-start;flex-direction:column;gap:7px;padding:0 4px 12px;border-bottom:1px solid var(--line);margin-bottom:10px}
.app[data-kind="deck"] .deck-draft-toolbar>button{min-height:32px;padding:0 10px;background:#303a33;border:1px solid #465149;border-radius:7px;color:var(--ink);font-size:11px}
.app[data-kind="deck"] .deck-draft-label{font-size:10px;line-height:1.45;color:var(--muted)}
.app[data-kind="deck"]>.main{height:100vh;min-height:0;padding:0;display:grid;grid-template-rows:minmax(0,1fr);overflow:hidden}
.app[data-kind="deck"]>.main>.top,.app[data-kind="deck"]>.main>.quick-guide,.app[data-kind="deck"]>.main>.tabs{display:none}
.app[data-kind="deck"] #edit.screen.active{min-height:0;height:100%;overflow:hidden}
.app[data-kind="deck"] .edit-layout{height:100%;min-height:0;margin:0;grid-template-columns:minmax(0,1fr) 295px;gap:0}
.app[data-kind="deck"] .edit-preview{position:relative;height:100%;min-height:0;padding:0 22px 18px;border-radius:0;background:#141615;box-shadow:none;overflow:hidden;justify-content:center}
.app[data-kind="deck"] .region-tools{display:none}
.app[data-kind="deck"] .region-tools button{min-height:34px;padding:0 12px;font-size:11px}
.app[data-kind="deck"] .workspace-label,.app[data-kind="deck"] #artifactWorkspace>.section-title,.app[data-kind="deck"] #selectHint,.app[data-kind="deck"] #artifactWorkspace>.hint{display:none}
.app[data-kind="deck"] .deck-stage-tools{position:absolute;z-index:6;left:50%;bottom:20px;transform:translateX(-50%);display:flex;align-items:center;gap:4px;flex:none;width:max-content;max-width:calc(100% - 24px);margin:0;padding:5px;border:1px solid #333;border-radius:14px;background:#202020;box-shadow:0 6px 20px #0006;white-space:nowrap}
.app[data-kind="deck"] .deck-stage-tools[hidden]{display:none}
.app[data-kind="deck"] .deck-stage-tools button{display:grid;place-items:center;flex:none;width:34px;height:34px;padding:0;border:0;border-radius:8px;background:transparent;color:#e6e6e6;font-size:22px;line-height:1;cursor:pointer}
.app[data-kind="deck"] .deck-stage-tools button:hover:not(:disabled){background:#343434}
.app[data-kind="deck"] .deck-stage-tools button:disabled{opacity:.3;cursor:default}
.app[data-kind="deck"] #deckPageCount{padding:0 5px;color:#b6b6b6;font-size:12px;font-variant-numeric:tabular-nums}
.app[data-kind="deck"] .deck-save-state{padding:0 7px;color:#9eaaa1;font-size:11px;white-space:nowrap}.app[data-kind="deck"] .deck-save-state[data-state="dirty"]{color:#edc477}.app[data-kind="deck"] .deck-save-state[data-state="saving"]{color:#a8cbfa}.app[data-kind="deck"] .deck-save-state[data-state="error"]{color:#f2a29c}
.app[data-kind="deck"] .deck-stage-note{display:none}
.app[data-kind="deck"] .deck-tool-divider{width:1px;height:22px;margin:0 4px;background:#3b3b3b}
.app[data-kind="deck"] .deck-stage-tools .deck-comment-toggle{display:grid;place-items:center;flex:none;width:34px;height:34px;border:0;border-radius:8px;background:transparent;color:#d6ddd7;cursor:pointer}.app[data-kind="deck"] .deck-stage-tools .deck-comment-toggle:hover{background:#343434}
.app[data-kind="deck"] .deck-stage-tools .deck-comment-toggle svg{width:20px;height:20px}
.app[data-kind="deck"] .deck-stage-tools .deck-save-cover{width:auto;height:34px;padding:0 12px;background:#a6dabb;color:#173b29;font-size:12px;font-weight:600}
.app[data-kind="deck"] .deck-stage-tools .deck-save-cover:hover:not(:disabled){background:#b8e8cb}
.app[data-kind="deck"] .deck-stage-tools .export-control{position:relative;flex:none}
.app[data-kind="deck"] .deck-stage-tools #exportToggle{width:auto;height:34px;padding:0 10px;background:#303030;color:#ddd;font-size:12px;font-weight:500}
.app[data-kind="deck"] .deck-stage-tools .export-menu{top:auto;bottom:calc(100% + 10px);right:0}
.app[data-kind="deck"] .deck-stage-tools .export-menu button{display:block;width:100%;height:auto;min-height:36px;padding:8px 12px;text-align:left;font-size:12px}
.app[data-kind="deck"] .deck-stage-tools .deck-ask-agent{width:auto;height:34px;margin-left:4px;padding:0 13px;border-radius:9px;background:#303030;color:#ddd;font-size:13px;font-weight:500}
.app[data-kind="deck"] .deck-stage-tools .deck-ask-agent:hover{background:#3a3a3a;color:#fff}
 .app[data-kind="deck"] .region-panel{display:block;position:relative;z-index:2;width:auto;max-height:min(30vh,280px);overflow:auto;margin:8px 12px;padding:12px;background:#222;border:1px solid #3b3b3b;border-radius:10px;box-shadow:0 8px 22px #0005;color:#ececec}
.app[data-kind="deck"] .region-panel[hidden]{display:none}
.app[data-kind="deck"] .region-tools{display:none!important}
.app[data-kind="deck"] .region-panel .region-note{margin:0 0 9px;color:#aaa;font-size:11px;line-height:1.5;overflow-wrap:anywhere}
.app[data-kind="deck"] .region-panel textarea{display:block;min-height:64px;resize:vertical;background:#2d2d2d;border:1px solid #454545;border-radius:8px;color:#eee;font:13px/1.5 inherit;padding:9px}
.app[data-kind="deck"] .region-panel button{min-height:32px;margin:9px 6px 0 0;border-radius:7px;padding:0 10px;font-size:11px}
.app[data-kind="deck"] .region-panel .ghost{background:#303030;border-color:#454545;color:#ddd}
.app[data-kind="deck"] .region-panel .primary{background:#a6dabb;color:#173b29}
.app[data-kind="deck"] .region-item{background:#303030;color:#ddd}
.app[data-kind="deck"] .region-list:empty{display:none}
.app[data-kind="deck"] #editReport{width:100%;min-height:0;display:flex;align-items:center;justify-content:center;flex:1}
.app[data-kind="deck"] #editReport[hidden]{display:none}
.app[data-kind="deck"] .edit-preview .real-report{width:min(100%,1120px);height:auto;max-height:100%;aspect-ratio:16/9;flex:none;margin:0;border:0;border-radius:10px;box-shadow:0 16px 48px #0007}
.app[data-kind="deck"] .edit-panel{height:100%;min-height:0;overflow:auto;padding:0;background:#202522;border:0;border-left:1px solid #39453d;border-radius:0;box-shadow:none}
.app[data-kind="deck"] .edit-panel>.section-title,.app[data-kind="deck"] .edit-panel>.section-sub{display:none}
.app[data-kind="deck"] .edit-panel:before{content:"属性";display:block;padding:17px 16px 14px;border-bottom:1px solid var(--line);font-size:13px;font-weight:700;color:var(--ink)}
.app[data-kind="deck"] .edit-panel>.group{margin:0;padding:17px 16px;border-bottom:1px solid var(--line)}
.app[data-kind="deck"] .edit-panel>.group:not(#deckPageProperties):not(#deckDraftEdit):not(:has(#deckDraftEdit)):not(:has(#prompt)){display:none}
.app[data-kind="deck"] .edit-panel>.group:not(#deckPageProperties):not(#deckDraftEdit):not(:has(#deckDraftEdit)):not(:has(#prompt)):has(#targets){display:block;padding-bottom:12px}
.app[data-kind="deck"] .edit-panel>.group:has(#targets) .group-label{margin-bottom:7px}
.app[data-kind="deck"] #targets{display:grid;gap:5px;max-height:34vh;overflow:auto}
.app[data-kind="deck"] #targets .target{margin:0;padding:8px 9px;border-radius:7px}
.app[data-kind="deck"] #targets .target[hidden]{display:none}
.app[data-kind="deck"] #targets .target b{font-size:11px}
.app[data-kind="deck"] #targets .target small{font-size:9px}
.app[data-kind="deck"] .edit-panel>.group:has(#prompt){display:none}
.app[data-kind="deck"].deck-agent-open .edit-panel>#deckDraftEdit{display:none!important}
.app[data-kind="deck"].deck-agent-open .edit-panel:before{content:"与 Agent 对话"}
.app[data-kind="deck"].deck-agent-open .edit-panel>.group:has(#targets),.app[data-kind="deck"].deck-agent-open .edit-panel>#deckDraftEdit,.app[data-kind="deck"].deck-agent-open .edit-panel>#deckPageProperties{display:none!important}
.app[data-kind="deck"].deck-comment-open .edit-panel>.conversation{display:none}
.app[data-kind="deck"]:not(.deck-agent-open) .edit-panel>.conversation{display:none}
.app[data-kind="deck"] .edit-panel #deckPageProperties{padding-top:17px}
.app[data-kind="deck"] .edit-panel #deckPageProperties>label{display:block;margin:14px 0 6px;color:#a2b0a6;font-size:11px}
.app[data-kind="deck"] .edit-panel #deckPageProperties>.prompt,.app[data-kind="deck"] .edit-panel #deckDraftEdit>.prompt{width:100%;min-height:38px;margin:0 0 10px}
.app[data-kind="deck"] .edit-panel #deckPageProperties textarea,.app[data-kind="deck"] .edit-panel #deckDraftEdit textarea{min-height:90px}
.app[data-kind="deck"] .edit-panel #deckPageProperties .section-title{font-size:13px}
.app[data-kind="deck"] .edit-panel #deckDraftEdit{display:block}
.app[data-kind="deck"] .edit-panel #deckDraftEdit[hidden],.app[data-kind="deck"] .edit-panel #deckPageProperties[hidden]{display:none}
.app[data-kind="deck"] .edit-panel #deckDraftEdit[data-direct="true"] #saveDeckDraft,.app[data-kind="deck"] .edit-panel #deckDraftEdit[data-direct="true"] #sendDeckDraft{display:none}
.app[data-kind="deck"] .edit-panel #deckDraftEdit .ghost{margin:4px 5px 0 0;min-height:32px;font-size:10px}
.app[data-kind="deck"] .edit-panel #prompt{min-height:90px}
.app[data-kind="deck"] .edit-footer{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-top:8px}
.app[data-kind="deck"] .edit-footer small{flex-basis:100%;font-size:10px;line-height:1.5}
.app[data-kind="deck"] .edit-footer button{min-height:32px}
@media(max-width:1000px){.app[data-kind="deck"]{grid-template-columns:156px minmax(0,1fr)}.app[data-kind="deck"] .edit-layout{grid-template-columns:minmax(0,1fr) 250px}.app[data-kind="deck"] .edit-preview{padding-left:14px;padding-right:14px}}
@media(max-width:760px){.app[data-kind="deck"]{grid-template-columns:116px minmax(0,1fr)}.app[data-kind="deck"] .edit-layout{grid-template-columns:minmax(0,1fr) 220px}.app[data-kind="deck"] .edit-panel{display:none}.app[data-kind="deck"] .deck-order{padding-left:18px}.app[data-kind="deck"] .deck-order>.outline-item:before{font-size:10px}.app[data-kind="deck"] .edit-preview{padding:0 8px 12px}.app[data-kind="deck"] .deck-stage-note{display:none}}
@media(max-width:750px){.app{display:block}.app .sidebar{position:static;height:auto}.app .workspace-outline{display:none}.app .main{padding:20px 15px}.app .edit-preview .real-report{min-height:420px;height:60vh}.app[data-kind="deck"] .edit-preview .real-report{height:auto;min-height:0}}
@media(max-width:760px){.app[data-kind="deck"] .edit-panel{display:none}.app[data-kind="deck"].deck-agent-open .edit-panel{display:block;position:absolute;z-index:10;right:0;top:0;width:min(320px,86vw);height:100vh;box-shadow:-12px 0 32px #0007}.app[data-kind="deck"] .edit-panel #deckSaveState{position:sticky;top:0;background:#202522;z-index:1}}
@media(max-width:750px){.app[data-kind="deck"]{height:100vh;display:grid;grid-template-columns:116px minmax(0,1fr)}.app[data-kind="deck"]>.sidebar{height:100vh;position:relative;padding:12px 7px}.app[data-kind="deck"] .workspace-outline{display:flex}.app[data-kind="deck"]>.main{height:100vh;padding:0}.app[data-kind="deck"] .edit-layout{height:100%;grid-template-columns:1fr}.app[data-kind="deck"] .edit-preview{height:100%;min-height:0;padding:0 8px 12px}.app[data-kind="deck"] .edit-panel{display:none}.app[data-kind="deck"] .deck-order{padding-left:18px}.app[data-kind="deck"] .deck-order>.outline-item:before{font-size:10px}.app[data-kind="deck"] .deck-stage-note{display:none}}
@media(prefers-reduced-motion:reduce){.app *{scroll-behavior:auto!important;transition:none!important}}
.app[data-kind="deck"] .deck-save-state{margin:0;padding:10px 16px;color:#9eaaa1;font-size:11px;border-bottom:1px solid var(--line)}.app[data-kind="deck"] .deck-save-state[data-state="dirty"]{color:#edc477}.app[data-kind="deck"] .deck-save-state[data-state="saving"]{color:#a8cbfa}.app[data-kind="deck"] .deck-save-state[data-state="error"]{color:#f2a29c}
`
