// Shared workspace layout for report, poster, deck and project artifacts.
export const workspaceStyle = `
.app{--canvas:#111117;--nav:#201e27;--paper:#24212b;--panel:#302b39;--ink:#f5f1fb;--muted:#b6afc4;--line:#3a3546;--teal:#ad91ff;--teal-dark:#ad91ff;--teal-soft:#ad91ff24;--green:#cfbcff;grid-template-columns:224px minmax(0,1fr);background:var(--canvas);color:var(--ink)}
.app .sidebar{position:sticky;top:0;height:100vh;overflow:auto;padding:20px 14px;gap:20px;border-color:var(--line)}
.app .brand{order:-2}.app .back-home{order:-1;margin:0;background:#302b39;color:var(--ink);border-color:#4a4357;text-align:left}.app .mark{background:#ad91ff;color:#211a30}.app .side-section-label{color:#a39bad}.app .project,.app .version.selected{background:#302b39}.app .project select{background:#201e27;color:var(--ink);border-color:#4a4357}.app .version:hover{background:#302b39}.app .version .node{background:#201e27}.app .version.selected .node{background:#ad91ff}.app .aside-foot{border-color:var(--line)}
.app .version{color:var(--ink)}
.app #versionList{width:100%;min-width:0}
.app .version{width:100%;min-width:0;grid-template-columns:18px minmax(0,1fr) auto}
.app .version strong,.app .version small{min-width:0;overflow-wrap:anywhere}
.app #versionCount{white-space:nowrap}
.workspace-outline{min-width:0}.workspace-outline #outlineHeading{color:#b6afc4;font-size:10px;font-weight:780;letter-spacing:.08em}.workspace-outline #outlineList{min-width:0}.outline-item{display:block;width:100%;padding:10px 11px;text-align:left;color:#c5bdce;background:transparent;border:1px solid transparent;border-radius:9px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.outline-item:hover{background:#302b39;color:#f5f1fb}.outline-item.active{background:#393143;border-color:#ad91ff80;color:#f5f1fb}.outline-item:focus-visible{outline:2px solid #ad91ff;outline-offset:2px}.workspace-label{color:#ad91ff;font-size:10px;font-weight:700;letter-spacing:.1em;margin-bottom:10px}
.app .main{padding:24px 28px 40px}.app .top h1{font:650 22px/1.2 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;letter-spacing:-.02em}.app .top p{color:var(--muted)}.app .ghost{background:#302b39;color:var(--ink);border-color:#4a4357}.app .pill{background:#ad91ff24;color:#d9ceff;border:1px solid #ad91ff44}.app .tabs{margin-top:23px;border-color:var(--line)}.app .tab{color:#b6afc4}.app .tab.active{color:#f5f1fb}.app .tab.active:after{background:#ad91ff}.app .quick-guide{background:#292532;border-color:#514760}.app .guide-head h2,.app .guide-path strong{color:var(--ink)}.app .guide-path p,.app .guide-note{color:#c1b9cd}.app .guide-number{background:#383143;color:#d9ceff}
.app .edit-layout{grid-template-columns:minmax(0,1fr) 330px;gap:16px}.app .edit-preview{background:#292630;padding:22px;min-height:calc(100vh - 210px)}.app .edit-panel{background:#24212b;border:1px solid #3a3546;padding:20px;align-self:start}.app .edit-preview .real-report{height:calc(100vh - 300px);min-height:540px;border:0;box-shadow:0 8px 24px #0004;background:#fff}.app[data-kind="deck"] .edit-preview .real-report{height:auto;min-height:0;aspect-ratio:16/9}.app .target{background:#1b1922;color:#e9e3f0;border-color:#4a4357}.app .target.active{background:#393143;border-color:#ad91ff}.app .target small,.app .hint,.app .section-sub{color:#b6afc4}.app .chip{background:#1b1922;color:#ded8e9;border-color:#4a4357}.app .chip.active{background:#393143;color:#e0d5ff;border-color:#ad91ff80}.app .prompt,.app .conversation textarea{background:#1b1922;color:#eee8f6;border-color:#4a4357}.app .primary{background:#ad91ff;color:#211a30}.app .primary:hover{background:#c6b4ff}.app .conversation-message{background:#302b39}.app .conversation-head span{color:#d9cbff}.app .conversation-note,.app .conversation label{color:#b6afc4}.app .export-menu{background:#24212b}.app .export-menu button{color:#f5f1fb}.app .export-menu button:hover{background:#393143}
.app .summary,.app .version-panel,.app .diff-list{background:#24212b}.app .pick{background:#302b39}.app .pick select{color:#f5f1fb}.app .diff-row .after{color:#f5f1fb}.app .signal span,.app .swap{background:#302b39;color:#d9ceff}.app .diff-row.navigable:hover{background:#393143}
.deck-stage-tools{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-bottom:16px;color:#b6afc4;font-size:12px}.deck-stage-tools[hidden]{display:none}.deck-stage-tools button{width:34px;height:34px;border:1px solid #4a4357;border-radius:8px;background:#24212b;color:#f5f1fb;font-size:22px}.deck-stage-tools button:disabled{opacity:.4}.deck-stage-note{margin-left:8px}.app[data-kind="deck"] .edit-preview{background:#111117;display:flex;flex-direction:column;justify-content:center}.app[data-kind="deck"] .edit-preview .real-report{margin:auto 0}.app[data-kind="deck"] .edit-panel{border-radius:8px}.app[data-kind="deck"] .outline-item{padding:9px;background:#24212b}.app[data-kind="deck"] .outline-item.active{outline:2px solid #ad91ff}.app[data-kind="deck"] .workspace-outline{max-height:55vh;overflow:auto}
/* Whiteboard palette and a bounded reading surface for the review workspace. */
.app .main{width:100%;max-width:1840px;justify-self:center}
.app .pill{background:#ad91ff24;color:#d9ceff}
.app .edit-preview{background:#24212b}
.app .primary{background:#ad91ff;color:#211a30}
.app .primary:hover{background:#c6b4ff}
.app .summary,.app .version-panel,.app .diff-list{border:1px solid #ffffff12;box-shadow:none}
.app .pick,.app .signal span,.app .swap{background:#302b39;color:#d9ceff}
.app .tab.active:after{background:#ad91ff}
.app .back-home:hover,.app .ghost:hover{background:#393344;border-color:#5a4c70}

.app .back-home,.app .ghost,.app .primary,.app .swap,.app .deck-stage-tools button{min-height:36px;border-radius:12px}
.app .back-home{display:flex;align-items:center;padding:0 12px;font-size:11px;font-weight:650}
.app .top-tools{align-items:center;gap:8px}
.app .top-tools>.ghost,.app .top-tools>.primary,.app .top-tools .export-control>.ghost{min-height:36px;padding:0 13px;border:1px solid #ffffff1c;border-radius:12px;background:transparent;color:#d8d0e1;font-size:11px;font-weight:650;white-space:nowrap}
.app .top-tools>.ghost:hover:not(:disabled),.app .top-tools>.primary:hover:not(:disabled),.app .top-tools .export-control>.ghost:hover:not(:disabled){background:#302b39;border-color:#5a4c70;color:#f5f1fb}
.app .top-tools #openMode{background:#ad91ff1c;border-color:#ad91ff55;color:#e4d9ff}
.app .top-tools #exportToggle,.app .top-tools #openDeckEditor,.app .top-tools #openReportEditor{background:#ad91ff;color:#211a30;border-color:#ad91ff}
.app .top-tools #exportToggle:hover:not(:disabled),.app .top-tools #openDeckEditor:hover:not(:disabled),.app .top-tools #openReportEditor:hover:not(:disabled){background:#c6b4ff;border-color:#c6b4ff}
.app button:focus-visible,.app select:focus-visible,.app textarea:focus-visible{outline:2px solid #ad91ff;outline-offset:2px}
.app .top-tools .pill{display:inline-flex;align-items:center;min-height:30px;padding:0 11px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap}
.app .top-tools button:disabled{background:#24212b;border-color:#393442;color:#847d90;opacity:1;cursor:not-allowed}
.app:has(#versionList:empty) .top-tools #openMode,.app:has(#versionList:empty) .top-tools .export-control{display:none}
.app .edit-panel .primary,.app .edit-panel .ghost,.app .edit-panel .chip,.app .edit-panel .theme-choice,.app .edit-panel .swap{border-radius:11px}
.app .theme-choice{min-height:42px;padding:7px 9px;border-color:#4a4357;border-radius:11px;background:#302b39;color:#f5f1fb}
.app .theme-choice:hover{border-color:#8f77ca;background:#393344}
.app .theme-choice.active{border-color:#ad91ff;background:#ad91ff24;color:#f5f1fb;box-shadow:inset 0 0 0 1px #ad91ff66}
.app .workspace-views button{min-height:38px;padding:0 13px;border-bottom:2px solid transparent;border-radius:10px 10px 0 0;color:#b6afc4}
.app .workspace-views button.active{background:#ad91ff18;color:#e6dcff;border-color:#ad91ff}
.app:has(#versionList:empty) #versions.active{display:flex;flex-direction:column;min-height:calc(100vh - 190px)}
.app:has(#versionList:empty) #versions.active .compare-toolbar,
.app:has(#versionList:empty) #versions.active .compare-grid,
.app:has(#versionList:empty) #versions.active .diff-list,
.app:has(#versionList:empty) #versions.active .mock-note{display:none}
.app:has(#versionList:empty) #versions.active .summary{grid-template-columns:1fr;justify-items:center;max-width:700px;min-height:190px;margin:auto;padding:34px 40px;text-align:center;background:#1c1a24;border:1px solid #ffffff16;border-radius:18px}
.app:has(#versionList:empty) #versions.active .summary:before{content:"▤";display:grid;place-items:center;width:44px;height:44px;margin-bottom:14px;border-radius:13px;background:#ad91ff1f;color:#d9ceff;font-size:22px}
.app:has(#versionList:empty) #versions.active .summary .signal{display:none}
.app:has(#versionList:empty) #versions.active .summary b{font-size:17px}
.app:has(#versionList:empty) #versions.active .summary p{max-width:420px;font-size:12px}
@media(max-width:1100px){.app{grid-template-columns:190px minmax(0,1fr)}.app .edit-layout{grid-template-columns:1fr}.app .edit-panel{order:0}.app .edit-preview{min-height:0}}
.deck-compare-back{display:none}
.app[data-kind="deck"] .deck-stage-tools .deck-review-home{width:auto;height:34px;padding:0 11px;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px}
.app[data-kind="deck"] .deck-stage-tools .deck-compare{width:auto;height:34px;padding:0 11px;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px}
.app[data-kind="deck"]:has(#versions.active)>.sidebar>.workspace-outline{display:none}
.app[data-kind="deck"]:has(#versions.active)>.sidebar:has(#versionList)>div:has(#versionList){display:block;min-width:0;overflow:auto}
.app[data-kind="deck"]:has(#versions.active) #versionList .version{color:var(--ink)}
.app[data-kind="deck"] #versions.active{min-width:0;height:100vh;overflow:auto;padding:20px 24px 32px}
.app[data-kind="deck"] #versions .deck-compare-back{display:inline-flex;align-items:center;min-height:34px}
.app[data-kind="deck"] #versions .real-report{width:100%;height:auto;min-height:0;aspect-ratio:16/9}
@media(max-width:750px){.app[data-kind="deck"] #versions.active{padding:12px}.app[data-kind="deck"] #versions .compare-grid{grid-template-columns:1fr}.app[data-kind="deck"]:has(#versions.active) #versionList .version{min-width:0;display:block;padding:8px 4px}.app[data-kind="deck"]:has(#versions.active) #versionList .version .node,.app[data-kind="deck"]:has(#versions.active) #versionList .version .tag{display:none}}
/* Deck uses a dedicated editor shell inside the Viewer, while other artifact types keep the review layout. */
.app[data-kind="deck"]{height:100vh;min-height:0;grid-template-columns:204px minmax(0,1fr);overflow:hidden}
.app[data-kind="deck"]>.sidebar{height:100vh;min-height:0;position:relative;padding:18px 14px;background:var(--nav);gap:0}
.app[data-kind="deck"]>.sidebar>*:not(.workspace-outline){display:none}
.app[data-kind="deck"] .workspace-outline{display:flex;flex-direction:column;max-height:none;height:100%;min-height:0;overflow:hidden}
.app[data-kind="deck"] .deck-library-home{display:flex;align-items:center;min-height:36px;margin:0 4px 12px;padding:0 10px;border:1px solid #4a4357;border-radius:10px;background:#302b39;color:#eee8f6;text-decoration:none;font-size:11px;font-weight:650;white-space:nowrap}
.app[data-kind="deck"] .deck-library-home:hover{background:#393344;border-color:#8f77ca;color:#fff}
.app[data-kind="deck"] .deck-library-home:focus-visible{outline:2px solid #ad91ff;outline-offset:2px}
.app[data-kind="deck"] #outlineHeading{padding:3px 4px 14px;color:var(--ink);font-size:13px;letter-spacing:0;text-transform:none}
.app[data-kind="deck"] #outlineList{min-height:0;overflow:auto;padding:2px 4px 12px}
.app[data-kind="deck"] .deck-order{position:relative;align-items:flex-start;gap:0;margin:0 0 12px;padding:0 0 0 28px}
.app[data-kind="deck"] .deck-order>.outline-item{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:7px;padding:5px;background:transparent;border:1px solid transparent;border-radius:9px;white-space:normal}
.app[data-kind="deck"] .deck-order>.outline-item:before{content:counter(deck-slide);counter-increment:deck-slide;position:absolute;right:calc(100% + 8px);top:15px;color:#b6afc4;font-size:12px}
.app[data-kind="deck"] #outlineList{counter-reset:deck-slide}
.app[data-kind="deck"] .deck-order>.outline-item.active{background:#302b39;border-color:#ad91ff80;outline:0;box-shadow:0 0 0 2px #ad91ff66}
.app[data-kind="deck"] .deck-order>.outline-item>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#c5bdce;font-size:11px;line-height:1.4;padding:0 3px 2px}
.app[data-kind="deck"] .slide-thumbnail{display:block;width:100%;height:auto;aspect-ratio:16/9;pointer-events:none;background:#1b201c;border:1px solid #4b554d;border-radius:6px}
.app[data-kind="deck"] .deck-order[draggable=true]{cursor:grab}
.app[data-kind="deck"] .deck-order.dragging{opacity:.4;cursor:grabbing}
.app[data-kind="deck"] .deck-order.drop-before:after,.app[data-kind="deck"] .deck-order.drop-after:after{content:"";position:absolute;left:28px;right:0;height:3px;border-radius:3px;background:#ad91ff;z-index:2}
.app[data-kind="deck"] .deck-order.drop-before:after{top:-6px}.app[data-kind="deck"] .deck-order.drop-after:after{bottom:-6px}
.app[data-kind="deck"] #deckDraftControls{display:flex;align-items:flex-start;flex-direction:column;gap:7px;padding:0 4px 12px;border-bottom:1px solid var(--line);margin-bottom:10px}
.app[data-kind="deck"] .deck-draft-toolbar>button{min-height:32px;padding:0 10px;background:#302b39;border:1px solid #4a4357;border-radius:7px;color:var(--ink);font-size:11px}
.app[data-kind="deck"] .deck-draft-label{font-size:10px;line-height:1.45;color:var(--muted)}
.app[data-kind="deck"]>.main{height:100vh;min-height:0;padding:0;display:grid;grid-template-rows:minmax(0,1fr);overflow:hidden}
.app[data-kind="deck"]>.main>.top,.app[data-kind="deck"]>.main>.quick-guide,.app[data-kind="deck"]>.main>.tabs{display:none}
.app[data-kind="deck"] #edit.screen.active{min-height:0;height:100%;overflow:hidden}
.app[data-kind="deck"] .edit-layout{height:100%;min-height:0;margin:0;grid-template-columns:minmax(0,1fr) 295px;gap:0}
.app[data-kind="deck"] .edit-preview{position:relative;height:100%;min-height:0;padding:0 22px 18px;border-radius:0;background:#111117;box-shadow:none;overflow:hidden;justify-content:center}
.app[data-kind="deck"] .region-tools{display:none}
.app[data-kind="deck"] .region-tools button{min-height:34px;padding:0 12px;font-size:11px}
.app[data-kind="deck"] .workspace-label,.app[data-kind="deck"] #artifactWorkspace>.section-title,.app[data-kind="deck"] #selectHint,.app[data-kind="deck"] #artifactWorkspace>.hint{display:none}
.app[data-kind="deck"] .deck-stage-tools{position:absolute;z-index:6;left:50%;bottom:20px;transform:translateX(-50%);display:flex;align-items:center;gap:4px;flex:none;width:max-content;max-width:calc(100% - 24px);margin:0;padding:5px;border:1px solid #3a3546;border-radius:14px;background:#202020;box-shadow:0 6px 20px #0006;white-space:nowrap}
.app[data-kind="deck"] .deck-stage-tools[hidden]{display:none}
.app[data-kind="deck"] .deck-stage-tools button{display:grid;place-items:center;flex:none;width:34px;height:34px;padding:0;border:0;border-radius:8px;background:transparent;color:#f5f1fb;font-size:22px;line-height:1;cursor:pointer}
.app[data-kind="deck"] .deck-stage-tools button:hover:not(:disabled){background:#3a3546}
.app[data-kind="deck"] .deck-stage-tools button:disabled{opacity:.3;cursor:default}
.app[data-kind="deck"] #deckPageCount{padding:0 5px;color:#b6b6b6;font-size:12px;font-variant-numeric:tabular-nums}
.app[data-kind="deck"] .deck-save-state{padding:0 7px;color:#9eaaa1;font-size:11px;white-space:nowrap}.app[data-kind="deck"] .deck-save-state[data-state="dirty"]{color:#edc477}.app[data-kind="deck"] .deck-save-state[data-state="saving"]{color:#a8cbfa}.app[data-kind="deck"] .deck-save-state[data-state="error"]{color:#f2a29c;white-space:normal;overflow-wrap:anywhere;line-height:1.5}
.app[data-kind="deck"] .deck-stage-note{display:none}
.app[data-kind="deck"] .deck-tool-divider{width:1px;height:22px;margin:0 4px;background:#3b3b3b}
.app[data-kind="deck"] .edit-panel .deck-save-cover{min-height:32px;margin:4px 8px 0 0;padding:0 12px;border:0;border-radius:8px;background:#a6dabb;color:#173b29;font-size:10px;font-weight:600;cursor:pointer}.app[data-kind="deck"] .edit-panel .deck-save-cover:disabled{opacity:.45;cursor:default}.app[data-kind="deck"] .edit-panel .deck-save-cover[hidden]{display:none}
.app[data-kind="deck"] .edit-panel .deck-save-cover:hover:not(:disabled){background:#b8e8cb}
.app[data-kind="deck"] .deck-stage-tools .export-control{position:relative;flex:none}
.app[data-kind="deck"] .deck-stage-tools #exportToggle{width:auto;height:34px;padding:0 10px;background:#302b39;color:#eee8f6;font-size:12px;font-weight:500}
.app[data-kind="deck"] .deck-stage-tools .export-menu{top:auto;bottom:calc(100% + 10px);right:0}
.app[data-kind="deck"] .deck-stage-tools .export-menu button{display:block;width:100%;height:auto;min-height:36px;padding:8px 12px;text-align:left;font-size:12px}
.app[data-kind="deck"] .deck-stage-tools .deck-ask-agent{width:auto;height:34px;margin-left:4px;padding:0 13px;border-radius:9px;background:#302b39;color:#eee8f6;font-size:13px;font-weight:500}
.app[data-kind="deck"] .deck-stage-tools .deck-ask-agent:hover{background:#43384f;color:#fff}
.app[data-kind="deck"] .deck-stage-tools #deckReviewHome,.app[data-kind="deck"] .deck-stage-tools .deck-ask-agent,.app[data-kind="deck"] .deck-stage-tools .deck-compare,.app[data-kind="deck"] .deck-stage-tools #exportToggle{display:inline-flex;align-items:center;justify-content:center;flex:none;width:auto;min-width:max-content;height:34px;min-height:34px;padding:0 11px;font-size:12px;line-height:1;white-space:nowrap}
.app[data-kind="deck"] .deck-stage-tools #deckReviewHome,.app[data-kind="deck"] .deck-stage-tools .deck-ask-agent,.app[data-kind="deck"] .deck-stage-tools .deck-compare{border-radius:9px;background:#302b39;color:#eee8f6}
.app[data-kind="deck"] .deck-stage-tools{gap:6px;overflow:visible}
 .app[data-kind="deck"] .region-panel{display:block;position:relative;z-index:2;width:auto;max-height:min(30vh,280px);overflow:auto;margin:8px 12px;padding:12px;background:#222;border:1px solid #3b3b3b;border-radius:10px;box-shadow:0 8px 22px #0005;color:#ececec}
.app[data-kind="deck"] .region-panel[hidden]{display:none}
.app[data-kind="deck"] .region-tools{display:none!important}
.app[data-kind="deck"] .region-panel .region-note{margin:0 0 9px;color:#aaa;font-size:11px;line-height:1.5;overflow-wrap:anywhere}
.app[data-kind="deck"] .region-panel textarea{display:block;min-height:64px;resize:vertical;background:#2d2d2d;border:1px solid #514760;border-radius:8px;color:#eee;font:13px/1.5 inherit;padding:9px}
.app[data-kind="deck"] .region-panel button{min-height:32px;margin:9px 6px 0 0;border-radius:7px;padding:0 10px;font-size:11px}
.app[data-kind="deck"] .region-panel .ghost{background:#302b39;border-color:#514760;color:#eee8f6}
.app[data-kind="deck"] .region-panel .primary{background:#a6dabb;color:#173b29}
.app[data-kind="deck"] .region-item{background:#302b39;color:#eee8f6}
.app[data-kind="deck"] .region-list:empty{display:none}
.app[data-kind="deck"] #editReport{width:100%;min-height:0;display:flex;align-items:center;justify-content:center;flex:1}
.app[data-kind="deck"] #editReport[hidden]{display:none}
.app[data-kind="deck"] .edit-preview .real-report{width:min(100%,1120px);height:auto;max-height:100%;aspect-ratio:16/9;flex:none;margin:0;border:0;border-radius:10px;box-shadow:0 16px 48px #0007}
.app[data-kind="report"] .edit-panel{height:calc(100vh - 150px);min-height:0;overflow:auto;padding:0;background:#201e27;border:1px solid #3a3546;border-radius:10px;box-shadow:none}
.app[data-kind="report"] .edit-panel>.section-title,.app[data-kind="report"] .edit-panel>.section-sub{padding-right:16px;padding-left:16px}
.app[data-kind="report"] .edit-panel>.section-title{margin-top:16px;font-size:14px}
.app[data-kind="report"] .edit-panel>.section-sub{margin-bottom:14px;font-size:11px;line-height:1.55}
.app[data-kind="report"] .edit-panel>.group{margin:0;padding:15px 16px;border-top:1px solid var(--line)}
.app[data-kind="report"] .edit-panel .group-label,.app[data-kind="report"] .edit-panel label{font-size:11px;font-weight:650;color:#d9d2e1}
.app[data-kind="report"] .edit-panel #targets{display:grid;gap:5px;max-height:28vh;overflow:auto}
.app[data-kind="report"] .edit-panel #targets .target{margin:0;padding:8px 9px;border-radius:8px}
.app[data-kind="report"] .edit-panel #directTitleEdit .prompt{width:100%;min-height:86px;margin:8px 0;border-radius:9px}
.app[data-kind="report"] .edit-panel #directTitleEdit button{min-height:34px;margin:4px 6px 0 0;padding:0 12px;border-radius:9px;font-size:11px}
.app[data-kind="report"] .edit-panel #titleSaveHint{margin-top:9px;padding:9px 10px;border:1px solid #4a4357;border-radius:8px;background:#292532;font-size:10px;line-height:1.55;overflow-wrap:anywhere}
.app[data-kind="report"] .edit-panel .theme-options{gap:7px}
.app[data-kind="report"] .edit-panel .theme-choice{min-height:38px;border-radius:9px}
.app[data-kind="report"] .edit-preview{position:relative;padding-bottom:72px}
.app[data-kind="report"] .report-stage-tools{position:absolute;z-index:6;left:50%;bottom:20px;transform:translateX(-50%);display:flex;align-items:center;gap:6px;width:max-content;max-width:calc(100% - 24px);margin:0;padding:5px;border:1px solid #3a3546;border-radius:14px;background:#202020;box-shadow:0 6px 20px #0006;white-space:nowrap}
.app[data-kind="report"] .report-stage-tools[hidden]{display:none}
.app[data-kind="report"] .report-stage-tools button{display:inline-flex;align-items:center;justify-content:center;min-width:max-content;min-height:34px;padding:0 12px;border:0;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px;line-height:1;white-space:nowrap}
.app[data-kind="report"] .report-stage-tools button:hover{background:#43384f;color:#fff}
.app[data-kind="report"] .report-stage-tools #reportAskAgent{background:#ad91ff;color:#211a30;font-weight:650}
.app[data-kind="report"] .report-stage-tools #reportAskAgent:hover{background:#c6b4ff}
@media(max-width:900px){.app[data-kind="report"] .edit-panel{height:auto;max-height:52vh}}
.app[data-kind="deck"] .edit-panel{height:100%;min-height:0;overflow:auto;padding:0;background:#201e27;border:0;border-left:1px solid #39453d;border-radius:0;box-shadow:none}
.app[data-kind="deck"] .edit-panel>.section-title,.app[data-kind="deck"] .edit-panel>.section-sub{display:none}


.app[data-kind="deck"] .edit-panel>.group{margin:0;padding:17px 16px;border-bottom:1px solid var(--line)}
.app[data-kind="deck"] .edit-panel>.group:not(#deckPageProperties):not(#deckDraftEdit):not(#deckAgentRoute):not(:has(#deckDraftEdit)):not(:has(#prompt)){display:none}
.app[data-kind="deck"] .edit-panel>.group:not(#deckPageProperties):not(#deckDraftEdit):not(#deckAgentRoute):not(:has(#deckDraftEdit)):not(:has(#prompt)):has(#targets){display:block;padding-bottom:12px}
.app[data-kind="deck"] .edit-panel>.group:has(#targets) .group-label{margin-bottom:7px}
.app[data-kind="deck"] #targets{display:grid;gap:8px;max-height:34vh;overflow:auto}
.app[data-kind="deck"] #targets .target{margin:0;padding:11px 12px;border:1px solid #403a4b;border-radius:10px;background:#292530;transition:background .15s,border-color .15s}
.app[data-kind="deck"] #targets .target:hover{background:#342e3d;border-color:#766587}
.app[data-kind="deck"] #targets .target.active{background:#393143;border-color:#ad91ff}
.app[data-kind="deck"] #targets .target[hidden]{display:none}
.app[data-kind="deck"] #targets .target b{font-size:12px;line-height:1.4}
.app[data-kind="deck"] #targets .target small{font-size:11px;line-height:1.45;overflow-wrap:anywhere}
.app[data-kind="deck"] .edit-panel>.group:has(#prompt){display:none}
.app[data-kind="deck"].deck-agent-open .edit-panel>#deckDraftEdit,.app[data-kind="deck"].deck-agent-open .edit-panel>#deckAgentRoute{display:none!important}
.app[data-kind="deck"].deck-agent-open .edit-panel:before{display:none}.app[data-kind="deck"].deck-agent-open #deckSaveState{display:none}.app[data-kind="deck"].deck-agent-open .conversation{border:0;padding-top:12px}.app[data-kind="deck"].deck-agent-open .conversation-head h2{font-size:15px}.app[data-kind="deck"].deck-agent-open .conversation-messages{max-height:45vh}.app[data-kind="deck"].deck-agent-open .conversation-actions .primary{min-width:64px;white-space:nowrap}
.app[data-kind="deck"].deck-agent-open .edit-panel>.group:has(#targets),.app[data-kind="deck"].deck-agent-open .edit-panel>#deckDraftEdit,.app[data-kind="deck"].deck-agent-open .edit-panel>#deckPageProperties{display:none!important}
.app[data-kind="deck"]:not(.deck-agent-open) .edit-panel>.conversation{display:none}
.app[data-kind="deck"] .edit-panel #deckPageProperties{padding-top:17px}
.app[data-kind="deck"] .edit-panel #deckPageProperties>label{display:block;margin:14px 0 6px;color:#b6afc4;font-size:11px}
.app[data-kind="deck"] .edit-panel #deckPageProperties>.prompt,.app[data-kind="deck"] .edit-panel #deckDraftEdit>.prompt{width:100%;min-height:38px;margin:0 0 10px}
.app[data-kind="deck"] .edit-panel #deckPageProperties textarea,.app[data-kind="deck"] .edit-panel #deckDraftEdit textarea{min-height:90px}
.app[data-kind="deck"] .edit-panel #deckPageProperties .section-title{font-size:13px}
.app[data-kind="deck"] .edit-panel #deckDraftEdit{display:block}.app[data-kind="deck"] .edit-panel #deckAgentRoute{display:block}.app[data-kind="deck"] .edit-panel #deckAgentRoute[hidden]{display:none}
.app[data-kind="deck"] .edit-panel #deckDraftEdit[hidden],.app[data-kind="deck"] .edit-panel #deckPageProperties[hidden]{display:none}
.app[data-kind="deck"] .edit-panel #deckDraftEdit[data-direct="true"] #saveDeckDraft,.app[data-kind="deck"] .edit-panel #deckDraftEdit[data-direct="true"] #sendDeckDraft{display:none}
.app[data-kind="deck"] .edit-panel #deckDraftEdit .ghost{margin:4px 5px 0 0;min-height:32px;font-size:10px}
.app[data-kind="deck"] .edit-panel #prompt{min-height:90px}
.app[data-kind="deck"] .edit-footer{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-top:8px}
.app[data-kind="deck"] .edit-footer small{flex-basis:100%;font-size:10px;line-height:1.5}
.app[data-kind="deck"] .edit-footer button{min-height:32px}
@media(max-width:1000px){.app[data-kind="deck"]{grid-template-columns:156px minmax(0,1fr)}.app[data-kind="deck"] .edit-layout{grid-template-columns:minmax(0,1fr) 250px}.app[data-kind="deck"] .edit-preview{padding-left:14px;padding-right:14px}}

/* Agent conversation is a single full-height inspector, with a persistent composer. */
.app[data-kind="deck"].deck-agent-open .edit-panel{overflow:hidden}
.app[data-kind="deck"].deck-agent-open .edit-panel>.conversation{display:flex;flex-direction:column;height:100%;min-height:0;margin:0;padding:0;background:#201e27}
.app[data-kind="deck"] .conversation-head{position:relative;flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 16px 15px;border-bottom:1px solid #364039}
.app[data-kind="deck"] .conversation-head>div{display:flex;align-items:center;gap:10px;min-width:0}
.app[data-kind="deck"] .conversation-head h2{margin:0;font-size:14px;line-height:20px;font-weight:650;color:#edf3ee}
.app[data-kind="deck"] .conversation-head span{display:inline-flex;align-items:center;gap:5px;padding:0;background:none;color:#a5b9aa;font-size:11px;white-space:nowrap}
.app[data-kind="deck"] .conversation-head span:before{content:"";width:6px;height:6px;border-radius:50%;background:#7d8b80}
.app[data-kind="deck"] .conversation-head span[data-online="true"]:before{background:#8fc8a2}
.app[data-kind="deck"] .conversation-connection{position:static;margin:0}
.app[data-kind="deck"] .conversation-connection summary{display:grid;place-items:center;width:28px;height:28px;border-radius:6px;color:#b5c1b7;list-style:none;cursor:pointer;letter-spacing:1px}
.app[data-kind="deck"] .conversation-connection summary::-webkit-details-marker{display:none}
.app[data-kind="deck"] .conversation-connection summary:hover{background:#323b35}
.app[data-kind="deck"] .conversation-connection[open]{position:absolute;z-index:4;right:12px;top:12px;width:210px;padding:10px;background:#302b39;border:1px solid #4a594e;border-radius:9px;box-shadow:0 8px 24px #0005}
.app[data-kind="deck"] .conversation-connection[open] summary{margin-left:auto}
.app[data-kind="deck"] .conversation-connection .ghost,.app[data-kind="deck"] .conversation-connection select{max-width:100%;margin-top:6px;font-size:11px}
.app[data-kind="deck"].deck-agent-open .conversation-messages{display:flex;flex:1;flex-direction:column;gap:16px;min-height:0;max-height:none;overflow:auto;margin:0;padding:20px 16px}
.app[data-kind="deck"] .conversation-message{flex:none;padding:0;background:transparent;font-size:12px;line-height:1.7;color:#e2eae3;white-space:pre-wrap;overflow-wrap:anywhere}
.app[data-kind="deck"] .conversation-message b{margin:0 0 6px;color:#a7d7b6;font-size:11px;font-weight:650}
.app[data-kind="deck"] .conversation-message-user{padding:11px 12px;border:1px solid #3d4b41;border-radius:10px;background:#2d3830}
.app[data-kind="deck"] .conversation-message-user b{color:#dcebe0}
.app[data-kind="deck"] .conversation-message small{margin:4px 0;color:#9aaba0;font-size:10px;line-height:1.5}
.app[data-kind="deck"] .conversation-message-actions{margin-top:7px;color:#aab8ad;font-size:10px}
.app[data-kind="deck"] .conversation-message-actions summary{width:max-content;cursor:pointer}
.app[data-kind="deck"] .conversation-message-actions button{min-height:26px;margin:5px 5px 0 0;padding:3px 8px;font-size:10px}
.app[data-kind="deck"] .conversation-composer{flex:none;margin:0;padding:12px 14px 16px;border-top:1px solid #364039;background:#201e27}
.app[data-kind="deck"] .conversation-scope{align-items:flex-start;gap:6px;margin:0 0 9px;padding:0;border:0;color:#b2c1b5;line-height:1.5}
.app[data-kind="deck"] .conversation-scope span{flex:1;min-width:0}
.app[data-kind="deck"] .conversation-scope label{display:flex;align-items:center;margin:0;color:#b2c1b5;font-size:10px}
.app[data-kind="deck"] .conversation textarea{display:block;box-sizing:border-box;width:100%;min-height:76px;max-height:180px;resize:vertical;padding:10px 11px;border:1px solid #4a5a4e;border-radius:8px;background:#191f1b;color:#eef4ef;font-size:12px;line-height:1.55}
.app[data-kind="deck"] .conversation textarea::placeholder{color:#829087}
.app[data-kind="deck"] .conversation textarea:focus-visible{outline:2px solid #ad91ff;outline-offset:2px}
.app[data-kind="deck"] .conversation-actions{gap:8px;margin-top:9px}
.app[data-kind="deck"] .conversation-actions small{font-size:10px;line-height:1.4;color:#91a096}
.app[data-kind="deck"].deck-agent-open .conversation-actions .primary{flex:none;min-width:56px;min-height:32px;padding:0 12px;font-size:11px;white-space:nowrap}
.app[data-kind="deck"] .conversation-error{margin:8px 0 0;color:#f29988}

@media(max-width:760px){.app[data-kind="deck"]{grid-template-columns:116px minmax(0,1fr)}.app[data-kind="deck"] .edit-layout{grid-template-columns:minmax(0,1fr) 220px}.app[data-kind="deck"] .edit-panel{display:none}.app[data-kind="deck"] .deck-order{padding-left:18px}.app[data-kind="deck"] .deck-order>.outline-item:before{font-size:10px}.app[data-kind="deck"] .edit-preview{padding:0 8px 12px}.app[data-kind="deck"] .deck-stage-note{display:none}}
@media(max-width:750px){.app{display:block}.app .sidebar{position:static;height:auto}.app .workspace-outline{display:none}.app .main{padding:20px 15px}.app .edit-preview .real-report{min-height:420px;height:60vh}.app[data-kind="deck"] .edit-preview .real-report{height:auto;min-height:0}}
@media(max-width:760px){.app[data-kind="deck"] .edit-panel{display:none}.app[data-kind="deck"].deck-agent-open .edit-panel{display:block;position:absolute;z-index:10;right:0;top:0;width:min(320px,86vw);height:100vh;box-shadow:-12px 0 32px #0007}.app[data-kind="deck"] .edit-panel #deckSaveState{position:sticky;top:0;background:#201e27;z-index:1}}
@media(max-width:750px){.app[data-kind="deck"]{height:100vh;display:grid;grid-template-columns:116px minmax(0,1fr)}.app[data-kind="deck"]>.sidebar{height:100vh;position:relative;padding:12px 7px}.app[data-kind="deck"] .workspace-outline{display:flex}.app[data-kind="deck"]>.main{height:100vh;padding:0}.app[data-kind="deck"] .edit-layout{height:100%;grid-template-columns:1fr}.app[data-kind="deck"] .edit-preview{height:100%;min-height:0;padding:0 8px 12px}.app[data-kind="deck"] .edit-panel{display:none}.app[data-kind="deck"] .deck-order{padding-left:18px}.app[data-kind="deck"] .deck-order>.outline-item:before{font-size:10px}.app[data-kind="deck"] .deck-stage-note{display:none}}
@media(prefers-reduced-motion:reduce){.app *{scroll-behavior:auto!important;transition:none!important}}
.app[data-kind="deck"] .deck-save-state{margin:0;padding:10px 16px;color:#9eaaa1;font-size:11px;border-bottom:1px solid var(--line)}.app[data-kind="deck"] .deck-save-state[data-state="dirty"]{color:#edc477}.app[data-kind="deck"] .deck-save-state[data-state="saving"]{color:#a8cbfa}.app[data-kind="deck"] .deck-save-state[data-state="error"]{color:#f2a29c;overflow-wrap:anywhere;line-height:1.5}

/* Reports use the same focused Agent conversation as Decks, with legacy prompt controls tucked away. */
.app:not([data-kind="deck"]) .deck-library-home{display:none}
.app[data-kind="report"] .edit-panel>.group:has(#intents),.app[data-kind="report"] .edit-panel>.group:has(#prompt){display:none}
.app[data-kind="report"]:not(.report-agent-open) .edit-panel>.conversation{display:none}
.app[data-kind="report"].report-agent-open .edit-panel{align-self:stretch;height:100%;min-height:0;overflow:hidden;padding:0;display:flex;flex-direction:column}
.app[data-kind="report"].report-agent-open .edit-panel>*:not(.conversation):not(#reportPanelHeader){display:none!important}.app[data-kind="report"].report-agent-open #reportPanelTitle{font-size:13px}.app[data-kind="report"].report-inspector-closed:has(#edit.screen.active) .edit-layout{grid-template-columns:minmax(0,1fr)}.app[data-kind="report"].report-inspector-closed:has(#edit.screen.active) .edit-panel{display:none}
.app[data-kind="report"].report-agent-open .edit-panel>.conversation{display:flex;flex:1;flex-direction:column;min-height:0;height:100%;margin:0;padding:0;border:0}
.app[data-kind="report"].report-agent-open .conversation-head{flex:none;padding:17px 16px 15px}
.app[data-kind="report"].report-agent-open .conversation-messages{display:flex;flex:1;flex-direction:column;min-height:0;max-height:none;overflow:auto;margin:0;padding:20px 16px}
.app[data-kind="report"].report-agent-open .conversation-message{flex:none;padding:11px 12px;border:1px solid #423a50;border-radius:10px;background:#302b39;color:#eee8f6;font-size:12px;line-height:1.65}
.app[data-kind="report"].report-agent-open .conversation-message b{color:#d9cbff}
.app[data-kind="report"].report-agent-open .conversation-message small{color:#b6afc4}
.app[data-kind="report"].report-agent-open .conversation-composer{flex:none;margin:0;padding:12px 14px 16px;border-top:1px solid var(--line);background:#24212b}
.app[data-kind="report"].report-agent-open .conversation textarea{box-sizing:border-box;width:100%;min-height:84px;max-height:180px;background:#1b1922;color:#eee8f6;border-color:#4a4357}
.app[data-kind="report"].report-agent-open{height:100vh;min-height:0;overflow:hidden}
.app[data-kind="report"].report-agent-open>.main{width:100%;max-width:none;justify-self:stretch;height:100vh;min-height:0;padding:0;display:grid;grid-template-rows:minmax(0,1fr);overflow:hidden}
.app[data-kind="report"].report-agent-open>.main>.top,.app[data-kind="report"].report-agent-open>.main>.quick-guide,.app[data-kind="report"].report-agent-open>.main>.tabs{display:none}
.app[data-kind="report"].report-agent-open #edit.screen.active{height:100%;min-height:0;overflow:hidden}
.app[data-kind="report"].report-agent-open .edit-layout{height:100%;min-height:0;margin:0;grid-template-columns:minmax(0,1fr) 330px;gap:0}
.app[data-kind="report"].report-agent-open .edit-preview{height:100%;min-height:0;padding:16px 20px 72px;border-radius:0;background:#111117;overflow:hidden}

/* Report editing follows the focused canvas and inspector layout used by the Deck editor. */
.app[data-kind="report"]:has(#edit.screen.active)>.main{height:100vh;min-height:0;padding:14px 18px 12px;display:grid;grid-template-rows:auto auto minmax(0,1fr);overflow:hidden}
.app[data-kind="report"]:has(#edit.screen.active)>.main>.quick-guide{display:none}
.app[data-kind="report"]:has(#edit.screen.active)>.main>.top{align-self:center;margin:0 2px 10px}
.app[data-kind="report"]:has(#edit.screen.active)>.main>.top p,.app[data-kind="report"]:has(#edit.screen.active) #openReportEditor{display:none}
.app[data-kind="report"]:has(#edit.screen.active)>.main>.tabs{margin:0 0 12px}
.app[data-kind="report"]:has(#edit.screen.active) #edit.screen.active{height:100%;min-height:0;overflow:hidden}
.app[data-kind="report"]:has(#edit.screen.active) .edit-layout{height:100%;min-height:0;margin:0;grid-template-columns:minmax(0,1fr) 320px;gap:0}
.app[data-kind="report"]:has(#edit.screen.active) .edit-preview{position:relative;height:100%;min-height:0;overflow:hidden;display:flex;flex-direction:column;padding:12px 18px 68px;background:#17151d;border:1px solid #302b39;border-right:0;border-radius:14px 0 0 14px}
.app[data-kind="report"]:has(#edit.screen.active) .workspace-label,.app[data-kind="report"]:has(#edit.screen.active) #artifactWorkspace>.section-title,.app[data-kind="report"]:has(#edit.screen.active) #selectHint,.app[data-kind="report"]:has(#edit.screen.active) #artifactWorkspace>.hint{display:none}
.app[data-kind="report"]:has(#edit.screen.active) #workspaceViews{flex:none;margin:0 0 12px}
.app[data-kind="report"]:has(#edit.screen.active) #artifactWorkspace{position:relative;display:flex;flex:1;flex-direction:column;min-height:0}
.app[data-kind="report"]:has(#edit.screen.active) #editReport{display:flex;flex:1;align-items:stretch;justify-content:center;width:100%;min-height:0;overflow:hidden}
.app[data-kind="report"]:has(#edit.screen.active) #editReport .real-report{width:min(100%,1180px);height:100%;min-height:0;margin:0;border:0;border-radius:11px;background:#fff;box-shadow:0 16px 48px #0006}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel{height:100%;min-height:0;overflow:auto;padding:0;background:#201e27;border:1px solid #302b39;border-left-color:#3a3546;border-radius:0 14px 14px 0;box-shadow:none}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel>.section-title,.app[data-kind="report"]:has(#edit.screen.active) .edit-panel>.section-sub{display:none}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel:before{display:none}.app[data-kind="report"]:has(#edit.screen.active) .report-panel-header{position:sticky;top:0;z-index:4;display:flex;align-items:center;justify-content:space-between;min-height:45px;padding:0 14px;border-bottom:1px solid var(--line);background:#201e27;color:var(--ink);font-size:13px}.app[data-kind="report"]:has(#edit.screen.active) .report-panel-header[hidden]{display:none}.app[data-kind="report"]:has(#edit.screen.active) .report-panel-header button,.report-composer-head button{width:28px;height:28px;border:0;border-radius:7px;background:#302b39;color:#d9d2e1;font-size:20px;line-height:1;cursor:pointer}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel>.group{margin:0;padding:14px 16px;border:0;border-bottom:1px solid var(--line)}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #deckSaveState{position:sticky;top:44px;z-index:2;margin:0;padding:8px 16px;background:#201e27;border-bottom:1px solid var(--line)}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #targets{max-height:28vh}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools{bottom:14px}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools .export-control{position:relative;flex:none}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools #exportToggle{min-width:max-content;min-height:34px;padding:0 12px;border:0;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px;white-space:nowrap}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools .export-menu{top:auto;right:0;bottom:calc(100% + 9px)}
@media(max-width:1100px){.app[data-kind="report"]{grid-template-columns:170px minmax(0,1fr)}.app[data-kind="report"]:has(#edit.screen.active) .edit-layout{grid-template-columns:minmax(0,1fr) 286px}.app[data-kind="report"]:has(#edit.screen.active)>.main{padding-right:10px;padding-left:10px}}
@media(max-width:850px){.app[data-kind="report"]:has(#edit.screen.active) .edit-layout{position:relative;grid-template-columns:minmax(0,1fr)}.app[data-kind="report"]:has(#edit.screen.active) .edit-preview{border-right:1px solid #302b39;border-radius:14px}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel{display:flex;flex-direction:column;position:absolute;z-index:10;top:0;right:0;width:min(330px,calc(100vw - 150px));height:100%;border:1px solid #3a3546;border-radius:14px;box-shadow:-12px 0 36px #0008}}
@media(max-width:700px){.app[data-kind="report"]{grid-template-columns:1fr}.app[data-kind="report"]>.sidebar{display:none}.app[data-kind="report"]:has(#edit.screen.active)>.main{padding:10px}.app[data-kind="report"]:has(#edit.screen.active)>.main>.top{gap:8px}.app[data-kind="report"]:has(#edit.screen.active)>.main>.top h1{font-size:18px}.app[data-kind="report"]:has(#edit.screen.active) .edit-preview{padding:10px 10px 62px}.app[data-kind="report"].report-agent-open:has(#edit.screen.active) .edit-panel{width:min(340px,94vw)}}

/* Give the narrow-screen report inspector enough room for readable target cards. */
@media(max-width:850px){.app[data-kind="report"]:has(#edit.screen.active) .edit-panel{right:8px;top:8px;width:min(440px,calc(100vw - 24px));height:calc(100% - 16px);border-radius:16px;background:#211e28;box-shadow:-10px 0 34px #0007}.app[data-kind="report"]:has(#edit.screen.active) .report-panel-header{min-height:54px;padding:0 18px;font-size:14px}.app[data-kind="report"]:has(#edit.screen.active) .report-panel-header button{display:grid;place-items:center;flex:none;width:36px;height:36px;padding:0;border:1px solid #51495e;border-radius:10px;background:#302b39;color:#f5f1fb;font:500 22px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #deckSaveState{top:53px;padding:9px 18px;font-size:12px}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel>.group{padding:16px 18px}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #targets{gap:8px;max-height:34vh}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #targets .target{padding:12px 13px;border-radius:11px}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #targets .target b{font-size:13px;line-height:1.35}.app[data-kind="report"]:has(#edit.screen.active) .edit-panel #targets .target small{margin-top:5px;font-size:11px;line-height:1.45}}

/* Keep the Report stage fitted to the viewport and reserve a real row for its actions. */
.app[data-kind="report"]:has(#edit.screen.active){height:100vh;height:100dvh;min-height:0;grid-template-rows:minmax(0,1fr);align-items:stretch}
.app[data-kind="report"]:has(#edit.screen.active)>.main{height:100vh;height:100dvh;min-height:0;grid-template-rows:auto auto minmax(0,1fr)}
.app[data-kind="report"]:has(#edit.screen.active) #edit.screen.active{display:block;height:100%;min-height:0}
.app[data-kind="report"]:has(#edit.screen.active) .edit-layout{height:100%;min-height:0}
.app[data-kind="report"]:has(#edit.screen.active) .edit-panel{height:100%;max-height:none;align-self:stretch}
.app[data-kind="report"]:has(#edit.screen.active) .edit-preview{min-height:0;padding-bottom:14px}
.app[data-kind="report"]:has(#edit.screen.active) #artifactWorkspace{min-height:0}
.app[data-kind="report"]:has(#edit.screen.active) #editReport{order:1;min-height:0}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools{position:relative;inset:auto;order:2;align-self:center;transform:none;flex:none;margin:12px 0 0;max-width:100%}
.app[data-kind="report"]:has(#edit.screen.active) #editReport .real-report{height:100%;min-height:0}
.app[data-kind="report"].report-agent-open:has(#edit.screen.active)>.main{height:100vh;height:100dvh;grid-template-rows:minmax(0,1fr)}
.app[data-kind="report"].report-agent-open:has(#edit.screen.active) .edit-preview{padding:14px 18px}
@media(max-width:700px){.app[data-kind="report"]:has(#edit.screen.active)>.main{height:100vh;height:100dvh}.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools{margin-top:9px}}

/* Keep common Report editing visible and disclose optional theme choices on demand. */
.app[data-kind="report"]:has(#edit.screen.active) .theme-group{padding-top:12px;padding-bottom:12px}
.app[data-kind="report"]:has(#edit.screen.active) .theme-group>summary{display:list-item;cursor:pointer;list-style:disclosure-closed;margin:0;color:#d9d2e1}
.app[data-kind="report"]:has(#edit.screen.active) .theme-group[open]>summary{list-style:disclosure-open;margin-bottom:12px}
.app[data-kind="report"]:has(#edit.screen.active) #deckAgentRouteHint,.app[data-kind="report"]:has(#edit.screen.active) #deckAgentRouteButton{display:none}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools{gap:6px;padding:5px}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools>button{display:inline-flex;align-items:center;justify-content:center;flex:none;width:auto;min-width:max-content;height:34px;min-height:34px;padding:0 11px;border:0;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px;font-weight:500;line-height:1;white-space:nowrap}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools>button:hover{background:#43384f;color:#fff}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools #reportAskAgent{background:#302b39;color:#eee8f6;font-weight:500}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools #reportAskAgent:hover{background:#43384f;color:#fff}
.app[data-kind="report"]:has(#edit.screen.active) .report-stage-tools #exportToggle{height:34px;min-height:34px;padding:0 11px;border:0;border-radius:9px;background:#302b39;color:#eee8f6;font-size:12px;font-weight:500;line-height:1}
.app[data-kind="report"]:has(#edit.screen.active) .theme-plan-button,.app[data-kind="report"]:has(#edit.screen.active) .theme-confirm-button{min-height:34px;margin-top:12px;padding:0 12px;font-size:11px}
.app[data-kind="report"]:has(#edit.screen.active) .theme-plan-button:disabled{opacity:.45;cursor:default}
.app[data-kind="report"]:has(#edit.screen.active) .theme-plan-summary{white-space:pre-line;color:#d9d2e1;font-size:11px;line-height:1.6}
.report-composer-dock{display:none}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock{display:block;order:2;flex:none;width:min(760px,100%);margin:10px auto 0;padding:8px 10px 9px;border:1px solid #3a3546;border-radius:15px;background:#24212b;box-shadow:0 8px 24px #0003}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock[hidden]{display:none}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-stage-tools #reportOpenProperties[hidden]{display:none!important}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-head{display:flex;justify-content:space-between;align-items:center;margin:0 2px 5px;color:#aaa2b8;font-size:10px}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock .conversation-composer{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px;margin:0;padding:0;border:0;background:transparent}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock .conversation-scope{display:none!important}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock .conversation-scope label{display:none}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock textarea{box-sizing:border-box;min-height:42px;max-height:110px;resize:vertical;padding:10px 12px;border:1px solid #494254;border-radius:11px;background:#1c1a22;color:#f2edf8;font:inherit;font-size:12px;line-height:1.45}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock .conversation-actions{display:contents}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock .conversation-actions small{display:none}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock #conversationSend{align-self:end;width:42px;min-width:42px;height:42px;min-height:42px;padding:0;border-radius:50%;font-size:0}.app:is([data-kind="report"],[data-kind="deck"]):has(#edit.screen.active) .report-composer-dock #conversationSend:after{content:'↑';font-size:22px}.app[data-kind="report"].report-inspector-closed:has(#edit.screen.active) #reportPanelHeader{display:none}
.app[data-kind="deck"] .report-composer-dock{position:absolute;z-index:7;left:50%;bottom:78px;transform:translateX(-50%);width:min(760px,calc(100% - 32px));margin:0}.app[data-kind="deck"] .report-panel-header{display:flex;align-items:center;justify-content:space-between;min-height:50px;padding:0 16px;border-bottom:1px solid var(--line);font-size:13px}.app[data-kind="deck"] .report-panel-header[hidden]{display:none}.app[data-kind="deck"] .report-panel-header button{width:28px;height:28px;padding:0;border:0;border-radius:7px;background:#302b39;color:#eee8f6;font-size:20px;cursor:pointer}.app[data-kind="deck"].deck-agent-open .edit-panel>.report-panel-header{flex:none}.app[data-kind="deck"].deck-agent-open .edit-panel{display:flex;flex-direction:column}.app[data-kind="deck"].deck-agent-open .edit-panel>.conversation{flex:1;height:auto}.app[data-kind="deck"].deck-inspector-closed .edit-layout{grid-template-columns:minmax(0,1fr)}.app[data-kind="deck"].deck-inspector-closed .edit-panel{display:none}.app[data-kind="deck"] .deck-stage-tools #deckOpenProperties{width:auto;min-width:max-content;padding:0 11px;background:#302b39;font-size:12px}.app[data-kind="deck"] .deck-stage-tools #deckOpenProperties[hidden]{display:none}@media(max-width:760px){.app[data-kind="deck"].deck-agent-open .edit-panel{display:flex}}
`
