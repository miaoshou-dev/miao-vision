export const reviewUiRuntime = String.raw`
const $ = id => document.getElementById(id);
const ui = { runs: [], currentId: '', baseId: '', targetId: '', moduleIds: [], intent: 'conclusion', themeId: '', themeRunId: '', themeTargetPath: '', themeOptionsRun: '', themeOptions: null, revision: null, signature: null, titleSourceReady: false, language: localStorage.getItem('miao-review-language') === 'en' ? 'en' : 'zh' };
const messages = {
  zh: { posterTitle:'海报标题', posterSubtitle:'海报副标题', posterFooter:'海报来源', posterCopy:'海报文案', posterChart:'海报图表', chooseArtifact:'选择交付物', exportCurrent:'导出当前版本 ▾', exportPreparing:'正在生成导出文件…', exportFailed:'导出失败', exportEmpty:'当前版本暂无可导出的格式', exportPptx:'PPTX · 图片式', slide:'幻灯片', slideTitle:'页标题', slideClaim:'核心主张', slideSubtitle:'封面副标题', slideByline:'署名 / 日期', deckHint:'选择右侧幻灯片、页标题、核心主张或图表，预览会切换到对应页。', deckGuideEdit:'打开“修改内容”，选幻灯片、页标题、核心主张或图表。预览会跳到对应页，编辑请求后复制给 Agent。', guideExportTitle:'导出当前版本', guideExportBody:'选中左侧版本后，使用右上角导出菜单下载该版本支持的格式。', guideOpen:'使用指南', guideClose:'关闭指南', guideEyebrow:'快速上手', guideTitle:'从查看版本到发起修改', guideCompareTitle:'比较版本', guideCompareBody:'左侧选版本，再用 A / B 选择要比较的两版。查看产物预览和下方的变化详情。', guideEditTitle:'修改一个模块', guideEditBody:'打开“修改内容”，选择主标题后向 Agent 描述修改；审阅候选并确认后生成新版本。', guideNote:'复制请求不会直接改文件。Agent 修改 Spec、验证并渲染后，新产物会显示为子版本。', mainFeatures:'主要功能', editableRequest:'可编辑修改请求', project:'当前产物', history:'版本记录', localReview:'● 本地审稿', localNote:'版本、Spec 与成品保存在本机。主标题修改需审阅候选并确认。', intro:'查看每次修订的变化，或选中一个模块提出下一次修改。', openCurrent:'预览当前版本 ↗', compareTab:'版本比较', editTab:'修改内容', changeDetails:'变化详情', previewNote:'预览显示已渲染的真实 HTML 产物。', currentModules:'当前版本 · 可选中的模块', selectHint:'选择要修改的报告内容，再点「问 Agent」描述你的需求。', highlightHint:'高亮只用于选中目标，实际修改仍需经过 Spec 验证。', editThis:'修改当前作品', scopeHint:'选择标题、图表等内容，生成限定范围的修改请求；主题设置应用于整份作品。', targetModule:'目标模块', editIntent:'修改意图', agentRequest:'发送给 Agent 的请求，可编辑', scopedRevision:'限定模块 · 验证后生成子版本', copyRequest:'复制修改请求', baseline:'基准 A', comparison:'对比 B', swapVersions:'交换比较版本', conclusion:'突出结论', shorter:'更简洁', custom:'自定义要求', initial:'初版', revision:'修订', verified:'已验证', localFile:'本地文件', verifiedEvidence:'✓ 证据已验证', pendingEvidence:'○ 证据待验证', noPreview:'此版本还没有可预览的产物。', none:'无', unchanged:'未变化', modified:'已修改', uncertain:'待确认', title:'主标题', theme:'主题', chart:'图表', insight:'洞察', evidence:'证据', data:'数据', specChanged:'内容已变，当前模块摘要没有更细的定位', fingerprintSame:'数据指纹一致', fingerprintChanged:'数据指纹发生变化', fingerprintMissing:'缺少数据指纹', changesFound:n=>'发现 '+n+' 处模块变化', changesCount:n=>n+' 处变化', changesUnknown:'Spec 已变，模块变化待定位', noChanges:'两个版本没有检测到模块变化', bothVerified:'两个版本的证据检查均已通过。下方显示模块变化和真实产物。', needsReview:'至少一个版本未通过完整证据检查。', dataSame:'数据未变', dataChanged:'数据已变', dataUnknown:'数据未知', evidenceVerified:'证据已验证', evidencePending:'证据待复核', compareUnavailable:'比较暂不可用', compareFailed:'无法比较这两个版本', awaitingArtifact:'等待产物渲染完成', noModules:'这个版本暂无可定位的模块。', reportTitle:'主标题', sourceSpec:'源 Spec', artifactPath:'产物路径', locateSpec:'请先定位源 Spec。', targetPath:'目标路径', currentContent:'当前内容', evidenceIds:'相关证据 ID', promptConclusion:'突出已经验证的主要结论，不引入新数字。', promptShorter:'缩短文字并保留原意。', promptCustom:'请在这里写下具体修改要求。', promptEnd:'只修改这个模块，保留数据与其他已验证内容。验证后渲染为该版本的子版本。', readFailed:'无法读取版本记录', firstArtifact:'等待第一个产物', noHistory:'还没有版本记录', startWorkflow:'运行 Miao Vision 工作流后，版本和产物会出现在这里。', disconnected:'Viewer 连接中断', noArtifact:'产物还未生成', chooseModule:'请先选择可修改的模块', copied:'修改请求已复制', copyManually:'请手动复制选中的文字', settings:'⚙　设置',settingsDescription:'设置 Viewer 的全局显示语言。',languageSetting:'显示语言',saveSettings:'保存设置',homeNew:'＋　新建作品',homeSearch:'⌕　搜索',homeLibrary:'▦　作品库',homeTemplates:'◇　分析方案',homeTitle:'工作台',homeIntro:'在本机创建、整理并审阅数据作品。',templateHeading:'按分析目标选择方案',templateHint:'先选用途，再生成作品',createRecurringLabel:'生成后设为周期报告',inputPathHint:'选择文件或输入绝对路径',homeSideNote:'本地 Viewer\n作品和输入保存在本机',descReport:'指标、图表与证据洞察',descPoster:'一页呈现数据故事',descDeck:'面向汇报的浏览器幻灯片',descProject:'任务快照与项目进展',createHelp:'通过现有 CLI 分析、验证并生成本地作品。',dataFile:'本地数据文件',chooseFile:'选择文件',fileSupport:'支持 CSV、TSV、Excel 和 JSON，最大 50 MB。所选文件会复制到本地 Viewer 工作目录。',intentQuestion:'你想了解什么？',intentPlaceholder:'例如：分析各区域销售趋势',templateLabel:'选择分析方案',projectConfig:'项目配置文件',periodStart:'周期开始',periodEnd:'周期结束',createNote:'生成文件写入当前 Viewer 工作目录的 .miao-viewer 文件夹。请选择符合数据内容的方案；项目报告还需要项目配置文件。',recurringSetupTitle:'设为周期报告',recurringFirstDescription:'当前报告将作为首期，已有修订保留。',reportName:'报告名称',frequency:'更新频率',weekly:'每周',monthly:'每月',quarterly:'每季度',customFrequency:'自定义',firstStart:'首期开始',firstEnd:'首期结束',mappingNote:'将保存报告结构和字段映射；不会自动定时生成。',checkSetup:'检查设置',confirmSetup:'确认设置',recurringUpdateTitle:'更新下一期',periodData:'本期数据',projectSnapshotNote:'沿用已保存的字段映射和报告结构。项目报告需要完整任务快照。',checkGenerate:'检查并生成',compareTitle:'跨期比较',baselinePeriod:'基准周期',comparisonPeriod:'比较周期',changesThisPeriod:'本期变化',noPeriodChanges:'没有可展示的变化。',projectPeriodChanges:'任务变化来自两期完整快照。缺失任务不能认定完成。',evidencePeriodChanges:'变化来自保存的证据比较结果。',cancel:'取消',saveDraft:'保存草稿',submitCreate:'生成作品',homeWorks:'作品',homeOptions:'分析方案',createHeading:'开始创作',createHint:'选择一种作品类型',typeReport:'数据报告',typePoster:'数据海报',typeDeck:'演示文稿',typeProject:'项目报告',recentWorks:'最近作品',all:'全部',reports:'报告',poster:'海报',projects:'项目',recurring:'周期报告',recurringBack:'← 返回作品库',recurringPeriods:'报告周期',recurringLabel:'周期报告',updateNext:'＋ 更新下一期',editCurrent:'编辑本期',comparePrevious:'与上期比较',thisPeriod:'本期概况',periodVersions:'本期版本',reviewHome:'返回审阅',askAgent:'Agent 对话',compareVersions:'版本比较',versionCount:n=>n+' 个版本' },
  en: { posterTitle:'Poster title', posterSubtitle:'Poster subtitle', posterFooter:'Poster source', posterCopy:'Poster copy', posterChart:'Poster chart', chooseArtifact:'Choose artifact', exportCurrent:'Export version ▾', exportPreparing:'Preparing export…', exportFailed:'Export failed', exportEmpty:'No export format for this version', exportPptx:'PPTX · image slides', slide:'Slide', slideTitle:'Slide title', slideClaim:'Key claim', slideSubtitle:'Cover subtitle', slideByline:'Byline / date', deckHint:'Select a slide, slide title, key claim, or chart on the right to jump to that page.', deckGuideEdit:'Open Edit content and select a slide, slide title, key claim, or chart. The preview jumps to that page. Edit the request and copy it for your agent.', guideExportTitle:'Export a version', guideExportBody:'Select a version on the left, then use the export menu to download its available formats.', guideOpen:'How to use', guideClose:'Close guide', guideEyebrow:'QUICK START', guideTitle:'From review to revision', guideCompareTitle:'Compare versions', guideCompareBody:'Choose a version on the left, then select A and B. Review both artifacts and the changes below.', guideEditTitle:'Edit one module', guideEditBody:'Select the report title and ask your agent for a revision. Review and confirm the candidate to create a new version.', guideNote:'Copying a request does not change files. After your agent edits the Spec, validates, and renders it, the result appears as a child version.', mainFeatures:'Main features', editableRequest:'Editable change request', project:'Current artifact', history:'Version history', localReview:'● Local review', localNote:'Versions, Specs, and artifacts stay on this computer. Review and confirm title candidates before publishing.', intro:'Compare revisions or select a module for the next change.', openCurrent:'Open current version ↗', compareTab:'Compare versions', editTab:'Edit content', changeDetails:'Change details', previewNote:'Previews show the rendered HTML artifacts.', currentModules:'Current version · Select a module', selectHint:'Select report content, then ask Agent to describe the change.', highlightHint:'Highlighting only selects a target. Changes still require Spec validation.', editThis:'Edit this artifact', scopeHint:'Select a title, chart, or other content for a scoped request. Theme settings apply to the entire artifact.', targetModule:'Target module', editIntent:'Edit intent', agentRequest:'Request for your agent, editable', scopedRevision:'Scoped edit · Validate and create a child version', copyRequest:'Copy request', baseline:'Baseline A', comparison:'Compare B', swapVersions:'Swap versions', conclusion:'Highlight conclusion', shorter:'Make concise', custom:'Custom request', initial:'Initial', revision:'Revision', verified:'Verified', localFile:'Local file', verifiedEvidence:'✓ Evidence verified', pendingEvidence:'○ Evidence pending', noPreview:'No artifact is available for this version yet.', none:'None', unchanged:'Unchanged', modified:'Modified', uncertain:'Uncertain', title:'Main title', theme:'Theme', chart:'Chart', insight:'Insight', evidence:'Evidence', data:'Data', specChanged:'Spec changed, but the module summary cannot pinpoint it', fingerprintSame:'Data fingerprints match', fingerprintChanged:'Data fingerprint changed', fingerprintMissing:'Data fingerprint unavailable', changesFound:n=>n+' module change'+(n===1?'':'s')+' found', changesCount:n=>n+' change'+(n===1?'':'s'), changesUnknown:'Spec changed; module changes need inspection', noChanges:'No module changes detected between these versions', bothVerified:'Evidence checks passed for both versions. Module changes and artifacts appear below.', needsReview:'At least one version has not passed all evidence checks.', dataSame:'Data unchanged', dataChanged:'Data changed', dataUnknown:'Data unknown', evidenceVerified:'Evidence verified', evidencePending:'Evidence needs review', compareUnavailable:'Comparison unavailable', compareFailed:'Could not compare these versions', awaitingArtifact:'Waiting for the artifact to render', noModules:'No addressable modules are available for this version.', reportTitle:'Main title', sourceSpec:'Source Spec', artifactPath:'Artifact path', locateSpec:'Locate its source Spec first.', targetPath:'Target path', currentContent:'Current content', evidenceIds:'Related evidence IDs', promptConclusion:'Emphasize the main verified conclusion without adding new figures.', promptShorter:'Make the text shorter while preserving its meaning.', promptCustom:'Describe the exact change here.', promptEnd:'Change only this module. Preserve the data and other verified content. Validate, then render a child version of this run.', readFailed:'Could not load version history', firstArtifact:'Waiting for the first artifact', noHistory:'No versions yet', startWorkflow:'Run a Miao Vision workflow to see versions and artifacts here.', disconnected:'Viewer connection lost', noArtifact:'The artifact has not been generated yet', chooseModule:'Select a module first', copied:'Request copied', copyManually:'Select the text and copy it manually', settings:'⚙　Settings',settingsDescription:'Set the display language for the entire Viewer.',languageSetting:'Display language',saveSettings:'Save settings',homeNew:'＋　New work',homeSearch:'⌕　Search',homeLibrary:'▦　Library',homeTemplates:'◇　Analysis options',homeTitle:'Workspace',homeIntro:'Create, organize, and review local data artifacts.',templateHeading:'Choose an analysis plan',templateHint:'Choose a purpose, then create an artifact',createRecurringLabel:'Make this a recurring report after generation',inputPathHint:'Choose a file or enter an absolute path',homeSideNote:'Local Viewer\nArtifacts and inputs stay on this computer',descReport:'Metrics, charts, and evidence-backed insights',descPoster:'Tell a data story on one page',descDeck:'Browser slides for presentations',descProject:'Task snapshots and project progress',createHelp:'Uses the existing CLI to analyze, validate, and generate a local artifact.',dataFile:'Local data file',chooseFile:'Choose file',fileSupport:'CSV, TSV, Excel, and JSON up to 50 MB. Files are copied into the local Viewer workspace.',intentQuestion:'What would you like to learn?',intentPlaceholder:'For example: analyze sales trends by region',templateLabel:'Analysis plan',projectConfig:'Project configuration file',periodStart:'Period start',periodEnd:'Period end',createNote:'Artifacts are written to .miao-viewer in the current Viewer workspace. Choose a plan that fits the data. Project reports also need a project configuration file.',recurringSetupTitle:'Set up recurring report',recurringFirstDescription:'This report becomes the first period. Existing revisions are retained.',reportName:'Report name',frequency:'Update frequency',weekly:'Weekly',monthly:'Monthly',quarterly:'Quarterly',customFrequency:'Custom',firstStart:'First period starts',firstEnd:'First period ends',mappingNote:'The report structure and field mapping are saved. Reports are not generated automatically.',checkSetup:'Review setup',confirmSetup:'Confirm setup',recurringUpdateTitle:'Update next period',periodData:'Period data',projectSnapshotNote:'The saved field mapping and report structure are reused. Project reports require a complete task snapshot.',checkGenerate:'Review and generate',compareTitle:'Period comparison',baselinePeriod:'Baseline period',comparisonPeriod:'Comparison period',changesThisPeriod:'Changes this period',noPeriodChanges:'No changes to show.',projectPeriodChanges:'Task changes come from the complete snapshots. Missing tasks are not treated as complete.',evidencePeriodChanges:'Changes come from the saved evidence comparison.',cancel:'Cancel',saveDraft:'Save draft',submitCreate:'Create artifact',homeWorks:'Works',homeOptions:'Analysis options',createHeading:'Create an artifact',createHint:'Choose an artifact type',typeReport:'Report',typePoster:'Poster',typeDeck:'Presentation',typeProject:'Project report',recentWorks:'Recent work',all:'All',reports:'Reports',poster:'Posters',projects:'Projects',recurring:'Recurring reports',recurringBack:'← Back to library',recurringPeriods:'Reporting periods',recurringLabel:'Recurring report',updateNext:'＋ Update next period',editCurrent:'Edit period',comparePrevious:'Compare with previous',thisPeriod:'This period',periodVersions:'Period versions',reviewHome:'Back to review',askAgent:'Ask Agent',compareVersions:'Compare versions',versionCount:n=>n+' version'+(n===1?'':'s') }
};
const t = key => messages[ui.language][key];
function applyLanguage() {
  document.documentElement.lang = ui.language === 'en' ? 'en' : 'zh-CN';
  document.querySelectorAll('[data-i18n]').forEach(node => { if (['selectHint','scopedRevision'].includes(node.dataset.i18n)) return; const value=t(node.dataset.i18n);if(value===undefined)return;if(node.tagName==='LABEL'&&node.firstChild?.nodeType===Node.TEXT_NODE)node.firstChild.nodeValue=value;else node.textContent=value; });
  document.querySelectorAll('[data-i18n-aria]').forEach(node => node.setAttribute('aria-label', t(node.dataset.i18nAria)));
  document.querySelectorAll('[data-i18n-title]').forEach(node => node.title = t(node.dataset.i18nTitle));
  document.querySelectorAll('[data-i18n-placeholder]').forEach(node => node.placeholder = t(node.dataset.i18nPlaceholder));
  document.querySelectorAll('#intents .chip').forEach(node => { node.textContent = t(node.dataset.intent); node.classList.toggle('active', node.dataset.intent === ui.intent); });
  const languageToggle=$('languageToggle');if(languageToggle){languageToggle.textContent=ui.language==='en'?'中文':'English';languageToggle.setAttribute('aria-label',ui.language==='en'?'切换到中文':'Switch to English')}
  const languageSelect=$('viewerLanguageSelect');if(languageSelect)languageSelect.value=ui.language;
}
const current = () => ui.runs.find(run => run.runId === ui.currentId);
function family() {
  let run = current(); if (!run) return [];
  const visited = new Set();
  while (run.parentRunId && !visited.has(run.runId)) {
    visited.add(run.runId);
    const parent = ui.runs.find(item => item.runId === run.parentRunId);
    if (!parent) break;
    run = parent;
  }
  const ids = new Set([run.runId]);
  let changed = true;
  while (changed) { changed = false; for (const item of ui.runs) if (item.parentRunId && ids.has(item.parentRunId) && !ids.has(item.runId)) { ids.add(item.runId); changed = true; } }
  return ui.runs.filter(item => ids.has(item.runId)).reverse();
}
const label = run => run?.artifact?.composition?.poster?.find(item => item.kind === 'posterTitle')?.title || run?.artifact?.composition?.title?.title || run?.title || 'Untitled artifact';
const short = value => value && value.length > 27 ? value.slice(0, 20) + '…' : value;
const date = run => new Date(run.startedAt).toLocaleString((ui.language === 'en' ? 'en-US' : 'zh-CN'), { month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit' });
const artifactUrl = run => '/artifacts/' + encodeURIComponent(run.runId) + '/primary?revision=' + (run.artifact?.sequence ?? 0);
function setText(id, value) { document.getElementById(id).textContent = value; }
function toast(message) { const node = $('toast'); node.textContent = message; node.classList.add('show'); clearTimeout(ui.toastTimer); ui.toastTimer = setTimeout(() => node.classList.remove('show'), 2200); }
function toggleTarget(key) { ui.moduleIds = ui.moduleIds.includes(key) ? ui.moduleIds.filter(item => item !== key) : [...ui.moduleIds, key]; ui.revision = null; }
function clearRevision() { ui.moduleIds = []; ui.revision = null; ui.themeId = ''; ui.themeRunId = ''; ui.themeTargetPath = ''; }
function renderRevisionPlan() {
  const host = $('revisionPlan'), confirm = $('confirmPlan'), state = $('revisionState'), revision = ui.revision;
  host.hidden = !revision; confirm.hidden = !revision || revision.plan.status !== 'draft';
  const themePlan = Boolean(revision?.request?.theme), themeSummary = $('themePlanSummary'), themeConfirm = $('themeConfirmButton'), themeCreate = $('themePlanButton');
  if (themeSummary && themeConfirm && themeCreate) { themeSummary.hidden = !themePlan; themeConfirm.hidden = !themePlan || revision.plan.status !== 'draft'; themeCreate.hidden = themePlan; if (themePlan) themeSummary.textContent = revision.plan.summary + '\n' + revision.plan.changes.join('\n') + '\n' + (revision.plan.status === 'confirmed' ? '计划已确认。打开 Agent 后发送请求，验证通过会保存为新版本。' : '计划尚未确认，确认前不会更改作品。'); }
  if (!revision) { state.textContent = ui.language === 'en' ? 'Generate a plan, then confirm it before your Agent applies it.' : '先生成计划，确认后再交由 Agent 执行。'; return; }
  const plan = revision.plan; state.textContent = plan.status === 'confirmed' ? (ui.language === 'en' ? 'Confirmed. Send the prepared request below so your Agent can apply and validate the revision.' : '计划已确认。请发送下方请求，由 Agent 应用并验证修订。') : (ui.language === 'en' ? 'Review this plan before confirmation. No file has changed.' : '请先审阅计划。确认前不会修改文件。');
  host.textContent = plan.summary + '\n' + plan.changes.join('\n') + '\n' + (plan.risks.length ? plan.risks.join('\n') : '');
}
async function createRevisionPlan() {
  const run = current(); if (!run?.artifact || (!ui.moduleIds.length && !(ui.themeRunId === run.runId && ui.themeId))) return toast(t('chooseModule'));
  let items = []; try { const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/spec-map'); const body = await response.json(); items = body.value?.items || []; } catch { return toast(t('readFailed')); }
  const targets = items.filter(item => ui.moduleIds.includes(item.kind + ':' + item.id));
  if (!targets.length && !(ui.themeRunId === run.runId && ui.themeId)) return toast(t('chooseModule'));
  const theme = ui.themeRunId === run.runId && ui.themeId ? { id: ui.themeId, path: ui.themeTargetPath } : undefined;
  try {
    const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/revisions', { method:'POST', headers:{ 'content-type':'application/json' }, body: JSON.stringify({ instruction: $('prompt').value.trim(), targets, ...(theme ? { theme } : {}) }) });
    const body = await response.json(); if (!response.ok) throw Error(body.message || 'Revision plan failed'); ui.revision = body.value; renderRevisionPlan(); toast(ui.language === 'en' ? 'Revision plan created' : '已生成修订计划');
  } catch (error) { toast(error.message); }
}
async function confirmRevisionPlan() {
  const revision = ui.revision; if (!revision) return;
  try { const response = await fetch('/api/revisions/' + encodeURIComponent(revision.request.revisionId) + '/confirm', { method:'POST' }); const body = await response.json(); if (!response.ok) throw Error(body.message || 'Revision confirmation failed'); ui.revision = body.value; renderRevisionPlan(); if (revision.request.theme && !revision.request.targets.length) { $('conversationWhole').checked = true; $('conversationWhole').dispatchEvent(new Event('change')); } $('conversationInput').value = '请应用已确认的组件修订，并运行 Spec 验证后生成子版本。Revision ID: ' + revision.request.revisionId; $('conversationInput').focus({preventScroll:true}); toast('计划已确认 · 可发送给 Agent 执行'); } catch (error) { toast(error.message); }
}
function preview(id, run) {
  const host = $(id);
  if (!run?.artifact) { host.textContent = t('noPreview'); return; }
  const url = artifactUrl(run), existing = host.querySelector('iframe');
  if (existing?.getAttribute('src') === url) return existing;
  host.replaceChildren();
  const frame = document.createElement('iframe'); frame.className = 'real-report' + (run.kind === 'deck' ? ' deck-preview' : ''); frame.title = label(run); frame.src = url;
  if (run.kind === 'deck') frame.addEventListener('load', () => { try {
    const style = frame.contentDocument.createElement('style'); style.textContent = '.slide-canvas{flex-shrink:0!important}'; frame.contentDocument.head.appendChild(style);
  } catch { /* A cross-origin artifact cannot be restyled inside the preview. */ } });
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups'); host.appendChild(frame); return frame;
}
function renderVersions() {
  const runs = family(), list = $('versionList'); list.replaceChildren();
  const rootId = run => { const seen = new Set(); while (run?.parentRunId && !seen.has(run.runId)) { seen.add(run.runId); run = ui.runs.find(item => item.runId === run.parentRunId) || run; if (seen.has(run.runId)) break; } return run?.runId; };
  const picker = $('artifactSelect'), roots = new Set(); picker.replaceChildren();
  for (const run of ui.runs) {
    const id = rootId(run); if (!id || roots.has(id)) continue; roots.add(id);
    const option = document.createElement('option'); option.value = id;
    option.textContent = (run.kind === 'deck' ? 'Deck' : run.kind === 'report' ? 'Report' : 'Article') + ' · ' + short(label(run));
    picker.appendChild(option);
  }
  picker.value = rootId(current()) || '';
  picker.onchange = () => { const next = ui.runs.find(item => rootId(item) === picker.value); if (!next) return; ui.currentId = next.runId; ui.targetId = next.runId; ui.baseId = next.parentRunId || next.runId; clearRevision(); renderAll(); };
  runs.forEach((run, index) => {
    const button = document.createElement('button'); button.className = 'version' + (run.runId === ui.currentId ? ' selected' : '');
    const node = document.createElement('span'); node.className = 'node';
    const body = document.createElement('span'); const title = document.createElement('strong'); title.textContent = 'v' + (index + 1) + ' · ' + short(label(run));
    const meta = document.createElement('small'); meta.textContent = date(run) + ' · ' + (run.artifact?.verified ? t('verified') : run.status);
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = run.parentRunId ? t('revision') : t('initial');
    body.append(title, meta); button.append(node, body, tag);
    button.onclick = () => { ui.currentId = run.runId; ui.targetId = run.runId; ui.baseId = runs.find(item => item.runId === run.parentRunId)?.runId || runs.find(item => item.runId !== run.runId)?.runId || run.runId; clearRevision(); renderAll(); };
    list.appendChild(button);
  });
  setText('versionCount', t('versionCount')(runs.length));
  document.querySelector('.project b').textContent = label(runs[0] || current());
  document.querySelector('.project small').textContent = current()?.kind.toUpperCase() + ' · ' + t('localFile');
  document.querySelector('.top h1').textContent = label(runs[0] || current());
  document.querySelector('.kicker').textContent = 'Artifact review / ' + (current()?.kind ?? 'report');
  document.querySelector('[data-i18n="guideEditBody"]').textContent = current()?.kind === 'deck' ? t('deckGuideEdit') : t('guideEditBody');
  document.querySelector('.pill').textContent = current()?.artifact?.verified ? t('verifiedEvidence') : t('pendingEvidence');
}
function renderSelects() {
  const runs = family();
  for (const [id, selected] of [['baseVersion', ui.baseId], ['targetVersion', ui.targetId]]) {
    const control = $(id); control.replaceChildren();
    runs.forEach((run, index) => { const option = document.createElement('option'); option.value = run.runId; option.textContent = 'v' + (index + 1) + ' · ' + (run.parentRunId ? t('revision') : t('initial')); control.appendChild(option); });
    control.value = selected;
  }
}
function diffRow(name, before, after, type) {
  const row = document.createElement('div'); row.className = 'diff-row';
  const heading = document.createElement('strong'); heading.textContent = name;
  const content = document.createElement('span');
  if (type === 'changed') {
    const old = document.createElement('span'); old.className = 'before'; old.textContent = before || t('none');
    const arrow = document.createElement('span'); arrow.className = 'arrow'; arrow.textContent = '→';
    const next = document.createElement('span'); next.className = 'after'; next.textContent = after || t('none');
    content.append(old, arrow, next);
  } else { content.className = 'muted'; content.textContent = after; }
  const badge = document.createElement('span'); badge.className = 'badge' + (type === 'same' ? ' same' : '');
  badge.textContent = type === 'same' ? t('unchanged') : type === 'changed' ? t('modified') : t('uncertain');
  row.append(heading, content, badge); return row;
}
async function renderComparison() {
  const a = ui.runs.find(run => run.runId === ui.baseId), b = ui.runs.find(run => run.runId === ui.targetId);
  renderSelects(); if (!a || !b) return;
  setText('leftLabel', short(label(a))); setText('rightLabel', short(label(b)));
  setText('leftMeta', date(a) + ' · ' + a.runId); setText('rightMeta', date(b) + ' · ' + b.runId);
  preview('leftReport', a); preview('rightReport', b);
  try {
    const response = await fetch('/api/compare?before=' + encodeURIComponent(a.runId) + '&after=' + encodeURIComponent(b.runId));
    if (!response.ok) throw Error(t('compareFailed'));
    const body = await response.json(); if (ui.baseId !== a.runId || ui.targetId !== b.runId) return;
    const change = body.value.changes, list = $('diffRows'); list.replaceChildren(); let count = 0;
    if (change.title?.changed) { list.appendChild(diffRow(t('title'), change.title.before, change.title.after, 'changed')); count++; }
    if (change.theme?.changed) { list.appendChild(diffRow(t('theme'), change.theme.before, change.theme.after, 'changed')); count++; }
    for (const [kind, name] of [['slides',t('slide')], ['charts',t('chart')], ['insights',t('insight')], ['evidence',t('evidence')]]) {
      const group = change[kind];
      const slideLabel = (run, id) => { const item = run.artifact?.composition?.slides?.find(slide => slide.id === id); return item ? t('slide') + ' ' + (item.slideIndex + 1) + ' · ' + (item.title || id) : id; };
      const append = (id, before, after) => {
        const row = diffRow(name, before, after, 'changed');
        if (kind === 'slides') {
          const slide = b.artifact?.composition?.slides?.find(item => item.id === id) || a.artifact?.composition?.slides?.find(item => item.id === id);
          if (slide) { row.classList.add('navigable'); row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', t('slide') + ' ' + (slide.slideIndex + 1)); row.onclick = () => { for (const [frameId, run] of [['leftReport',a],['rightReport',b]]) { const frame = $(frameId).querySelector('iframe'); if (frame) focusReportTarget(frame, { kind:'slide', slideIndex:slide.slideIndex }, false, run); } }; row.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); row.click(); } }; }
        }
        list.appendChild(row); count++;
      };
      for (const id of group?.added || []) append(id, t('none'), kind === 'slides' ? slideLabel(b, id) : id);
      for (const id of group?.removed || []) append(id, kind === 'slides' ? slideLabel(a, id) : id, t('none'));
      for (const id of group?.modified || []) append(id, kind === 'slides' ? slideLabel(a, id) : id, kind === 'slides' ? slideLabel(b, id) : id + ' (' + t('revision') + ')');
    }
    if (change.specChanged && !count) list.appendChild(diffRow('Spec', '', t('specChanged'), 'unknown'));
    const data = a.artifact?.fingerprints?.dataFingerprint && b.artifact?.fingerprints?.dataFingerprint;
    const same = data && a.artifact.fingerprints.dataFingerprint === b.artifact.fingerprints.dataFingerprint;
    list.appendChild(diffRow(t('data'), '', data ? (same ? t('fingerprintSame') : t('fingerprintChanged')) : t('fingerprintMissing'), same ? 'same' : 'unknown'));
    setText('summaryTitle', count ? t('changesFound')(count) : change.specChanged ? t('changesUnknown') : t('noChanges'));
    setText('summaryDetail', a.artifact?.verified && b.artifact?.verified ? t('bothVerified') : t('needsReview'));
    setText('dataSignal', same ? t('dataSame') : data ? t('dataChanged') : t('dataUnknown'));
    setText('changeSignal', t('changesCount')(count));
    $('evidenceSignal').textContent = a.artifact?.verified && b.artifact?.verified ? t('evidenceVerified') : t('evidencePending');
  } catch (error) { setText('summaryTitle', t('compareUnavailable')); setText('summaryDetail', error.message); }
}
const intents = { conclusion:'promptConclusion', shorter:'promptShorter', custom:'promptCustom' };
function promptFor(run, items) {
  const source = run.artifact?.composition?.sourceSpecPath ? t('sourceSpec') + ': ' + JSON.stringify(run.artifact.composition.sourceSpecPath) + '. ' : t('artifactPath') + ': ' + JSON.stringify(run.artifact?.primaryPath) + '. ' + t('locateSpec') + ' ';
  const hasTheme = ui.themeRunId === run.runId && ui.themeId && ui.themeTargetPath;
  if (!items?.length && !hasTheme) return '';
  const theme = hasTheme ? (ui.language === 'en'
    ? ' Set ' + ui.themeTargetPath + ' to ' + JSON.stringify(ui.themeId) + '.'
    : ' 将 ' + ui.themeTargetPath + ' 更换为 ' + JSON.stringify(ui.themeId) + '。') : '';
  if (!items?.length) return ui.language === 'en'
    ? 'Revise Miao Vision ' + run.kind + ' run ' + run.runId + '. ' + source + theme.trim() + ' Preserve data and verified content. Validate, then render a child version of this run.'
    : '修改 Miao Vision ' + run.kind + ' 版本 ' + run.runId + '。' + source + theme.trim() + '保留数据和已验证内容。验证后渲染为该版本的子版本。';
  const scope = items.map(item => (item.kind === 'title' ? t('reportTitle') : t(item.kind) || item.kind) + ' [' + item.path + ']').join(', ');
  const evidenceIds = [...new Set(items.flatMap(item => item.evidenceIds || []))];
  const evidence = evidenceIds.length ? t('evidenceIds') + ': ' + evidenceIds.join(', ') + '. ' : '';
  const end = hasTheme
    ? (ui.language === 'en' ? ' Change only these modules and the selected theme. Preserve data and other verified content. Validate, then render a child version of this run.' : '只修改这些模块和选定主题，保留数据与其他已验证内容。验证后渲染为该版本的子版本。')
    : t('promptEnd');
  if (ui.language === 'en') return 'Revise these modules in Miao Vision ' + run.kind + ' run ' + run.runId + ': ' + scope + '. ' + source + t(intents[ui.intent]) + ' ' + evidence + theme + end;
  return '修改 Miao Vision ' + run.kind + ' 版本 ' + run.runId + ' 的这些模块：' + scope + '。' + source + t(intents[ui.intent]) + evidence + theme + end;
}
function renderThemeOptions(run, model) {
  const heading = document.querySelector('[data-i18n="themeChange"]'), hint = $('themeHint'), host = $('themeOptions');
  heading.textContent = ui.language === 'en' ? 'Change theme' : '更换主题'; host.replaceChildren();
  if (!run?.artifact) { hint.textContent = ui.language === 'en' ? 'A rendered artifact is required before choosing a theme.' : '产物渲染完成后可选择主题。'; return; }
  const themes = model?.themes || [];
  if (!themes.length) { hint.textContent = ui.language === 'en' ? 'No themes are available for this artifact.' : '当前产物没有可用主题。'; return; }
  const currentTheme = model.currentTheme ? (ui.language === 'en' ? 'Current: ' : '当前：') + model.currentTheme + ' · ' : '';
  const selectedTheme = themes.find(item => ui.themeRunId === run.runId && ui.themeId === item.id); hint.textContent = currentTheme + (selectedTheme ? (ui.language === 'en' ? 'Selected: ' + selectedTheme.label + '. Not saved yet. Generate and confirm a revision plan, then send it to Agent.' : '已选：' + selectedTheme.label + '。尚未保存。生成并确认修订计划后，发送给 Agent 执行。') : (ui.language === 'en' ? 'Choose a theme, generate and confirm a revision plan, then send it to Agent. A verified result is saved as a new version.' : '选择主题后生成并确认修订计划，再发送给 Agent。验证通过后会保存为新版本。')); const themeCreate = $('themePlanButton'); if (themeCreate) themeCreate.disabled = !selectedTheme;
  for (const theme of themes) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'theme-choice' + (ui.themeRunId === run.runId && ui.themeId === theme.id ? ' active' : '');
    button.setAttribute('aria-pressed', String(ui.themeRunId === run.runId && ui.themeId === theme.id));
    button.title = theme.id;
    const swatch = document.createElement('span'); swatch.className = 'theme-swatch'; swatch.style.setProperty('--theme-background', theme.background); swatch.style.setProperty('--theme-accent', theme.accent);
    const name = document.createElement('span'); name.textContent = theme.label;
    button.append(swatch, name);
    button.onclick = () => { ui.themeRunId = run.runId; ui.themeId = theme.id; ui.themeTargetPath = model.targetPath; ui.revision = null; renderRevisionPlan(); renderThemeOptions(run, model); renderEdit(); };
    host.appendChild(button);
  }
}
async function renderThemes(run) {
  const group = $('themeOptions').closest('.theme-group'), panel = document.querySelector('.edit-panel');
  if (group && panel) panel.insertBefore(group, panel.querySelector('.group'));
  if (ui.themeOptionsRun === run?.runId && ui.themeOptions) return renderThemeOptions(run, ui.themeOptions);
  ui.themeOptionsRun = run?.runId || ''; ui.themeOptions = null; renderThemeOptions(run, null);
  if (!run?.artifact) return;
  try {
    const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/themes');
    const body = await response.json(); if (!response.ok || ui.currentId !== run.runId) return;
    ui.themeOptionsRun = run.runId; ui.themeOptions = body.value; renderThemeOptions(run, body.value);
  } catch { if (ui.currentId === run?.runId) renderThemeOptions(run, null); }
}
function focusReportTarget(frame, item, scroll, run) {
  try {
    const doc = frame.contentDocument; if (!doc?.body) return;
    let style = doc.getElementById('miao-review-selection-style');
    if (!style) { style = doc.createElement('style'); style.id = 'miao-review-selection-style'; style.textContent = '[data-miao-review-selected]{outline:3px solid #176a69!important;outline-offset:5px!important;box-shadow:0 0 0 9px #e2f0ebbb!important;border-radius:4px;scroll-margin:24px}'; doc.head.appendChild(style); }
    doc.querySelectorAll('[data-miao-review-selected]').forEach(node => node.removeAttribute('data-miao-review-selected'));
    const selected = Array.isArray(item) ? item : [item]; let first;
    selected.forEach(currentItem => { const target = reportTarget(doc, currentItem, run); if (target) { target.setAttribute('data-miao-review-selected', ''); first ||= target; } });
    if (scroll && first) { frame.scrollIntoView({ behavior:'smooth', block:'center' }); first.scrollIntoView({ behavior:'smooth', block:'center' }); }
  } catch { /* A cross-origin artifact cannot be inspected inside the preview. */ }
}
function bindPreviewTargets(frame, items, run) {
  try {
    const doc = frame.contentDocument; if (!doc?.body) return;
    items.forEach(item => {
      let node;
      if (run.kind === 'deck') {
        const slide = doc.querySelectorAll('.slide')[item.slideIndex]; if (!slide) return;
        if (item.kind === 'slideTitle') node = slide.querySelector('h1,.slide-title');
        else if (item.kind === 'slideClaim') node = slide.querySelector('.slide-claim,.sub');
        else if (item.kind === 'slideSubtitle') { node = slide.querySelector('.slide-cover .sub'); if (!node) { const cover = slide.querySelector('.slide-cover-left'); if (cover) { node = doc.createElement('div'); node.className = 'sub'; cover.insertBefore(node, cover.querySelector('.line')); } } }
        else if (item.kind === 'slideByline') node = slide.querySelector('.slide-cover .meta');
        else if (item.kind === 'slideBullet') node = slide.querySelectorAll('.slide-pts li')[Number(/bullets\[(\d+)\]/.exec(item.path)?.[1])];
        else if (item.kind === 'slideAnnotation') node = slide.querySelector('.slide-annotation');
        else if (item.kind === 'chart') node = [...slide.querySelectorAll('[data-miao-chart]')].find(n => n.getAttribute('data-miao-chart') === item.id) || slide.querySelector('[data-chart-index="' + item.chartIndex + '"]');
        else return;
      } else node = reportTarget(doc, item, run);
      const key = item.kind + ':' + item.id;
      if (!node || node.dataset.miaoReviewTarget === key) return;
      node.dataset.miaoReviewTarget = key; node.style.cursor = 'pointer';
      node.addEventListener('click', event => { event.stopPropagation(); if (['slideTitle','slideClaim','slideSubtitle','slideByline','slideBullet','slideAnnotation','posterTitle','posterSubtitle','posterCopy','posterFooter'].includes(item.kind)) { ui.moduleIds=[key]; ui.revision=null; } else toggleTarget(key); renderEdit(); });
      node.addEventListener('dblclick', event => { if (run.kind === 'deck' && ['slideTitle','slideClaim','slideSubtitle','slideByline','slideBullet','slideAnnotation'].includes(item.kind)) { event.stopPropagation(); if (item.directEdit) beginDeckInlineEdit(node,item,run,frame,items); else { ui.moduleIds=[key]; ui.revision=null; void renderEdit(); } return; } if (!['title','posterTitle','slideTitle','slideClaim','slideSubtitle','slideByline','posterSubtitle','posterCopy','posterFooter'].includes(item.kind)) return; event.stopPropagation(); ui.moduleIds=[key];ui.revision=null;void renderEdit().then(() => { const input = ['title','posterTitle'].includes(item.kind) ? $('directTitle') : $('deckDraftText'); input.focus(); input.select(); }); });
    });
  } catch { /* A cross-origin artifact cannot expose semantic selection. */ }
}
function updateDeckPage(frame) {
  if (deckDraftState && deckDraftRun === current()?.runId) { syncDeckDraftNavigation(current(), deckDraftSlides); return; }
  try { const slides=[...frame.contentDocument.querySelectorAll('.slide')], index=slides.findIndex(node=>node.classList.contains('active')); $('deckPageCount').textContent=(index+1)+' / '+slides.length; $('deckPrevious').disabled=index<=0; $('deckNext').disabled=index<0||index>=slides.length-1; } catch { const total=document.querySelectorAll('#outlineList .slide-thumbnail').length;$('deckPageCount').textContent='1 / '+total;$('deckPrevious').disabled=true;$('deckNext').disabled=total<2; }
}
for (const [id, control] of [['deckPrevious','#btn-prev'],['deckNext','#btn-next']]) $(id).onclick=()=>{const frame=$('editReport').querySelector('iframe');try{frame?.contentDocument.querySelector(control)?.click();updateDeckPage(frame)}catch{}};
function previewLocalTextDraft(frame, run, items) {
  try {
    const doc = frame.contentDocument; if (!doc?.body) return;
    for (const item of items) {
      const textKinds = ['slideTitle','slideClaim','slideSubtitle','slideByline','slideBullet','slideAnnotation','posterSubtitle','posterCopy','posterFooter'];
      const titleKinds = ['chart','kpi','table','posterChart'];
      if (![...textKinds, ...titleKinds, 'insight'].includes(item.kind)) continue;
      let node = run.kind === 'deck' ? (() => { const slide = doc.querySelectorAll('.slide')[item.slideIndex]; return item.kind === 'slideTitle' ? slide?.querySelector('h1,.slide-title') : item.kind === 'slideClaim' ? slide?.querySelector('.slide-claim,.sub') : item.kind === 'slideSubtitle' ? slide?.querySelector('.slide-cover .sub') : item.kind === 'slideByline' ? slide?.querySelector('.slide-cover .meta') : item.kind === 'slideBullet' ? slide?.querySelectorAll('.slide-pts li')[Number(/bullets\[(\d+)\]/.exec(item.path)?.[1])] : item.kind === 'slideAnnotation' ? slide?.querySelector('.slide-annotation') : ([...slide?.querySelectorAll('[data-miao-chart]') || []].find(node => node.getAttribute('data-miao-chart') === item.id) || slide?.querySelector('[data-chart-index="' + item.chartIndex + '"]'))?.querySelector('h1,h2,h3') })() : reportTarget(doc, item, run);
      if (item.kind === 'insight') node = node;
      else if (titleKinds.includes(item.kind)) node = item.kind === 'posterChart' ? node?.querySelector('h3') : node?.querySelector('h1,h2,h3');
      if (!node) continue;
      if (node.dataset.miaoOriginalText === undefined) node.dataset.miaoOriginalText = node.textContent;
      const draft = run.kind === 'deck' ? deckTextDraft(run,item)?.value ?? null : localStorage.getItem('miao-viewer-text-draft:' + run.runId + ':' + item.path);
      node.textContent = draft ?? node.dataset.miaoOriginalText;
      node.toggleAttribute('data-miao-local-draft', draft !== null);
      node.title = draft !== null ? '本地草稿预览，未写入产物' : '';
    }
    let style=doc.getElementById('miao-local-draft-style'); if(!style){style=doc.createElement('style');style.id='miao-local-draft-style';style.textContent='[data-miao-local-draft]{outline:2px dashed #cc8d36!important;outline-offset:4px}';doc.head.append(style)}
  } catch { /* Unavailable frame or browser storage leaves the artifact unchanged. */ }
}
async function renderEdit(scrollToTarget = false) {
  const run = current(), targets = $('targets'), outline = $('outlineList'); targets.replaceChildren(); outline.replaceChildren(); $('directTitleEdit').hidden = true; $('deckDraftEdit').hidden = true; $('deckAgentRoute').hidden = true; document.querySelector('.app').dataset.poster = String(Boolean(run?.artifact?.composition?.poster?.length));
  const recurringButton = document.getElementById('recurringSetupButton'); if (recurringButton) recurringButton.hidden = run?.kind !== 'report' || Boolean(run?.artifact?.composition?.poster?.length);
  $('deckStageTools').hidden = run?.kind !== 'deck'; $('reportStageTools').hidden = run?.kind !== 'report'; if(run?.kind==='deck') bindDeckInspector(ui,$)
  const exportControl = document.querySelector('.export-control'); (run?.kind === 'deck' && $('edit').classList.contains('active') ? $('deckStageTools') : run?.kind === 'report' && $('edit').classList.contains('active') ? $('reportStageTools') : document.querySelector('.top-tools')).appendChild(exportControl);
  $('outlineHeading').textContent = run?.kind === 'deck' ? '幻灯片' : '作品大纲'; $('workspaceLabel').textContent = run?.kind === 'deck' ? '幻灯片画布' : '作品画布'; document.querySelector('.app').dataset.kind = run?.kind === 'deck' && !ui.deckEditor ? 'review' : run?.kind || ''; $('openDeckEditor').hidden = run?.kind !== 'deck'; $('openReportEditor').hidden = run?.kind !== 'report';
  renderThemes(run);
  if (!run?.artifact) { deckDraftSync(run,[]); $('editReport').textContent = t('awaitingArtifact'); $('prompt').value = ''; return; }
  preview('editReport', run);
  $('selectHint').textContent = run.kind === 'deck' ? t('deckHint') : t('selectHint');
  let items = [];
  try { const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/spec-map'); const body = await response.json(); if (run.kind === 'deck') { if (ui.coverHashRun !== run.runId) { ui.coverHashRun = run.runId; ui.coverSpecHash = body.value?.specHash; } } items = (body.value?.items || []).filter(item => (run.kind === 'deck' ? ['slide','slideTitle','slideClaim','slideSubtitle','slideByline','slideBullet','slideAnnotation','chart'].includes(item.kind) : ['title','chart','kpi','table','insight','posterTitle','posterSubtitle','posterMetric','posterChart','posterCopy','posterFooter'].includes(item.kind)) && item.path); } catch { /* Preview remains usable. */ }
  if (ui.currentId !== run.runId) return;
  if (items.some(item => item.kind === 'posterTitle')) {
    const posterCharts = new Set(items.filter(item => item.kind === 'posterChart').map(item => item.path));
    items = items.filter(item => item.kind !== 'title' && !(item.kind === 'chart' && posterCharts.has(item.path)));
  }
  if (!items.length) { targets.textContent = t('noModules'); $('prompt').value = promptFor(run, []); return; }
  items = [...new Map(items.map(item => [item.kind + ':' + item.id, item])).values()]; if (run.kind === 'report') bindReportToolbar(run,items,ui,$);
  ui.moduleIds = ui.moduleIds.filter(key => items.some(item => item.kind + ':' + item.id === key));
  items.forEach(item => {
    const key = item.kind + ':' + item.id, button = document.createElement('button'); button.className = 'target' + (ui.moduleIds.includes(key) ? ' active' : ''); button.setAttribute('aria-pressed', String(ui.moduleIds.includes(key)));
    const title = document.createElement('b'); title.textContent = item.kind === 'title' ? t('title') : item.kind === 'slide' ? t('slide') + ' ' + (item.slideIndex + 1) : (t(item.kind) || item.kind) + ' · ' + (item.slideIndex !== undefined ? (item.slideIndex + 1) : item.id);
    const detail = document.createElement('small'); detail.textContent = item.kind === 'slide' ? (item.title || item.id) : (item.title || item.id); detail.title = item.path; detail.dataset.advancedPath = item.path;
    button.append(title, detail); button.onclick = () => { if (['slideTitle','slideClaim','slideSubtitle','slideByline','slideBullet','slideAnnotation','posterTitle','posterSubtitle','posterCopy','posterFooter'].includes(item.kind)) { ui.moduleIds = [key]; ui.revision = null; } else toggleTarget(key); if(run.kind==='report') $('conversationWhole').checked=!ui.moduleIds.length&&!ui.projectTask; renderEdit(true); }; targets.appendChild(button);
    if (run.kind !== 'deck' || item.kind === 'slide') { const entry = document.createElement('button'); entry.type = 'button'; entry.className = 'outline-item' + (ui.moduleIds.includes(key) ? ' active' : ''); if (item.kind === 'slide') { entry.dataset.slideId = item.id; const thumb = document.createElement('iframe'); thumb.className = 'slide-thumbnail'; thumb.title = '幻灯片 ' + (item.slideIndex + 1) + ' 缩略图'; thumb.tabIndex = -1; thumb.loading = 'lazy'; thumb.setAttribute('sandbox', 'allow-scripts allow-same-origin'); thumb.src = artifactUrl(run); thumb.addEventListener('load', () => { try { const doc = thumb.contentDocument; for (let n = 0; n < item.slideIndex; n++) doc.querySelector('#btn-next')?.click(); } catch {} }); entry.append(thumb); } const caption = document.createElement('span'); caption.textContent = (item.kind === 'slide' ? String(item.slideIndex + 1).padStart(2, '0') + '  ' : '') + (item.title || title.textContent); entry.append(caption); entry.onclick = () => { if (item.kind === 'slide') { ui.moduleIds = [key]; ui.revision = null; } else toggleTarget(key); renderEdit(true); }; outline.appendChild(entry); }
  });
  deckDraftSync(run,items);
  if (run.kind === 'deck') ui.deckDirectTargets = items.filter(item => item.directEdit);
  if(run.kind==='deck') { updateDeckCoverActions(run); $('deckPageCount').textContent='1 / '+items.filter(item=>item.kind==='slide').length;$('deckPrevious').disabled=true;$('deckNext').disabled=items.filter(item=>item.kind==='slide').length<2}
  const selected = items.filter(item => ui.moduleIds.includes(item.kind + ':' + item.id)); const activeSlide = run.kind === 'deck' ? (selected.find(item => item.kind === 'slide')?.slideIndex ?? selected.find(item => item.slideIndex !== undefined)?.slideIndex ?? (() => { try { const index=[...$('editReport').querySelector('iframe').contentDocument.querySelectorAll('.slide')].findIndex(node => node.classList.contains('active'));return Math.max(0,index); } catch { return 0; } })()) : -1; const visibleTargets = run.kind === 'deck' ? (selected.length ? selected : items.filter(item => item.slideIndex === activeSlide && item.kind !== 'slide')) : items; for (const target of [...targets.children]) { const path = target.querySelector('small')?.dataset.advancedPath; target.hidden = run.kind === 'deck' && !visibleTargets.some(item => item.path === path); } $('prompt').value = run.kind === 'deck' && selected.length ? '修改当前选中的内容：' + selected.map(item => (t(item.kind) || '内容') + '「' + (item.title || item.id) + '」（第 ' + ((item.slideIndex ?? 0) + 1) + ' 页）').join('、') + '。请保留数据与已验证证据。' : promptFor(run, selected);
  const deckText = selected.length === 1 && ['chart','kpi','table','insight','slideTitle','slideClaim','slideSubtitle','slideByline','slideBullet','slideAnnotation','posterSubtitle','posterMetric','posterChart','posterCopy','posterFooter'].includes(selected[0].kind) ? selected[0] : null;
  const directCover = run.kind === 'deck' && deckText?.directEdit === true;
  const posterText = Boolean(deckText?.kind.startsWith('poster')); $('deckDraftEdit').hidden = !deckText || (run.kind === 'report' && !posterText) || (run.kind === 'deck' && !directCover);
  $('deckAgentRoute').hidden = !deckText || !['deck','report'].includes(run.kind) || directCover || posterText; updateReportChartRoute(run, deckText);
  document.querySelector('.edit-panel').dataset.advanced = String(Boolean(deckText && !directCover) || Boolean(ui.revision));
  if (deckText && ['deck','report'].includes(run.kind) && !directCover) {
    const draftKey = 'miao-viewer-text-draft:' + run.runId + ':' + deckText.path;
    const legacyKey = 'miao-viewer-deck-draft:' + run.runId + ':' + deckText.path;
    let hasLegacyDraft = false;
    try { hasLegacyDraft = localStorage.getItem(draftKey) !== null || localStorage.getItem(legacyKey) !== null; } catch { /* Keep the Agent route usable when storage is unavailable. */ }
    $('deckAgentRouteHint').textContent = hasLegacyDraft ? '此内容已有本地草稿，仍保留在浏览器中。可先放弃该草稿，再继续请求 Agent。' : '描述你希望如何修改，选中的内容会随请求发送给 Agent。';
    $('deckDiscardLegacyDraft').hidden = !hasLegacyDraft;
    $('deckDiscardLegacyDraft').onclick = () => {
      try { localStorage.removeItem(draftKey); localStorage.removeItem(legacyKey); previewLocalTextDraft($('editReport').querySelector('iframe'), run, items); void renderEdit(); }
      catch { $('deckAgentRouteHint').textContent = '无法清理本地草稿，内容仍保留在浏览器中。'; }
    };
    $('deckAgentRouteButton').onclick = () => {
      if (run.kind === 'report') { $('reportAskAgent').click(); $('conversationInput')?.focus({preventScroll:true}); return; }
      $('deckAskAgent').click();
      const input = $('conversationInput');
      const context = '请修改第 ' + ((deckText.slideIndex ?? 0) + 1) + ' 页的「' + (t(deckText.kind) || '内容') + '：' + (deckText.title || deckText.id) + '」，请保留数据与已验证证据。';
      if (input && (!input.value.trim() || input.value === input.dataset.deckAutoContext)) { input.value = context; input.dataset.deckAutoContext = context; }
      input?.focus({preventScroll:true});
    };
  } else $('deckDiscardLegacyDraft').hidden = true;
  if (deckText) {
    const key = 'miao-viewer-text-draft:' + run.runId + ':' + deckText.path;
    $('deckDraftEdit').dataset.direct = String(directCover); $('deckSaveCover').hidden = !directCover;
    $('deckDraftLabel').textContent = (run.kind === 'deck' ? 'Deck' : selected[0].kind.startsWith('poster') ? '海报' : '报告') + ' · ' + (t(selected[0].kind) || selected[0].kind) + ' 属性草稿';
    try { $('deckDraftText').value = (run.kind === 'deck' ? deckTextDraft(run,deckText)?.value : localStorage.getItem(key)) ?? (deckText.title || (run.kind === 'deck' ? reportTarget($('editReport').querySelector('iframe').contentDocument, deckText, run)?.textContent : '') || ''); } catch { $('deckDraftText').value = deckText.title || ''; }
    $('discardTextDraft').hidden = directCover && !deckTextDraft(run,deckText);
    $('deckDraftHint').textContent = directCover ? '编辑后点「保存修改」更新正式版本。' : posterText ? '本地草稿仅用于预览，可交给 Agent 处理。' : '当前为预览草稿，可生成修订计划。';
    $('sendDeckDraft').textContent = posterText ? '交给 Agent 修改' : '生成受控修订计划';
    updateDeckCoverActions(run);
    $('deckDraftText').oninput = () => { if (run.kind === 'deck' && directCover) { const saved=setDeckTextDraft(run,deckText,$('deckDraftText').value); $('discardTextDraft').hidden=!deckTextDraft(run,deckText); updateDeckCoverActions(run); previewLocalTextDraft($('editReport').querySelector('iframe'),run,items); if(!saved) $('deckDraftHint').textContent='草稿暂存在当前页面，刷新可能丢失。'; } };
    $('saveDeckDraft').onclick = () => { try { if(run.kind==='deck') setDeckTextDraft(run,deckText,$('deckDraftText').value); else localStorage.setItem(key,$('deckDraftText').value); previewLocalTextDraft($('editReport').querySelector('iframe'),run,items); updateDeckCoverActions(run); $('deckDraftHint').textContent=run.kind==='deck'?'本地草稿已保存，导出使用正式版本。':'本地草稿已保存 · 当前产物和导出仍是已保存版本。'; } catch { $('deckDraftHint').textContent='草稿保存失败，刷新可能丢失。'; } };
    $('discardTextDraft').onclick = () => { try { if(run.kind==='deck') { if(!discardDeckTextDraft(run,deckText)) throw Error(); } else localStorage.removeItem(key); $('deckDraftText').value=deckText.title || ''; $('discardTextDraft').hidden=true; previewLocalTextDraft($('editReport').querySelector('iframe'),run,items); updateDeckCoverActions(run); $('deckDraftHint').textContent='已恢复正式版本内容。'; } catch { $('deckDraftHint').textContent='无法删除草稿，请检查浏览器存储。'; } };
    $('sendDeckDraft').onclick = async () => { const next = $('deckDraftText').value.trim(); if (!next) return toast('组件内容不能为空'); try { localStorage.setItem(key, next); if (posterText) { $('reportAskAgent').click(); $('conversationInput').value = '请将选中的海报组件修改为：\n' + next; $('conversationInput').dispatchEvent(new Event('input', {bubbles:true})); $('conversationInput').focus({preventScroll:true}); return; } $('deckDraftHint').textContent = '草稿已保存到本地，正在生成受控修订计划。'; const field = ['chart','kpi','table','posterChart'].includes(deckText.kind) ? deckText.path + '.title' : deckText.kind === 'insight' ? deckText.path + '.text' : deckText.path; $('prompt').value = '将第 ' + ((deckText.slideIndex ?? 0) + 1) + ' 页选中的「' + (deckText.title || deckText.id) + '」修改为以下内容，保留数据、证据和其他字段不变，并验证后生成已保存子版本：\n' + next + '\n\n高级定位：' + field; await createRevisionPlan(); $('deckDraftHint').textContent = ui.revision ? '修订计划已创建 · 确认并发送给 Agent 后，由其验证并生成已保存子版本。' : '草稿已保存到本地，修订计划尚未创建。'; } catch { $('deckDraftHint').textContent = '操作失败，草稿仍未写入已保存版本。'; } };
  }
  const direct = run.kind === 'report' && selected.length === 1 && ['posterTitle','title'].includes(selected[0].kind);
  $('directTitleEdit').hidden = !direct;
  if (direct) {
    const original=selected[0].title || '', draft=selected[0].kind==='title'?reportTitleDraft(run):null; await bindReportTitleEditor(run,selected[0].kind,original,draft,ui,$);
  }
  $('saveTitle').textContent = ui.language === 'en' ? 'Save title' : '保存标题';
  if (!direct || !$('saveTitle').disabled) $('titleSaveHint').textContent = selected[0]?.kind === 'title' ? '保存后验证并生成新版本；也可选择标题后交给 Agent 修改。' : (ui.language === 'en' ? 'Saves the Spec and current HTML together.' : '保存后同步更新 Spec 和当前 HTML。');
  if (['report','deck'].includes(run.kind)) { $('conversationWhole').checked=!ui.moduleIds.length&&!ui.projectTask; syncReportComposerScope(ui,$); }
  renderRevisionPlan();
  const frame = $('editReport').querySelector('iframe');
  if (run.kind === 'deck' && frame.contentDocument?.readyState === 'complete') updateDeckPage(frame);
  if (frame.contentDocument?.readyState === 'complete') { previewLocalTextDraft(frame, run, items); bindPreviewTargets(frame, items, run); focusReportTarget(frame, selected, scrollToTarget, run); if (run.kind === 'deck') updateDeckPage(frame); }
  frame.addEventListener('load', () => { previewLocalTextDraft(frame, run, items); bindPreviewTargets(frame, items, run); focusReportTarget(frame, selected, scrollToTarget, run); if (run.kind === 'deck') updateDeckPage(frame); }, { once:true });
}
let exportRenderSequence = 0;
async function renderExports() {
  const sequence = ++exportRenderSequence, run = current(), menu = $('exportMenu'); menu.replaceChildren(); menu.hidden = true;
  $('exportToggle').setAttribute('aria-expanded', 'false'); $('exportToggle').disabled = !run?.artifact; $('exportToggle').textContent = t('exportCurrent');
  if (!run?.artifact) return;
  try {
    const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/export');
    const body = await response.json(); if (!response.ok || sequence !== exportRenderSequence || ui.currentId !== run.runId) return;
    const formats = body.value?.formats || [];
    if (!formats.length) { $('exportToggle').disabled = true; return; }
    if (run.kind === 'deck') { const info=document.createElement('p'); info.className='hint'; info.textContent='正式版本：'+run.runId+' · PPTX 页面为图片'; menu.appendChild(info); }
    for (const format of formats) {
      const button = document.createElement('button'); button.type = 'button';
      button.textContent = (format === 'pptx' ? t('exportPptx') : format.toUpperCase()) + (body.value?.runtime?.ok === false ? ' · ' + (ui.language === 'en' ? 'Setup required' : '需要设置') : '');
      button.title = body.value?.runtime?.message || '';
      button.onclick = async (event) => { if (event !== 'confirmed' && await warnPendingCandidates(run,menu,()=>button.onclick('confirmed'))) return;
        if (run.kind === 'report' && reportTitleDraft(run) && event !== 'confirmed') { menu.replaceChildren(); const hint=document.createElement('p'); hint.className='hint'; hint.textContent='存在未保存标题草稿；导出使用已保存版本 '+run.runId+'，草稿会保留。'; const exportSaved=document.createElement('button'); exportSaved.type='button'; exportSaved.textContent='导出已保存版本（保留草稿）'; exportSaved.onclick=()=>button.onclick('confirmed'); menu.append(hint,exportSaved); return; } if (run.kind === 'deck' && deckDraftPaths(run).length && event !== 'confirmed') { menu.replaceChildren(); const hint=document.createElement('p'); hint.className='hint'; hint.textContent='有未保存草稿。请选择先保存文字，或导出正式版本 '+run.runId+'（草稿保留）。'; const save=document.createElement('button'); save.type='button'; save.textContent='先保存修改'; save.disabled=$('deckSaveCover').disabled; save.onclick=()=>{menu.hidden=true; $('deckSaveCover').click()}; const exportSaved=document.createElement('button'); exportSaved.type='button'; exportSaved.textContent='导出已保存版本（保留草稿）'; exportSaved.onclick=()=>button.onclick('confirmed'); menu.append(hint,save,exportSaved); return; }
        menu.hidden = true; $('exportToggle').setAttribute('aria-expanded', 'false'); toast(t('exportPreparing'));
        try {
          const result = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/export/' + format);
          if (!result.ok) { const error = await result.json(); throw Error(error.message || t('exportFailed')); }
          const blob = await result.blob(), url = URL.createObjectURL(blob), link = document.createElement('a');
          link.href = url; link.download = (label(run).replace(/[\\/:*?"<>|]/g, '-') || 'artifact') + '-' + run.runId + '.' + format;
          document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (error) { toast(t('exportFailed') + ': ' + error.message); }
      };
      menu.appendChild(button);
    }
  } catch { if (sequence === exportRenderSequence) $('exportToggle').disabled = true; }
}
function deckDraftPaths(run) {
  const prefix = 'miao-viewer-text-draft:' + run.runId + ':';
  const legacy = 'miao-viewer-deck-draft:' + run.runId + ':';
  const paths = Object.keys(readDeckTextDrafts(run));
  try { for (let index = 0; index < localStorage.length; index++) { const key = localStorage.key(index); if (key?.startsWith(prefix) || key?.startsWith(legacy)) paths.push(key); } } catch { return ['storage-unavailable']; }
  try { const pages = localStorage.getItem('miao-viewer-deck-pages:' + run.runId); if (pages) { const state = JSON.parse(pages); if (state.order.some(entry => entry.type === 'draft') || state.order.some((entry, index) => entry.type === 'original' && entry.id !== state.baseline[index])) paths.push('pages'); } } catch { paths.push('pages'); }
  return paths;
}
function setDeckSaveState(state, label) { const node = $('deckSaveState'); if (!node) return; node.dataset.state = state; node.textContent = label; }
function updateDeckCoverActions(run) { if (!run || run.kind !== 'deck') return; const pending=(ui.deckDirectTargets || []).some(item => Boolean(deckTextDraft(run,item))); $('deckSaveCover').disabled=!pending; const anyDrafts=deckDraftPaths(run).length>0; if(deckDraftMemory.has(deckTextDraftKey(run))) setDeckSaveState('error','草稿暂存于当前页面，刷新可能丢失'); else setDeckSaveState(anyDrafts?'dirty':'saved',anyDrafts?'有未保存修改':'已保存'); }
function renderAll() { renderVersions(); renderComparison(); renderEdit(); renderExports(); workspaceSync(); }
async function load() {
  try {
    const response = await fetch('/api/runs'); if (!response.ok) throw Error(t('readFailed'));
    const body = await response.json(), runs = body.value || [];
    const signature = runs.map(run => run.runId + ':' + run.events.length).join('|');
    if (signature === ui.signature) return;
    ui.signature = signature; ui.runs = runs;
    if (!runs.length) { renderEmpty(); return; }
    if (!runs.some(run => run.runId === ui.currentId)) ui.currentId = runs[0].runId;
    const versions = family();
    if (!versions.some(run => run.runId === ui.targetId)) ui.targetId = ui.currentId;
    if (!versions.some(run => run.runId === ui.baseId)) ui.baseId = versions.find(run => run.runId === current().parentRunId)?.runId || versions.find(run => run.runId !== ui.currentId)?.runId || ui.currentId;
    renderAll();
  } catch (error) { setText('summaryTitle', t('disconnected')); setText('summaryDetail', error.message); }
}
function setGuideOpen(open) { $('quickGuide').hidden = !open; $('guideToggle').setAttribute('aria-expanded', String(open)); localStorage.setItem('miao-review-guide-dismissed', String(!open)); }
$('guideToggle').onclick = () => setGuideOpen($('quickGuide').hidden);
$('guideClose').onclick = () => setGuideOpen(false);
$('quickGuide').hidden = localStorage.getItem('miao-review-guide-dismissed') !== 'false';
$('guideToggle').setAttribute('aria-expanded', String(!$('quickGuide').hidden));
$('baseVersion').onchange = event => { ui.baseId = event.target.value; renderComparison(); };
$('targetVersion').onchange = event => { ui.targetId = event.target.value; renderComparison(); };
$('swap').onclick = () => { [ui.baseId, ui.targetId] = [ui.targetId, ui.baseId]; renderComparison(); };
document.querySelectorAll('.tab').forEach(tab => tab.onclick = () => { document.querySelectorAll('.tab,.screen').forEach(node => node.classList.remove('active')); tab.classList.add('active'); $(tab.dataset.screen).classList.add('active'); const run=current(),exportControl=document.querySelector('.export-control'); (tab.dataset.screen==='edit'&&run?.kind==='deck'?$('deckStageTools'):tab.dataset.screen==='edit'&&run?.kind==='report'?$('reportStageTools'):document.querySelector('.top-tools')).appendChild(exportControl);if(location.pathname.startsWith('/runs/')&&run){const route='/runs/'+encodeURIComponent(run.runId)+'/'+(tab.dataset.screen==='edit'?'edit':'review');if(location.pathname!==route)history.pushState({},'',route)} if(tab.dataset.screen==='edit'&&run?.kind==='deck'&&!ui.deckEditor){ui.deckEditor=true;renderAll()} });
$('deckCompare').onclick = $('reportCompare').onclick = () => { const run=current(), versions=family(); if(run){ui.targetId=run.runId;ui.baseId=versions.find(item=>item.runId===run.parentRunId)?.runId||versions.find(item=>item.runId!==run.runId)?.runId||run.runId;void renderComparison()} document.querySelector('.tab[data-screen=versions]').click();if(run&&location.pathname.startsWith('/runs/'))history.replaceState({},'','/runs/'+encodeURIComponent(run.runId)+'/compare?base='+encodeURIComponent(ui.baseId)+'&target='+encodeURIComponent(ui.targetId)); };
$('deckCompareBack').onclick = () => document.querySelector('.tab[data-screen=edit]').click(); $('reportReviewHome').onclick = () => document.querySelector('.tab[data-screen=versions]').click(); $('openReportEditor').onclick = () => document.querySelector('.tab[data-screen=edit]').click();
$('deckSaveCover').onclick = async () => {
  const run = current(); if (!run || run.kind !== 'deck') return;
  const changes = [];
  for (const item of ui.deckDirectTargets || []) {
    const draft=deckTextDraft(run,item);
    if (draft && draft.value !== draft.original) changes.push({ path:item.path, original:draft.original, value:draft.value, specHash:draft.specHash });
  }
  if (!changes.length) return toast('请先编辑文字。');
  if (changes.some(change => !change.specHash || change.specHash !== ui.coverSpecHash)) { setDeckSaveState('error','版本冲突 · 草稿仍保留'); void showDeckConflict(run,null,'草稿基准与当前 Spec 不一致，请比较后手动重新应用。'); return toast('草稿基准与当前 Spec 不一致，请比较版本并手动重新应用。'); }
  const button = $('deckSaveCover'); button.disabled = true; button.textContent = '正在保存…'; setDeckSaveState('saving','保存中');
  try {
    const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/cover-save', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({specHash:ui.coverSpecHash,changes}) });
    const body = await response.json(); if (!response.ok) { if(body.code==='DECK_SAVE_CONFLICT') void showDeckConflict(run,body.value?.currentRunId,body.message); throw Error(body.message || '保存失败'); }
    const carried=carryDeckTextDrafts(run,body.value.runId,body.value.specHash,changes);
    for (const change of changes) for (const prefix of ['miao-viewer-text-draft:','miao-viewer-deck-draft:']) { const key=prefix+run.runId+':'+change.path; try { if(localStorage.getItem(key)===change.value) localStorage.removeItem(key); } catch {} }
    try { const pages=localStorage.getItem('miao-viewer-deck-pages:'+run.runId); if(pages) localStorage.setItem('miao-viewer-deck-pages:'+body.value.runId,pages); } catch { setDeckSaveState('error','页面草稿复制失败，原版本中仍保留'); }
    if (ui.currentId === run.runId) { ui.currentId = body.value.runId; ui.targetId = body.value.runId; ui.baseId = run.runId; ui.moduleIds = []; } ui.signature = null; await load(); toast(carried?'已保存正式版本，可以导出。':'已生成正式版本；剩余草稿仅在当前页面可用，刷新可能丢失。');
  } catch (error) { setDeckSaveState('error','保存失败 · ' + error.message); toast('保存失败：' + error.message + '，草稿仍保留。'); }
  finally { button.disabled = false; button.textContent = '保存修改'; }
};
$('exportToggle').onclick = () => { const menu = $('exportMenu'); menu.hidden = !menu.hidden; $('exportToggle').setAttribute('aria-expanded', String(!menu.hidden)); };
$('openMode').onclick = () => { const run = current(); if (!run?.artifact) return toast(t('noArtifact')); const returnTo=encodeURIComponent(location.pathname+location.search+location.hash); window.open(artifactUrl(run)+'&returnTo='+returnTo, '_blank', 'noopener'); };
document.querySelectorAll('#intents .chip').forEach(chip => chip.onclick = () => { ui.intent = chip.dataset.intent; document.querySelectorAll('#intents .chip').forEach(item => item.classList.remove('active')); chip.classList.add('active'); renderEdit(); });
$('createPlan').onclick = () => { void createRevisionPlan(); }; $('themePlanButton').onclick = () => { void createRevisionPlan(); }; $('themeConfirmButton').onclick = async () => { const shell = document.querySelector('.app'); if (!shell.classList.contains('report-agent-open')) $('reportAskAgent').click(); await confirmRevisionPlan(); }; $('confirmPlan').onclick = () => { void confirmRevisionPlan(); };
$('saveTitle').onclick = async () => {
  const run = current(); if (!run) return;
  const button = $('saveTitle'); button.disabled = true;
  try {
    const response = await fetch('/api/runs/' + encodeURIComponent(run.runId) + '/title', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify({ title:$('directTitle').value, expectedTitle:run.artifact?.composition?.poster?.find(item => item.kind === 'posterTitle')?.title ?? run.artifact?.composition?.title?.title, expectedSpecHash:ui.titleSpecHash }) });
    const body = await response.json(); if (!response.ok) throw Error(body.message);
    if (body.value?.runId && body.value.runId !== run.runId) { clearReportTitleDraft(run); ui.currentId=body.value.runId; ui.targetId=body.value.runId; ui.baseId=run.runId; ui.moduleIds=[]; }
    ui.signature = null; await load();
    toast(ui.language === 'en' ? 'Title and Spec saved' : '标题和 Spec 已保存');
  } catch (error) { $('titleSaveHint').textContent = '保存失败：' + (error.message || '无法连接 Viewer') + ' 草稿仍保留在本地。'; toast(error.message || '标题保存失败'); } finally { button.disabled = !ui.titleSourceReady || !$('directTitle').value.trim(); }
};
$('copyPrompt').onclick = async () => { if (!$('prompt').value.trim()) return toast(t('chooseModule')); const revision = ui.revision?.plan.status === 'confirmed' ? '\n\nRevision ID: ' + ui.revision.request.revisionId + '. Use get_miao_vision_revision, then apply_miao_vision_revision with a restricted PatchSet.' : ''; try { await navigator.clipboard.writeText($('prompt').value + revision); toast(t('copied')); } catch { $('prompt').select(); toast(t('copyManually')); } };
function renderEmpty() { exportRenderSequence++; $('artifactSelect').replaceChildren(); $('exportToggle').disabled = true; $('exportMenu').hidden = true; document.querySelector('.top h1').textContent = t('firstArtifact'); document.querySelector('.project b').textContent = t('firstArtifact'); document.querySelector('.project small').textContent = t('localFile'); document.querySelector('.pill').textContent = t('pendingEvidence'); setText('summaryTitle', t('noHistory')); setText('summaryDetail', t('startWorkflow')); setText('dataSignal', ''); setText('evidenceSignal', ''); setText('changeSignal', ''); setText('versionCount', t('versionCount')(0)); $('versionList').replaceChildren(); for (const id of ['leftReport','rightReport','editReport','targets','diffRows']) $(id).replaceChildren(); $('prompt').value = ''; }
function setViewerLanguage(language){ui.language=language==='en'?'en':'zh';localStorage.setItem('miao-review-language',ui.language);applyLanguage();if(ui.runs.length)renderAll();else renderEmpty();window.dispatchEvent(new Event('viewer-language-change'))}window.setViewerLanguage=setViewerLanguage;const legacyLanguageToggle=$('languageToggle');if(legacyLanguageToggle)legacyLanguageToggle.onclick=()=>setViewerLanguage(ui.language==='en'?'zh':'en');
applyLanguage(); load(); setInterval(load, 2500);`;
