# Miao Vision 报告差异化研发清单

依据[产品策略](./report-differentiation-strategy.md)，规划销售运营和项目负责人如何复核数字、修改报告、复用已确认的设置。用原生 Codex 对照实验检验这些能力能否减少实际工作量。

## 已确认的交付顺序

计划已获批准，按以下依赖顺序实施。

第一阶段打通数据报告完整流程，以销售月报作为贯穿用例。第二阶段再扩展项目报告。以下是建议的文件级拆分，路径默认相对 `packages/miao-viz-cli/src/`，新增文件标明“新增”。

## 第一阶段 · 销售月报

验收样例采用按订单统计的实付金额，排除退款，按地区展示前十名。用户修改图表、复核金额、导出后，再导入次月文件。建项后保存修改时，第一阶段必须提供“仅本期”和“后续沿用”两种选择。示例口径仅用于测试。

- [ ] **D01 建立可复算基准。** 在仓库根目录 `test_data/evaluation/` 新增三期销售样本和独立答案，覆盖重复订单、退款、并列第十、金额单位变化。新增 `scripts/evaluation-sales.test.mjs` 校验答案。对照原生 Codex 记录首次耗时、复核时间和跨期人工投入，允许两组复用脚本。
  - [x] 三期样本与隐藏答案断言已建立，`node --test scripts/evaluation-sales.test.mjs` 通过。
  - [x] 双组运行记录字段已提供于 `test_data/evaluation/sales/run-log-template.csv`，留空值有记录说明。
  - [x] `npm run eval:sales-workflow` 记录 Miao Vision 三期 CLI 路径的自动化耗时、输入哈希和事实通过数，不冒充人工耗时。
  - [ ] 原生 Codex 与 Miao Vision 各至少三轮的真实人工复核、修改和跨期耗时尚未记录。
- [x] **D02 绑定字段与统计口径，依赖 D01。** 修改 `analyzer-intent.ts`、`context-schema.ts`，扩展已有的 `field-semantics.ts`。按已确认映射、明确字段引用、候选推断的顺序解析指标与维度。多行同订单需区分商品粒度与重复行，歧义经 `analyze-clarifications.ts` 返回。交换列顺序不改变结果，订单编号不得求和。
- [x] **D03 选图和结论，依赖 D02。** 从 `analyzer.ts` 拆出新增的 `chart-ranking.ts`，沿用 `chart-catalog.ts` 禁用规则，对合法候选按问题、类别数、标签长度排序。修改 `block-insight-generator.ts`、`spec-validator.ts`，将问题关联到图表与证据路径。按地区排名必须命中地区维度，缺证据时返回未回答原因，保留结构化修复提示。
- [x] **D04 复核销售额，依赖 D02。** 在 `evidence-view-model.ts` 和 `html-export.ts` 展示来源、计算式、过滤前后计数和业务确认状态。计数来自实际执行步骤，不能用样本量代替。扩展 `tests/e2e/evidence-lineage.spec.ts`，核对排除退款后的总额，缺失计数显示未知。
- [x] **D05 安全改图，依赖 D03、D04。** 在 `review/review-report-chart.ts` 区分纯展示和改变结果集的操作。复用 `review/review-report-chart-stage.ts`、`review/review-report-save.ts` 的候选预览、来源检查和子版本保存。横向展示须保留证据，Top N 改动若影响结论须重算并验证，无法验证时阻止保存。扩展 `review/review-report-chart.test.ts` 和 `tests/e2e/review-report-chart-candidate.spec.ts`，验证撤销、过期候选和无关图表不变。
### D05 的子任务 · 分离本期修订与长期修改

