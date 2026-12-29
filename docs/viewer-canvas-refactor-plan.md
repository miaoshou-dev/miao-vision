# Miao Vision Viewer 画布化重构方案

> 状态：待评审设计提案。参考 `open-artifacts` 的 `canvas` + `wb-geom` + `slides` 架构模式。
> 目标分支建议：`feat/viewer-canvas`。
> 本文只描述 Viewer 交互与画布层重构，不改变现有 CLI Spec 生成、证据校验与产物渲染语义。

## 1. 背景

当前 Viewer 已经支持块级选择、直接改字、Agent 修订、版本对比与导出，但交互体验存在明显问题：

- Viewer 前端是内联在 `packages/miao-viz-cli/src/review/` 中的巨型 HTML/CSS/JS 字符串（`review-ui.ts`、`review-ui-runtime.ts` 等），没有独立前端工程与组件边界。
- 预览依赖同源 iframe，并通过硬编码的渲染器 class/ID/DOM 结构定位块，例如 `.slide`、`[data-miao-chart]`、`.poster-hero h1`、`#btn-next`。
- 交互以单页/单块为中心，缺少“整体编排”视图：Deck 页、报告、海报、项目看板之间无法放在同一空间里拖拽、缩放、编排。
- 前端轮询与大量 DOM 操作混在一起，交互状态与持久状态边界不清。

优化方向：引入独立的 Viewer 画布层，让内容页作为可拖拽、可缩放的对象落在无限画布上；画布负责编排与导航，聚焦页（Stage）继续承载现有块编辑与 Agent 能力。

## 2. 需求理解与范围

### 2.1 覆盖的作品类型

| 作品类型 | 画布上的内容 | 画布能力 | 边界 |
| --- | --- | --- | --- |
| Deck 演示文稿 | 每页 slide 一个 HTML 内容帧 | 拖拽、resize、缩放/平移、多选、自动布局；聚焦后块编辑 | 画布排布不写回 Spec 页面顺序 |
| 数据报告 Report | 整份报告一个 HTML board（后续可拆 section frame） | 缩放/平移/编排、可选批注；聚焦后选模块并编辑 | 布局不改变报告内容与导出 |
| 数据海报 Poster | 单个固定比例 HTML board（尺寸来自 `spec.poster.canvas`，默认 1080×1350） | 缩放、等比 resize、模块选择、标题直接保存、Agent 修订、并排对比 | 画布 resize 只改 Viewer frame，不改 Spec 海报尺寸 |
| 项目管理 Project | 项目报告 HTML board + 项目看板 HTML board（来自 `viewer-snapshot.json` 的 tasks）+ 可选的 Viewer 白板元素 | 看板/报告排布、任务选择、便签/形状/文本/箭头、局部草稿 | 看板跨列拖动不改任务快照，仅本地草稿或引导 Agent；表格视图保留为独立面板 |
| 未来咨询图 | 架构图、思维导图、头脑风暴、Timeline 等 Viewer 原生结构化对象 | 未来阶段实现，复用同一画布与几何内核 | 属于 Viewer 文档，不进入 CLI Spec 与 HTML 导出 |

结论：

- **Deck、Data Report、Poster、Project 相关内容保持 HTML 为主**，作为可拖拽缩放的 HTML 内容帧。
- **看板 board 第一版仍为 HTML 帧**，任务卡保留在 HTML 内部，不单独建模为画布对象。
- **未来咨询图作为可插拔的 Viewer 原生图元层**，不提前实现，但数据模型与几何接口预留扩展点。

### 2.2 核心目标

1. 无限画布：Deck 页、报告、海报、项目报告/看板作为对象，支持拖拽、resize、整体缩放与平移。
2. 统一交互：选择、多选、框选、吸附、对齐、层级、锁定、自动布局、撤销/重做。
3. 保留编辑：双击/进入聚焦模式继续使用现有块选择、直接改字、Agent 修订、版本与导出。
4. 解耦：画布布局与标注是 Viewer 自有状态，不进入 Spec；Viewer 故障不影响 CLI/artifact/Agent 路径。
5. 可扩展：为未来架构图、思维导图、头脑风暴、Timeline 预留 node/edge 图元与几何内核。

