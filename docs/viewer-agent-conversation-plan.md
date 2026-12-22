# Miao Vision Viewer 交互优化方案

> 状态：评审提案；本次范围为 Viewer UI、交互层及其 Agent 宿主适配。参考 Open Artifacts 源码快照 `63f61ada978b7c2526f54e9d7b53abc2346a8c67`。文中 mock 均为概念演示，不代表产品已实现。

## 优先级

**Infographic 最后做，暂不纳入首批 Viewer 交付。** 首批集中在数据报告、数据海报、Deck、项目工作区，以及这些类型共用的直接编辑和 Agent 交互。Infographic 的 mock 和创建思路保留供未来评审；开始之前需重新评估其成熟度。现有 CLI 及已支持能力继续保留。

## 1. 目标与不可改变的边界

将 Viewer 从查看和修订界面优化为本地作品工作区：用户可以从首页创建空白作品、提供输入、查看和直接编辑已支持的内容，也可以在选中页面、模块或区域后与 Agent 对话。学习 Open Artifacts 的视觉层级、操作手感、交互反馈和 Agent 通信方式。

**只调整 Viewer UI、交互与连接适配；不修改现有 CLI 数据加载、分析、证据、Spec schema、校验、渲染、文件格式和导出引擎。** 继续调用现有命令、接口和注册表；不把生成逻辑移到 `apps/web`，不让 CLI 的 article 命令直接抓取 URL。Viewer 的会话、草稿、选区、批注、宿主桥和必要的本地 UI 状态是本次交互层范围，不改变已有 artifact 的语义。

“界面能展示某操作”不等于“现有底层能保存该操作”。直接保存必须有现成的合法路径；缺失时保留草稿、明确说明，并提供 Agent 请求或导出内容等可用路径。不能通过修改生成 HTML 冒充持久编辑，也不能把模拟功能写成已实现。若某项体验必须新增 Spec 字段、改变验证或渲染、创建新的数据引擎，则列为**本范围不可交付**，除非用户以后明确调整边界。

## 2. 已有能力与体验差距

- 当前 `review serve` 启动本地 Viewer；`review mcp` 增加 MCP 工具。已有运行事件、版本、真实产物预览、模块映射、受控 RevisionPlan / PatchSet、导出。
- 报告和海报主标题可由用户直接保存，原位更新源 Spec 和当前 HTML，并检查旧标题及 Spec hash。它当前不产生子 run；必须保留现有行为，不把它描述成新建版本。
- Deck 可选 slide、标题、claim、图表作为受控修订目标，但现有 Viewer 不能直接新增页或保存 Deck 元素。当前 PatchSet 只替换受限字段，不能插入 slide。
- Article 的输入可以是本地 Markdown / text，或 `--spec-input` / bundle；现有受控修订明确不支持 article。生成与渲染仍由 CLI 完成。
- 项目周期报告把任务快照渲染为报告、只读看板和甘特图；不是可拖动改状态的项目管理系统。任务完成比例是有效任务的数量比例。
- 现有 MCP 是宿主调用工具的服务，不会凭空主动向所有已有 Agent 会话发送消息；`workflowArgs` 仅存进程内。UI 需真实反映连接、可用性和重启后的限制。

## 3. 作品库和创建空白作品

首批首页按使用场景提供**数据报告、Deck、数据海报和项目报告**入口；Infographic 留待最后阶段，再评估是否在首页开放。创建入口可以呈现空白编辑界面或本地未生成草稿，但不能伪装成有效、可导出的 artifact。选择类型 → 命名 → 进入对应空白视图 → 用户填写内容 / 选择输入 → 生成或保存：

| 类型 | 空白入口与输入 | 使用现有底层的生成路径 |
| --- | --- | --- |
| 数据报告 | 空白报告框架，选择本地 CSV / TSV / XLSX / JSON 等可用数据，填写目标、可选模板 | Agent / CLI 运行 `data analyze → spec instantiate/author → validate --context --verify → render report`；数据不足时草稿明确显示待输入。 |
| Deck | 空白页或版式选择界面，用户提供文档和 / 或数据及目标 | 复用现有 Deck 分析、instantiate、validate、render 命令。真正可持久新增页取决于现有 CLI / Agent 流程；UI 草稿可展示但不宣称已写入 DeckSpec。 |
| 数据海报 | 空白单页框架，选择本地数据并描述想突出的事实 | 使用现有 report 的 poster 布局、证据与验证路径；不是新底层类型。 |
| Infographic（最后阶段） | 空白文档框架，可输入文本、选择本地 Markdown / text，或提供 URL | URL 由已连接 Agent 获取并归一化为本地 Markdown / text，再调用现有 `render article`；无 Agent 时提示用户提供本地内容，CLI 不联网抓取。 |
| 项目报告 | 可选入口：提供任务快照、字段 / 状态映射、周期 | 复用 project config、`project-status` 及 `report init/update` 流程；看板和甘特来自同一快照。 |

