# S04 · 图谱与链路完成文档

## 1. 阶段目标
图谱与链路使用真实工作区数据，支持动态布局、缩放、导出、来源详情、拖拽排序、节点编辑和锁定。

## 2. 实际改动
- 修改：`src/main/resources/static/api.mjs` —— 增加节点编辑和链路更新请求。
- 修改：`src/main/resources/static/render.mjs` —— 按真实节点、边、来源和链路渲染图谱与链路。
- 修改：`src/main/resources/static/app.mjs` —— 增加图谱选择、缩放、布局切换、拖拽排序、节点编辑和锁定交互。
- 修改：`src/main/resources/static/index.html` —— 增加节点编辑弹窗与冲突图例。
- 修改：`src/main/resources/static/style.css` —— 增加冲突状态颜色。

## 3. 接口与数据结构
| 方法 | 路径 | 入参 | 出参要点 | 状态 |
| --- | --- | --- | --- | --- |
| PATCH | `/api/workspaces/{id}/nodes/{nodeId}` | `title,status,band,userNote` | 更新后的 `WorkspaceView` | 已验收 |
| PUT | `/api/workspaces/{id}/chain/{nodeId}` | `band,anchorNodeId,position` 或 `locked` | 更新后的 `WorkspaceView` | 已验收 |
| GET | `/api/workspaces/{id}` | 无 | 真实 nodes、edges、chain、sources | 已验收 |
| GET | `/api/workspaces/{id}/sources` | 无 | 当前工作区来源列表 | 已验收 |
数据库变更：无。

## 4. 关键实现决策
- 决策：最多五个节点采用固定布局，更多节点按链路阶段环形布局；原因：兼容原型的中心关系图并避免节点数量增长后相互覆盖；影响：大图可滚动并保持节点与边可见。
- 决策：链路页隐藏图谱 viewport 后再展示链路；原因：原生 `hidden` 不覆盖现有 flex display；影响：链路完整占据图谱内容区，跨阶段拖拽目标可见。
- 决策：来源标签优先使用真实 source kind；原因：节点的 sourceKind 可能在编辑或冲突处理后与来源记录不同；影响：图谱与来源详情按当前来源记录显示用户原话或 AI 推断。
- 决策：移除链路编辑按钮的重复事件委托；原因：渲染器已绑定按钮事件；影响：一次点击只打开一个编辑弹窗。

## 5. 自测记录
- 编译与静态检查命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; node --check src/main/resources/static/api.mjs; node --check src/main/resources/static/render.mjs; git diff --check`
  ```text
  Maven quiet compile：退出码 0
  三个 ES module 语法检查：退出码 0
  git diff --check：退出码 0，仅提示既有 CRLF 转换
  ```
- 浏览器验收：H2 工作区真实数据载入六个节点和五条边，图谱节点数 `6`、边数 `5`；来源对话框显示六条真实来源，console error/warn 数为 `0`。
- 浏览器验收：节点编辑后显示“种子来源标记规则”、状态“已确认”、阶段“基础”和备注“用户认可的种子来源要求”，刷新后仍保持；锁定后刷新仍显示“解锁逻辑节点”。
- 浏览器验收：图谱缩放从 100% 增至上限 130%，导出得到 `未命名创意.json`；链路同阶段排序和跨阶段移动均在刷新后保持。
- 布局回归：链路页 `#graphViewport` 的 computed display 为 `none` 且高度为 `0`，`#graphChain` 从顶部开始占据内容区。

## 6. 已知问题与遗留
- 无。

## 7. 下一阶段前置条件
版本列表和手动快照复用现有 `ideamind_image_version` 表，并补充只读版本查询和手动快照接口。

## 8. 建议 commit message
`feat(stage-04): 接通图谱与逻辑链路编辑`