### 2.3 不变量

- 不新增或修改 Spec 字段；不改 `spec-schema.ts`、`deck-schema.ts`、校验器、证据链路与渲染语义。
- 不把画布布局写入 Deck/Report/Poster Spec，也不把 Viewer 状态混入 `runs.json`。
- 画布布局丢失不影响 artifact 内容、导出与版本。
- 不伪造持久化：界面不声称支持底层不存在的保存能力。
- 旧 Viewer 保留回退能力，完成 parity 后再切换默认实现。

## 3. 参考 open-artifacts 的结论

### 3.1 值得借鉴

1. **TS 拥有文档，Rust/WASM 拥有几何与手势**
   - `open-artifacts-canvas` 维护场景镜像、相机、空间索引、命中、吸附、resize 与手势状态机。
   - TypeScript `canvas-engine` 负责 DOM 事件接入、patch 编码、文档更新；引擎只发出低频 `commit` / `selection` / `camera` 事件，不直接修改文档。
2. **Slides Canvas overview 的页面帧模式**
   - 页面 tile 自动布局；移动时用快照纹理，静止时切回真实 DOM（holes/活页面），保证文字清晰与可编辑。
3. **布局与内容分离**
   - `design` 的 `project/canvas.json` 单独保存 board/note 的 `{x,y,w,h}`，与 `.dc.html` 内容文件分离。
   - `slides` 的 Canvas overview 位置由顺序与 section 计算，不写入 `deck.json`。
4. **白板几何 `wb-geom`（WbGeom）**
   - 实际是 whiteboard 专用几何库：箭头路由、shape paths、命中、吸附、自由位置、相机等；`slides` 本身不依赖它。
   - 该思路适用于未来的咨询图与白板元素，但不需要照搬其手绘笔迹/颜料/brush 模块。

### 3.2 不照搬

- 不引入 React 技术栈；仓库现有 Svelte 5 + Vite 工具链可复用。
- 第一版不复刻完整 WebGL2 渲染引擎；页面帧数量有限，DOM/iframe 活帧 + CSS transform 足以支撑，必要时再对移动中的帧使用快照占位。
- 不移植 `wb-geom` 全部能力；第一版仅做 frame 交互，未来咨询图再启用 node/edge 几何模块。

## 4. 目标架构

### 4.1 分层

```text
packages/miao-viz-cli                    # 保持现状：spec / validate / render / export / review host server
  src/review/                            # 保留宿主 API；旧 UI 保留为 legacy fallback
        │ HTTP/JSON：runs、frames manifest、spec map、保存/修订/对话、viewer 布局存取
        ▼
packages/miao-viewer-core (TS, 纯模型)    # 画布文档模型、normalize、迁移、默认布局、页面匹配
        │
        ├── packages/miao-viewer (TS, Svelte 5 + Vite)   # 新 Viewer 前端
        │       ├─ canvas/        相机、内容帧、图元、选择、拖拽、缩放、overlay、minimap
        │       ├─ stage/         单页聚焦与现有块编辑/Agent 面板
        │       └─ api/           宿主 API 客户端、草稿、版本、布局持久化
        │
        └── crates/miao-viewer-canvas (Rust → WASM)      # 纯几何/手势核心
```

### 4.2 模块职责

| 模块 | 位置 | 职责 |
| --- | --- | --- |
| CLI / 宿主服务器 | `packages/miao-viz-cli/src/review/` | runs、版本、artifact 输出、Spec map、保存/修订/对话、Viewer 布局存取、静态资源托管 |
| Viewer 核心模型 | `packages/miao-viewer-core/` | `CanvasDocument`、`ContentFrame`、图元、normalize、版本迁移、默认布局、版次间页面匹配；不导入 CLI Spec / renderer |
| Viewer 前端 | `packages/miao-viewer/` | 画布、聚焦 Stage、检查器、工具栏、Agent 面板、版本与导出入口；纯 TS/Svelte |
| Rust 几何内核 | `crates/miao-viewer-canvas/` + TS 绑定 | 相机、命中、框选、吸附、resize、手势；未来 node/edge 路由与布局辅助 |
| 旧 Viewer | `packages/miao-viz-cli/src/review/review-ui*.ts` | 作为 legacy fallback，逐步退役；迁移期间保持可切换 |