空白草稿可在 Viewer 内保存 UI 状态，需清晰区分**草稿、待输入、待 Agent、生成中、可交付、失败**。输入选择器只取得用户选定本地文件；将路径交给现有 CLI / Agent。用户自行创建不等于必须使用 AI：已有确定性命令和可直接编辑能力可以不连接 Agent；需要 Agent 决策、抓取或底层尚不支持的步骤，要明确提示，不自动构造虚假数据。恢复草稿、输入缺失、权限错误、Agent 离线和生成失败都要有反馈。

## 4. 信息架构与交互成果

首页按作品类型发现与新建；底层使用两类编辑体验：

- **Deck → Slides 式**：左侧页缩略图，中间页画布，右侧选区属性，底部就地 Agent。单页、元素选择和页面上下文切换应流畅；页面新增、持久直接编辑和排序属于目标体验，但现有 Viewer / PatchSet 没有相应持久接口，本范围只能先做草稿 / Agent 路径，不能更改底层实现。
- **数据报告、海报 → Docs 式；Infographic 留待最后阶段**：统一大纲、画布、模块选中、属性、直接编辑和选区批注。长报告 / 信息图纵向阅读；海报单页适应视口。已支持的报告 / 海报标题走原有直接保存；其他项根据实际能力显示可编辑、草稿或仅 Agent。
- **复杂数据报告**：同一作品的“数据报告 / 数据表格”标签。表格展示当前快照、选择单元格并提供上下文问答；当前 CLI 未提供可持久写入表格数据的 Viewer 接口，默认只读或明确本地未提交草稿；不得更改数据后仍把旧报告显示为已验证。
- **项目报告**：项目报告 / 项目画布 / 任务表格标签，使用同一快照。画布学习 Whiteboard 的平移、缩放、选择、便签、形状、连线、批注和 Agent 选区体验；白板 UI 草稿可独立保存，不改任务快照。真正修改任务状态、数据模型、自动连线、实时协同等若超出现有接口，需要另行授权底层工作，不在本次交付承诺中。

现有可评审 mock：

| 视图 | Mock 与演示范围 |
| --- | --- |
| 作品库 | [viewer-library-mock.html](./viewer-library-mock.html)：类型、模板、搜索和最近作品；创建仍为示意。 |
| Deck | [viewer-deck-editor-mock.html](./viewer-deck-editor-mock.html)：缩略图、画布、属性、文字模拟编辑、框选及 Agent。 |
| Infographic | [viewer-infographic-editor-mock.html](./viewer-infographic-editor-mock.html)：大纲、连续画布、选区及模拟编辑。 |
| 数据海报 | [viewer-poster-editor-mock.html](./viewer-poster-editor-mock.html)：单页、模块选择、标题演示、批注与 Agent。 |
| 数据报告 | [viewer-report-tabs-mock.html](./viewer-report-tabs-mock.html)：报告 / 表格两标签、模块与单元格选择、表格草稿演示。 |
| 项目画布 | [viewer-project-canvas-mock.html](./viewer-project-canvas-mock.html)：报告 / 画布 / 表格，画布导航、任务选择、便签、形状、文字、简单箭头、撤销重做。 |
| 区域交互 | [viewer-region-edit-mock.html](./viewer-region-edit-mock.html)：点选、直接编辑、框选批注；与正式能力需区分。 |

所有 mock 是静态示例，不写入实际源文件、不联网、不连接 Agent。当前白板箭头为静态线段，尚无对象绑定、多人协同或持久化。

## 5. 直接编辑和 Agent 的统一交互

单击选择模块；双击可编辑的文本；右侧显示允许的属性，明显标记保存 / 取消及状态；键盘可从模块列表选择和操作。支持的直接保存调用已有接口，不依赖 Agent；不支持的字段给出明确说明和现有受控修改入口。画布或表格选区应显示对象名称、范围、当前版本和数据上下文；框选产生的是定位线索，不自动赋予 Spec 修改权限。

Agent 对话入口位于画布底部或侧栏，切换视图时保留上下文和草稿。只读问题可直接答复；变更沿用现有 RevisionPlan 确认和 allowlisted PatchSet（article 当前不支持这一机制），不能绕过受保护数据、证据或任意文件路径。用户自己编辑与 Agent 修订并列，而不是强迫用户通过聊天进行一切操作。版本变化、无法映射的选区或过期来源必须提示重新选择 / 规划。

## 6. 直接复刻 Open Artifacts 的 Agent 通信机制

**参考的是实际源代码和行为，不是将 MCP 误认为自动双向聊天。** 以下链接固定在上述源码快照；如复制或改写代码，逐文件检查其许可证和 NOTICE，保留 Apache-2.0 所需版权、许可证和修改说明，先核对依赖及兼容性。主仓库 [LICENSE](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/LICENSE) 为 Apache-2.0；不同子包及依赖仍需逐一核查。

