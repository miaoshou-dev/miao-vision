# 评测发现

## 社区活动首期中文字段没有标准证据

原始输入 `cases/09-activities/period-1.csv` 的字段为 `月份,类别,场次`。执行 `data analyze` 后上下文中的 `evidence` 为空；`spec block instantiate snapshot-ranking` 能生成规格，但 `spec validate --verify` 报 `INSIGHT_EVIDENCE_NOT_FOUND`。同数据的 `control-1.csv` 使用 `category,events` 字段并去掉单值月份列，可生成 `total` 和 `by_dimension` 证据并通过校验。额外对照保留三列和全部数据，只将字段名依次改为 `month,category,events`，同样产生了 `total` 和 `by_dimension` 证据；这缩小了问题范围，但尚未确认底层根因。

对照数据的周期更新已验证总场次 6 → 10、差值 4、新类别音乐进入排名。原始中文案例尚未完成跨期评测；不要将对照数据的通过计入该任务通过率。要确认根因，还需检查查询错误和字段名处理。结果应按当次 CLI 版本记录，修复后重新评测。