### 4.3 画布数据模型

```ts
type CanvasDocument = {
  v: 1
  artifactKey: string              // 同一作品版本谱系共享一个 key
  camera: { x: number; y: number; zoom: number }
  frames: ContentFrame[]           // HTML 内容帧
  elements: CanvasElement[]        // Viewer 原生元素（当前最小白板，未来咨询图）
  updatedAt: string
}

type ContentFrame = {
  id: string                       // 稳定 id，如 slide:slide-3 / report:main / poster:main
  kind:
    | 'deck-slide'
    | 'report-board'
    | 'report-section'
    | 'poster-board'
    | 'project-report-board'
    | 'project-kanban-board'
  source: {
    runId: string
    revision?: string
    frameId: string                // 来自 frame manifest
  }
  frame: { x: number; y: number; w: number; h: number }
  fit: 'contain' | 'cover'
  aspectLocked: boolean            // deck / poster 默认 true
  locked?: boolean
  z?: number
  title?: string
}

type CanvasElement =
  | { id: string; kind: 'note' | 'shape' | 'text'; x: number; y: number; w?: number; h?: number; text?: string; color?: string; locked?: boolean }
  | { id: string; kind: 'arrow'; from: PointRef; to: PointRef; label?: string; color?: string }
  | { id: string; kind: 'diagram'; diagramKind: 'architecture' | 'mindmap' | 'brainstorm' | 'timeline'; data: unknown }
// diagram 为未来扩展占位，第一版不实现具体图形编辑器
```

### 4.4 两层缩放

- **相机缩放/平移**：只改变视口，不改变对象世界坐标。
- **对象 resize/缩放**：改变 frame 的 `w/h`，内部页面按 `fit` 缩放；Deck/Poster 默认等比锁定，可解锁自由拉伸或裁剪。

### 4.5 默认布局

- **Deck**：按 slide 顺序自动网格排布，参考 slides Canvas overview 的 tile/gap/行布局。
- **Report**：单个 board 居中适配视口；后续可按 section 拆分 frame。
- **Poster**：单个固定比例 board 居中，默认等比锁定；支持并排视图对比时仅复制 frame 视图，不复制内容。
- **Project**：项目报告 board 与看板 board 默认左右/上下排布；白板元素自由叠加。现有 `miao-viewer-whiteboard:<runId>` 本地草稿迁移到 Viewer 存储。

### 4.6 作品类型与画布对象映射

| 作品 | 内容帧 | 原生元素 |
| --- | --- | --- |
| Deck | `deck-slide` × N | 暂不开放 |
| Report | `report-board`（后续 `report-section`） | 暂不开放 |
| Poster | `poster-board` | 暂不开放 |
| Project | `project-report-board` + `project-kanban-board` | 第一版仅复用现有白板（note/shape/text/arrow） |
| 未来咨询图 | 可保留 HTML 报告/看板帧 | `diagram` 图元扩展 |

## 5. 解耦与故障隔离

### 5.1 Viewer 只拥有两类持久数据

1. **画布布局**：`CanvasDocument`（frame 位置/尺寸/相机，以及可选白板/图元）。
2. **现有草稿/会话状态**：保持现有保存与修订路径，不新增绕过校验的写入口。

### 5.2 内容修改边界

- 内容修改仍走现有发布服务：源 Spec hash 校验 → CLI validate → CLI render → 原子登记子版本。
- 画布布局不参与导出；丢布局不影响 artifact。
- Poster 的画布 resize 只改变 Viewer frame，不改变 `spec.poster.canvas`；要改海报比例必须走 Agent/CLI。
- Project 看板跨列拖动不写回 `viewer-snapshot.json` 或任务数据；仅允许明确标记的本地草稿或引导 Agent 修改源数据。

### 5.3 Viewer 故障降级