- [x] **D05.1 定义报告专用操作，依赖 D05 的图表分类。** 当前 `review/review-report-chart.ts#applyReportChartOperation` 复用 `review/review-deck-chart.ts` 的排序与编码协议。新增 `review/report-chart-operation.ts`，保留现有输入兼容，单独定义报告方向和 Top N 设置。接入 `review/review-server.ts` 的报告分支，避免扩大 Deck 的操作权限。使用明确目标值，避免重试时再次翻转方向。
- [x] **D05.2 双路径应用，依赖 D05.1。** 新增 `report-template-replay.ts`。服务端从已验证候选提取一项操作，用稳定图表 ID 定位，禁止按数组位置跨版本定位。先在当前修订上计算本期结果。仅当选择后续沿用时，再把同一操作应用到最新已确认的长期模板，保留之前的长期设置。禁止复制当前整份 Spec 或把所有历史修订重新应用。
- [x] **D05.3 校验两份结果，依赖 D05.2。** 方向变化检查编码与渲染支持，排序和 Top N 检查变换顺序、关联指标及排名结论。复用 `query-recipe.ts` 和 `spec-validator.ts` 验证证据。若图表仅在本期存在、ID 不唯一、字段依赖本期调整或模板已被并发修改，返回结构化冲突和可选修复动作。用户重新预览或主动改选仅本期后再保存，禁止自动扩大范围。
- [x] **D05.4 单元测试，依赖 D05.3。** 新增 `report-template-replay.test.ts`。断言临时 Top 5 不进入长期模板，前一次长期排序不会被后一次长期改方向覆盖。覆盖图表顺序打乱、重复操作、缺少目标和并发更新。比较两次结果中的非目标模块及证据引用。

### D06 周期项目

- [x] **D06 建项与次月更新，依赖 D05。** 沿用 `review/review-recurring.ts` 从选定版本初始化，检查 `report-data-contract.ts` 的单位与字段兼容性。通过 `cli-report.ts` 更新，保留 spec 和证据计划哈希检查。扩展 `review/review-recurring-store.test.ts` 与 `tests/e2e/review-recurring.spec.ts`，验证重启后复用、单位冲突时暂停比较、旧报告不变。
### D06 的子任务 · 修改生效范围

**已确认** 用户可选择“仅本期”或“后续沿用”。后续沿用只保存本次操作，之前的临时调整不得进入模板。以下为建议实现，默认仅本期。两种选择均保存当前修订，后续沿用另生成下期起生效的模板。旧报告、已发文件与项目初始契约保持不变。

| 二月的操作 | 二月修订结果 | 三月按“仅沿用本次改动”更新 |
|---|---|---|
| 先将 Top 10 改为 Top 5，选择仅本期 | Top 5 | Top 10 |
| 接着把同一图改为横向，选择后续沿用 | 横向 Top 5 | 横向 Top 10 |

- [x] **D06.1 定义模板版本，依赖 D05。** 修改 `report-project-types.ts`，新增 `report-template-version.ts`。版本记录父版本、来源修订、生效边界、Spec 和证据计划的路径与哈希。运行清单增加可选模板版本 ID。旧项目无版本记录时使用初始契约，首次保存长期设置时再创建版本，不批量改写历史。
- [x] **D06.2 保存与并发，依赖 D06.1、D05.3。** 修改 `review/review-report-save.ts`、`review/review-recurring-api.ts`，建议提交 `scope: current | future`、父修订 ID、预期模板 ID 和已验证候选 ID。服务端校验项目归属与基线，锁内复核后写入。仅本期不改模板。后续沿用先校验新模板与证据计划，再发布版本索引。失败时保留原有效版本，明确提示本期是否已保存。重复请求不得重复创建版本。
- [x] **D06.3 统一更新与回放，依赖 D06.1。** 修改 `report-project-storage.ts#loadReportProject`、`cli-report.ts`、`cli-report-run.ts` 和 `review/review-recurring.ts#updateRecurring`。新周期解析生效模板，历史回放读取运行清单锁定版本。Viewer 二次渲染使用同一版本，移除固定读取根目录模板的假设。保留 `REPORT_LINEAGE_CONTRACT_CHANGED` 校验，版本文件损坏时禁止静默回退。
- [x] **D06.4 保存交互，依赖 D06.2、D06.3。** 修改 `review/review-recurring-ui.ts` 和 `review/review-report-chart-stage.ts`。预览本期结果与下期模板差异，显示受影响图表和关联结论。若补丁依赖临时字段，拒绝无效组合并提示重新选择。历史版本默认只读，避免意外改写已发布周期。
- [x] **D06.5 回归，依赖 D06.4、D05.4。** 新增 `report-template-version.test.ts`，扩展 `report-workflow.test.ts`、`review/review-recurring-store.test.ts` 和 `tests/e2e/review-recurring.spec.ts`。覆盖旧项目、连续两次长期修改、混合临时修改、并发冲突、写入中断、重启、历史回放及 CLI 与 Viewer 结果一致。