| Open Artifacts 源码 | 观察到的机制 | Miao Viewer 的对应实现 |
| --- | --- | --- |
| [protocol/src/tools.ts](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/packages/protocol/src/tools.ts) | `ArtifactComments` 的 `read / reply / resolve / reopen / wait`，工具返回可附带待处理 messages | 在 Viewer 适配层提供等价的收件、读取、回复与等待；与现有 `get_miao_vision_revision`、`apply_miao_vision_revision` 并存，不修改其语义。 |
| [protocol/src/wake.ts](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/packages/protocol/src/wake.ts) | 为拥有该 artifact 的会话构建消息；先 live adapter，再投递 session inbox；消息同时有结构化上下文；浏览器输入作为数据 | 建立 Viewer 发起请求与宿主会话归属；先实际连接的宿主投递，失败 / 不支持时入队，保留文本、run、版本、目标、批注及状态，绝不将排队显示为已读。 |
| [editor-kit/src/agent.ts](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/packages/editor-kit/src/agent.ts) | `selectionSnapshotOf` 在发送时捕获选区，展示主机接收结果 | 在发送瞬间冻结选区、类型、数量、版本和有限摘要；对路径、数据和截图明确披露。页面切换或选区改变不篡改已发送请求。 |
| [daemon/src/tools.ts](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/packages/daemon/src/tools.ts) | `ArtifactComments wait` 要求 session key 并等待 inbox；其他动作按 artifact / 权限处理 | 使用宿主 session 身份而非猜测活动会话；MCP pull / wait 是兼容回退，不代表可以主动唤醒。 |
| [daemon/src/requests.ts](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/packages/daemon/src/requests.ts) 与 [architecture wake loop](https://github.com/openartifactsai/open-artifacts/blob/63f61ada978b7c2526f54e9d7b53abc2346a8c67/docs/references/architecture.md) | 按请求 ID 保存 `waiting / taken / drafted / done / stopped / failed`，记录 Ask 的文本与回复；某些宿主通过 Stop hook 或显式 reply 返回 | 复刻单一请求账本、可靠状态和重连恢复；Agent 回复来自支持的 hook 或显式 reply，不能把用户消息、工具日志或队列状态伪装成回复。 |

### 端到端投递方案

1. Viewer 保存本地会话草稿；发送时生成唯一 request ID，携带 artifact / run、基线、用户文本、选区快照、可选批注和宿主 session ID；输入内容视为用户数据。
2. 适配层按 Open Artifacts 模式交给绑定宿主的 live adapter；宿主不在线 / 未支持时进入其会话 inbox。未绑定的空白作品进入待认领队列；明确提示“等待 Agent 接入”。发送与批注保存独立，重复提交以 ID 去重。
3. 对 Codex、Pi 等分别参照其 Open Artifacts 插件的 hook / adapter 实现；先选一个宿主打通。仅在该宿主公开接口确实支持时唤醒或恢复会话；其他宿主使用 tool result / wait / 手动复制降级，不能承诺通用主动唤醒。不要擅自依赖终端注入。
4. 使用单一状态账本驱动 UI：待发送、排队、已接收、处理中、已回复 / 已完成、失败或状态未知；重启恢复、重试和用户可见错误。无法确认送达时不能静默重发可能造成重复执行。
5. Agent 显式回复或宿主 hook 回传后更新对话。现有修改仍由对应 CLI / MCP 校验与渲染，成功后由现有 run 事件刷新；不能绕过确认和证据约束。

集成方式是**复刻 Agent 交互链路到 Viewer 的外层适配**，不引入 Open Artifacts 的数据引擎替换 Miao CLI。需要新增的 Viewer 本地会话存储、消息状态、宿主 hook、路由和 UI 是适配层工作；如果严格解释“底层不变”也禁止增加这些适配，则真实双向对话不可实现，只能提供复制请求与现有 MCP 读取。实现前验证运行环境及所选宿主接口，而不是将此不确定性隐藏在 UI 中。

## 7. 实施顺序与验收

1. **UI 壳和导航**：优先数据报告、海报、Deck 与项目工作区的作品库入口、空白草稿、视图和选区，复用现有标题保存、预览、事件与导出；不可持久操作在界面清楚标识。
2. **输入与生成**：选择本地输入、URL 交由 Agent 标准化、调用现有 CLI 工作流；空状态与失败可恢复。产物保持独立可打开。
3. **Agent 适配**：按第 6 节复制请求 / 队列 / 状态 / 选区 / 回复链路，先一个宿主端到端，然后扩展其他宿主；离线和不支持路径可见。
4. **交互增强**：白板与批注等 Viewer 层草稿；对于需要改 schema、渲染器、数据源或导出器的能力单列，不在本次承诺中。
5. **最后评估 Infographic**：待前述体验稳定后重新评估其成熟度，再确定创建、编辑和 Agent 交互的交付范围。

首批验收：从首页创建数据报告、海报、Deck 和项目报告草稿、提供对应输入并用现有流程生成；Infographic 留待最后阶段单独验收。无输入 / 断开 / 文件缺失有清晰状态。报告 / 海报标题可直接保存，受控修改仍经验证；项目报告、画布、表格基于同一快照。Agent 发消息、宿主真实收到、回复回到 Viewer、重连恢复和重复投递均有测试；不支持宿主显示队列或降级。表格和白板草稿不冒充真实数据更改。键盘、窄屏、缩放、焦点及 reduced-motion 可用；页面切换不无故重载真实 artifact。