- 新 Viewer 静态资源、WASM 或前端脚本加载失败时：CLI 渲染、artifact 直链、skill/plugin/MCP 流程完全可用。
- Spec 编辑 adapter（spec-map、direct save、revision、conversation）与画布解耦：adapter 失败时画布仍可展示与编排，并提示手动编辑不可用、内容修改走 Agent。
- 布局存储与 `runs.json` 分离；布局损坏不影响 runs 与版本列表。

## 6. 宿主 API 契约

在现有 `review-server.ts` 上新增 Viewer 侧接口，不改既有接口语义。

### 6.1 帧清单

`GET /api/viewer/frames?runId=...`

```json
[
  {
    "id": "slide-1",
    "kind": "deck-slide",
    "title": "...",
    "aspect": 1.777,
    "renderUrl": "/artifacts/<runId>/primary?frame=slide-1&embed=1"
  }
]
```

- Deck：从现有 `composition.slides` 生成每页 frame。
- Report：整报 board；后续再按 section 拆分。
- Poster：`poster-board`，宽高来自 `spec.poster.canvas`（默认 1080×1350），默认等比锁定。
- Project：`project-report-board` + `project-kanban-board`（tasks 来自 `viewer-snapshot.json` 快照）。
- 帧 URL 由 **Viewer Adapter** 提供；Viewer 不依赖渲染器的 CSS class/ID 定位画布页面。可在渲染器补充稳定、非破坏性的 `data-miao-frame` 标记，或由 adapter 提供独立页面渲染入口。

### 6.2 布局存取

- `GET /api/viewer/layout/:artifactKey`
- `PUT /api/viewer/layout/:artifactKey`

要求：

- 存入现有 review storage 的原子写入目录，与 `runs.json` 分离。
- 最小信封校验（大小、版本、基本结构），具体 schema 由 `miao-viewer-core` 拥有。
- 同源/loopback 限制与现有 API 保持一致。

### 6.3 既有接口

`/api/runs`、`/api/runs/:id/spec-map`、保存/修订/对话/导出接口保持兼容；新 Viewer 通过适配层调用。

## 7. Rust 与 TypeScript 分工

### 7.1 分工表

| 关注点 | Rust / WASM | TypeScript |
| --- | --- | --- |
| 画布数据模型、ID、版本迁移、默认布局、页面匹配 | 否 | `miao-viewer-core` |
| 持久化、草稿、撤销/重做、API 客户端、冲突处理 | 否 | `miao-viewer` |
| 相机数学：world↔screen、指针中心缩放、fit、pan、glide、可视区裁剪 | 是 | 绑定 |
| 命中测试、框选、空间索引 | 是 | 绑定 |
| 手势状态机：select / move / resize / pan / zoom / marquee / 多选 | 是（输出 commit/selection/camera 事件） | DOM 事件接入、应用 commit |
| 吸附：网格、对象边/中心、参考线、最小尺寸、等比锁定、Alt 复制 | 是 | 参考线 UI 展示 |
| 未来咨询图几何：node/edge 命中、肘形/直线路由、树形/分层布局辅助、自由位置 | 是（预留扩展） | Schema、渲染、编辑 UI |
| 画面内容渲染（HTML 内容帧） | 否 | iframe/DOM 活帧 + CSS transform |
| Overlay（选择框、手柄、参考线、标签、小地图） | 可选，后期 WebGL 画网格/参考线 | 先 DOM/SVG |
| Spec / 证据 / 校验 / 渲染 / 导出 / MCP / skill | 否 | CLI（TS）保持不变 |

### 7.2 建议

- Rust 只做纯几何与手势内核，不碰 DOM、文件与 schema。
- 第一版不做 WebGL 全渲染器；页面内容保持 DOM/iframe，必要时移动中使用快照占位，静止后恢复活帧。
- Rust 实现节奏可选：
  - **推荐 A**：先以 TS 纯函数实现 `CanvasMath` 并稳定接口，再下沉到 Rust/WASM。
  - **推荐 B**：从第一天建立 `crates/miao-viewer-canvas` + TS 绑定包，直接按 open-artifacts 模式实现相机/命中/吸附/resize/手势。
- WASM 只在浏览器端加载，不进入 CLI Node 打包；构建产物由脚本生成并随 Viewer 静态资源发布。