### 交付验收

- [ ] **D07 离线交付与复测，依赖 D06。** 检查 `report-delivery.ts`、`report-sensitivity.ts` 和 `html-export.ts` 的共享输出。用可识别的测试明细检测 HTML 内嵌数据泄露，断网验证阅读与打印。复跑 D01，分别报告质量失败和耗时。
  - [x] `tests/e2e/trusted-interactive-report.spec.ts` 检查敏感邮箱明细未进入共享 HTML。
  - [x] `tests/e2e/review-sales-period.spec.ts` 在断网状态打开三月报告并验证打印视图。
  - [ ] D01 的两组质量失败与人工耗时对照待真实运行后汇总。

## 第二阶段 · 项目周报

- [x] **P01 核对承诺。** 在 `project-snapshot.ts`、`project-period-brief.ts` 和 `project-report-html.ts` 对接明确确认的上期计划，按稳定任务 ID 展示完成、延期、缺失待核对。扩展 `project-report.test.ts`，验证缺失任务不会计为完成。

## 执行与验收

建议按以下顺序拆分合并请求。每个阶段提交对应的测试和实现说明，产品策略中的性能目标需实测，不能作为已取得的结果。

| 批次 | 工作量估计 | 验收证据 |
|---|---|---|
| D01 | 小 | 固定三期样本、独立答案、两组原始耗时与失败原因 |
| D02 → D03、D04 | 大 | 扩展 `field-semantics.test.ts`，新增 `chart-ranking.test.ts`，扩展 `block-insight-generator.test.ts`，验证中英文列名、列顺序、单类目、缺失证据与并列排名 |
| D05 → D05.1–4 | 大 | 带洞察的报告可安全调整展示方式，语义变化无法验证时有可操作的错误提示 |
| D06 → D06.1–5 | 大 | 一月纵向 Top 10，二月横向 Top 5，三月横向 Top 10。三月换新会话仍能更新，一月发布文件内容不变 |
| D07 | 中 | 离线分享检查、三期累计人工用时及正确性对照，失败样本单列 |
| P01 | 中 | 项目周报独立验收，不阻塞数据报告首期交付 |

- [x] **CLI 验收。** 运行 `npm run test:run`、`npm run build:cli`。用 `npm run miao-viz --` 依次执行 `data analyze`、`data profile`、`spec block instantiate`、`spec validate --context … --verify`、`render report`、`report init` 和两次 `report update`。每步传入对应文件并核对结构化输出、证据 ID 与失败修复信息。
- [x] **交互验收。** 运行 `npm run test:e2e`，在第二期进行两次不同范围的编辑，重启 Viewer 后检查第三期。用旧项目和损坏的模板分别验证兼容读取与安全失败。
- [x] **文档与边界。** 实现后同步 `skills/miao-vision/SKILL.md`、`lat.md/recurring-report.md`、`lat.md/review-viewer.md` 与相关测试说明。保持生成逻辑在 CLI，避免修改 dist 或复制出的技能文件。执行 `npm run check:size` 和 `lat check`，新增模块按职责拆分。
