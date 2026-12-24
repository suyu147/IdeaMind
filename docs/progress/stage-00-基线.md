# S00 · 基线完成文档

## 1. 阶段目标

基线：读方案书与现有代码，输出实施计划与接口/表/文件清单。

## 2. 实际改动

- 新增：`docs/progress/index.md` —— 建立 S0–S8 阶段状态总索引。
- 新增：`docs/progress/stage-00-基线.md` —— 固化基线、实施计划与接口/表/文件清单。
- 方案来源：本任务给出的完整实现要求；补充方案文档为项目根目录 `IdeaMind-原型还原与真实能力补齐-实施方案.md`。
- 进度：S1–S8 尚未开始。当前工作区已有的跟踪文件删除和其他未提交变更未纳入本阶段修改。

## 3. 接口与数据结构

| 方法 | 路径 | 入参 | 出参要点 | 阶段 |
| --- | --- | --- | --- | --- |
| GET | `/api/config` | 无 | online、backend | 既有，保留 |
| POST | `/api/workspaces` | 可选 title、firstThought | WorkspaceView | S1 可选扩展 |
| GET | `/api/workspaces/{id}` | 无 | WorkspaceView | 既有，保留 |
| POST | `/api/workspaces/{id}/turns` | TurnRequest | WorkspaceView | 既有，保留 |
| PATCH | `/api/workspaces/{id}/nodes/{nodeId}` | NodeEditRequest | WorkspaceView | 既有，保留 |
| PUT | `/api/workspaces/{id}/chain/{nodeId}` | ChainMoveRequest | WorkspaceView | 既有，保留 |
| POST | `/api/workspaces/{id}/confirm-image` | ConfirmationRequest | WorkspaceView | 既有，保留 |
| GET | `/api/workspaces/{id}/plan` | 无 | title、version、overview、sections、remaining、markdown | 既有，保留 |
| GET / PATCH | `/api/workspaces`；`/api/workspaces/{id}` | 列表无入参；改名 title | 工作区列表；修改后 DTO | S1 新增查询/改名能力 |
| GET / POST | `/api/workspaces/{id}/versions` | 无 | 版本列表；手动快照 | S5 |
| GET | `/api/workspaces/{id}/sources` | 无 | 来源 DTO 列表 | S3 |
| GET / POST | `/api/community/ideas` | 可选 topic、query、sort；发布内容 | 社区列表；已发布点子 | S7 |
| POST | `/api/community/ideas/{id}/favorite` | 无 | 收藏状态、计数 | S7 |
| POST | `/api/community/ideas/{id}/fork` | 无 | 新建工作区结果 | S7 |
| GET / PATCH | `/api/profile` | 修改 name、bio | 单用户资料 | S7 |
| GET / PATCH | `/api/settings` | 设置偏好字段 | 持久化设置 | S7 |

数据库变更：本阶段无。后续复用 `ideamind_workspace/message/node/edge/chain_item/proposal/source/image_version`；计划新增 `ideamind_community_idea`、`ideamind_favorite`、`ideamind_profile`、`ideamind_settings`，使用双库兼容 DDL。

文件清单：前端 `static/index.html`、`style.css`、`app.mjs` 迁移与联调；新增 `static/api.mjs`、`static/render.mjs`；按调用职责保留并审查 `static/engine.mjs`、`static/portrait.mjs`；继续使用 `static/vendor/Sortable.min.js`。后端沿用 `WorkspaceController`、`WorkspaceService`、`PortraitPlan`，扩展 mapper 并新增社区、个人资料、设置、版本与工作区列表的 DTO、entity、mapper、service、controller；DDL 写入 `src/main/resources/schema.sql`。不修改原型、数据库配置或既有对话与画像算法。

## 4. 关键实现决策

- 决策：多选属性按消息读取 `MessageDto.multi`；原因：现有 `MessageDto`、`MessageEntity` 和 `ideamind_message.multi` 都在消息级保存，`ChoiceDto` 没有 `multi` 字段；影响：保留数据模型和接口行为，不新增迁移字段。用户已明确采纳此方案。
- 决策：方案书采用项目根目录已有的实施方案文档，并将完整任务要求作为实现约束；原因：当前仓库不存在 `docs/spec/`；影响：后续阶段按本索引和任务说明推进，不假定存在未提交的 spec 文件。
- 决策：S1–S8 按 AGENTS.md 顺序执行；原因：阶段完成点与每阶段验证要求明确；影响：每完成一阶段先写该阶段报告再进入下一阶段。
- 决策：现有数据库连接和 profile 不触碰；原因：仓库规则及用户任务已明确约束；影响：后续仅在真实环境运行 API 验证，不回显连接配置。

## 5. 自测记录

- 命令：`mvn -q -DskipTests compile`
  ```text
  mvn -q -DskipTests compile
  标准输出：空（Maven quiet 模式）
  退出码：0
  ```
- 基线确认：controller 的八个既有 API、WorkspaceView 字段、节点状态和逻辑链路阶段与任务约束一致。`PortraitPlan` 按真实工作区构造方案。
- 环境记录：本次只确认本机 3306 可连接，未连接或读出数据库内容；S0 不执行写数据库操作。
- 人工步骤：后续对 1440px 原型与运行页逐块比对，并对 375/768/1024/1440px 展开/收起、页面切换和移动端抽屉验收。

## 6. 已知问题与遗留

- S0 遗留项：无。未实现功能均在索引中标为未开始阶段。
- 原先任务措辞 `choice.multi` 与现有消息级字段表述不同，已由用户确认使用 `MessageDto.multi`，功能语义保持不变。
- `docs/progress/index.md` 与本文件是本阶段新建的进度基线。

## 7. 下一阶段前置条件

进入 S1 时重读 `docs/progress/index.md` 和根目录实施方案。仅实施新表、工作区列表与改名的后端能力，完成 Maven 编译和接口冒烟后形成 S1 文档。

## 8. 建议 commit message

`docs(stage-00): 建立实现基线与进度索引`