### 7.3 未来咨询图的 Rust 扩展

- 现有白板 note/shape/text/arrow 可作为原生元素的起点。
- 未来在 Rust 内核中增加 `geom` 模块：节点命中、连线（直线/肘形）路由、吸附、自由位置搜索、树形/分层布局辅助；不引入手绘笔迹/颜料模块。
- 图类型 schema、工具与编辑状态位于 `miao-viewer-core` / `miao-viewer`，不耦合 CLI Spec。

### 7.4 WASM 分发与加载

用户不需要手动安装或加载 WASM。Viewer 由本地宿主服务器（`miao-viz review serve`）托管，WASM 随 CLI/Viewer 分发并自动加载。

加载流程：

1. 用户执行 `miao-viz review serve`，打开本地 `http://127.0.0.1:<port>/`。
2. 浏览器加载 Viewer 前端 JS/CSS。
3. 进入画布时懒加载 `initViewerCanvas()`（不在首页加载），只初始化一个实例（单例 Promise），后续所有画布交互复用。
4. 加载失败或超时：画布降级为 TS/DOM 简化交互或提示高级编排不可用；artifact 预览、Agent/CLI 路径不受影响。

两种打包加载方式：

| 方式 | 做法 | 优点 | 缺点 |
| --- | --- | --- | --- |
| A. 内联 base64（open-artifacts 方式） | 构建时把 `.wasm` 转为 base64 TS 模块并打入 Viewer JS，`initSync` 同步初始化 | 零额外请求，无 MIME/路径问题，对 Bun 单文件、离线、任意子路径最稳 | 体积膨胀约 33%，增大主 JS 包 |
| B. 静态资源 | 构建输出 `canvas.<hash>.wasm` 随 Viewer 资源打入 CLI 包；review server 提供 `/viewer/assets/canvas.<hash>.wasm`，前端 `WebAssembly.instantiateStreaming(fetch(url))` | 流式编译、浏览器可缓存、主 JS 更小 | 需正确设置 `Content-Type: application/wasm`、资源路径、Bun 原生二进制打包与 hash 缓存 |

选择建议：

- 几何内核体积较小（约几百 KB 内）且需兼容 Bun 单文件发布时，优先 **A（内联 base64）**，实现最简单。
- 后续内核变大、需要流式加载和浏览器长期缓存时切换 **B**；两种方式由 TS 绑定层屏蔽，上层接口不变。

实现细节：

- Rust 侧用 `wasm-bindgen` / `wasm-pack --target web` 生成 glue，TS 封装在 `packages/miao-viewer-canvas-wasm`。
- 内联方式：
  ```ts
  import wasmBase64 from './generated/canvas_b64'
  const bytes = Uint8Array.from(atob(wasmBase64), c => c.charCodeAt(0))
  await initSync({ module: new WebAssembly.Module(bytes) })
  ```
- 静态资源方式：
  ```ts
  const url = `/viewer/assets/canvas.${HASH}.wasm`
  await init(url) // 内部 instantiateStreaming，失败回退 instantiate(ArrayBuffer)
  ```
- 构建链：
  - 新增 `npm run build:wasm`（cargo + wasm-bindgen）；
  - `build:viewer` 产出静态资源或内联模块；
  - `build:cli` 将 Viewer 产物复制进 `packages/miao-viz-cli/dist/viewer/` 并加入 npm `files`；
  - Bun 原生二进制需验证资源可读；使用内联 base64 可完全规避该问题。
- 缓存：静态资源使用内容 hash 文件名并设置 `Cache-Control: immutable`；入口 HTML/JS 使用 `no-cache`。
- WASM 仅在浏览器加载，不进入 CLI Node 进程；不需要用户联网或从 CDN 下载。

## 8. 交互设计

### 8.1 两种模式

- **Canvas 模式**：无限画布总览；负责编排、浏览、选择、多页对照与进入聚焦。
- **Stage 模式**：聚焦单个页面或 board；复用现有块选择、直接改字、Agent 修订、版本与导出能力。

### 8.2 Canvas 交互

- 缩放/平移：滚轮、触控板、Space+拖动、背景拖动、pinch、键盘/按钮预设（适应、100%、选区）。
- 选择：点击、Shift 多选、框选 marquee、全选。
- 移动：拖拽、方向键微调、Alt 拖拽复制。
- Resize：八向手柄、最小尺寸、等比锁定、吸附。
- 布局：自动网格/重置、对齐、distribute、层级（前移/后移）、锁定。
- Overlay：选择框、手柄、吸附参考线、标签、marquee、底部工具栏、缩放控件、可选小地图。
- 检查器：选中 frame 显示标题、尺寸、fit、锁定、来源页等。
- 双击/Enter：进入 Stage 聚焦。

### 8.3 Stage 交互

- 保留现有 Deck inspector、块选择、内联文字编辑、草稿/保存状态、Agent 对话、版本与导出。
- 画布选择与 Stage 选择联动；Stage 的编辑不依赖画布布局。
- Poster 聚焦后复用现有 poster 模块选择、标题直接保存、Agent 修订。
- Project 聚焦后复用报告块编辑与看板任务上下文 Agent 会话；表格保留为独立面板。

### 8.4 版次与布局

- 布局按 `artifactKey` 归属作品谱系，跨版本共享。
- 帧以稳定 `id` 匹配；新版本新增页面追加到自动布局位置，未匹配对象保留为隐藏/待处理，不自动删除用户布局。

## 9. 未来扩展：咨询图

- 支持类型：架构图、思维导图、头脑风暴、Timeline 等咨询常用图。
- 统一基础图元：`nodes`（文本/形状/容器/位置/父子）+ `edges`（节点/点位连接、直连/肘形、标签）。
- 各图类型主要差异在布局算法与工具：
  - 架构图：分层节点 + 连线 + 容器分组
  - 思维导图：树形/放射布局
  - 头脑风暴：自由节点 + 连线 + 便签
  - Timeline：时间轴 + 泳道 + 里程碑
- 与 HTML 内容帧混排：同一画布可同时放置报告 HTML frame 与原生咨询图。
- 触发条件：出现实际混排或咨询图需求后启动；第一版只预留模型与几何扩展点，不实现具体图形编辑器。

## 10. 实施计划

### Phase 0：分支与基线

- 确定基线并新建 `feat/viewer-canvas`。
- 输出设计文档并更新 `lat.md` 的 Viewer 架构说明。
- 固化不变量清单与回退策略。
- 基线检查：`npm run test:run`、`npm run build:cli`、`npm run test:e2e`。

### Phase 1：契约与宿主 API（TS）

- 新建 `packages/miao-viewer-core`：`CanvasDocument`、`ContentFrame`、`CanvasElement`、normalize、默认布局、版本匹配。
- 新增 Viewer 布局存储与 `GET/PUT /api/viewer/layout/:artifactKey`。
- 新增 `GET /api/viewer/frames` 与各类型 frame adapter（Deck 分页、Report/Poster board、Project 报告与看板 board）。
- 迁移现有 Project 白板 localStorage 草稿到 Viewer 布局存储。
- 单测：模型 normalize/迁移、存储原子性、frames 清单、旧接口回归。

### Phase 2：几何内核（Rust/WASM + TS 绑定）

- 建立 `crates/miao-viewer-canvas`：camera、hit、marquee、snap、resize、gesture。
- 建立 TS 绑定包，接口与 `miao-viewer-core` 类型一致；Rust 单测 + TS 集成测试。
- 预留未来 node/edge 几何接口，不在本阶段实现咨询图编辑。

### Phase 3：新 Viewer 前端与画布（TS / Svelte 5）

- 新建 `packages/miao-viewer`（Svelte 5 + Vite），构建静态资源由 review server 托管；保留 `MIAO_VIEWER=legacy` 回退。
- 内容帧渲染：iframe/DOM 活帧 + camera transform；屏幕外裁剪/懒加载；拖动时可切快照占位。
- 实现 Canvas 交互、Overlay、工具栏、检查器与布局持久化。
- 第一版支持：Deck 多页 tile、Report/Poster board、Project 报告 + 看板 board（HTML）、项目白板元素。

### Phase 4：聚焦页与现有能力迁移

- 实现 Stage 模式，迁移当前块选择、直接改字、Agent 修订、版本与导出。
- Spec 编辑 adapter 可选加载；失败时画布仍工作并提示走 Agent。
- 版本切换按稳定 frame id 复用布局。

### Phase 5：兼容、测试与切换

- E2E 覆盖四类作品、布局持久化、Stage 编辑保存、版次继承、降级与回退。
- 回归 CLI 全链路 smoke 与现有测试。
- 性能验证（20–50 页 Deck）并按需启用快照占位。
- 更新 `lat.md/review-viewer.md`、skill reference。
- 默认启用新 Viewer，保留一个版本的 legacy 开关。

### Phase 6：未来咨询图（另行启动）

- 定义 graph/diagram schema 与插件接口。
- 优先实现 1–2 类咨询图，再扩展架构图/头脑风暴/Timeline。
- 复用 Rust 几何内核；评估 Agent/MCP 读写能力时单独设计。

## 11. 测试与验收

### 11.1 功能验收

- Deck 每页与 Report/Poster board 可拖拽、resize、缩放/平移并持久化 Viewer 布局；Spec 未被修改。
- Poster 画布 resize 后刷新保持，聚焦编辑与导出正常。
- Project 报告与 HTML 看板可排布；跨列拖动不写回任务快照；白板草稿迁移成功。
- 现有块编辑、直接保存、Agent 修订、版本、导出不回归。
- 新版 Viewer 或 WASM 加载失败时，CLI 渲染、artifact 直链、skill/plugin 路径可用。
- 新建 Viewer 模块不依赖 CLI Spec/renderer；文件保持在 500 行限制内。

### 11.2 工程检查

```bash
npm run test:run
npm run build:cli
npm run test:e2e
npm run check:size
lat check
```

## 12. 风险与待确认决策

1. **分支基线**：当前 `codex/review-viewer-pi-persistence` 存在大量未提交 Viewer 改动，需确认提交后切分支还是从 `main` 新建。
2. **Report 粒度**：MVP 整报单 board，还是首版即拆 section/block frame。
3. **Rust 节奏**：按方案 B 从第一天用 Rust/WASM 做几何内核，还是先 TS 纯函数稳定接口后下沉。
4. **前端栈**：新 Viewer 使用 Svelte 5 + Vite 独立打包（推荐），还是继续零构建内联 JS。
5. **旧 Viewer 处理**：保留 legacy 回退开关的周期与退役条件。
6. **项目管理范围**：第一版是否包含现有项目白板元素迁移，还是仅项目报告 + HTML 看板。
7. **Poster 并排对比**：是否需要同源多帧并排视图。

## 13. 关键文件参考

| 文件/路径 | 说明 |
| --- | --- |
| `packages/miao-viz-cli/src/review/review-ui.ts` | 当前 Viewer HTML 拼装入口 |
| `packages/miao-viz-cli/src/review/review-ui-runtime.ts` | 当前 Viewer 核心浏览器运行时（与渲染器 DOM 强耦合） |
| `packages/miao-viz-cli/src/review/review-server.ts` | 本地宿主服务器与 API |
| `packages/miao-viz-cli/src/review/review-p2.ts` | `artifactSpecMap` |
| `packages/miao-viz-cli/src/review/review-snapshot.ts` | `viewer-snapshot.json`（含 project tasks） |
| `packages/miao-viz-cli/src/review/review-whiteboard.ts` | 当前项目白板（localStorage） |
| `packages/miao-viz-cli/src/review/review-workspace-views.ts` | 项目看板/表格面板 |
| `packages/miao-viz-cli/src/deck-renderer.ts` | Deck 自包含 HTML |
| `packages/miao-viz-cli/src/html-export.ts` | Report 自包含 HTML |
| `packages/miao-viz-cli/src/poster/poster-renderer.ts` | Poster 渲染 |
| `packages/miao-viz-cli/src/cli-render.ts` | composition 与 review 事件发布 |
| `docs/viewer-agent-conversation-plan.md` | Viewer 交互优化既有评审提案 |
| `docs/deck-editing-and-agent-revision-design.md` | Deck 局部编辑与 Agent 修订技术方案 |
