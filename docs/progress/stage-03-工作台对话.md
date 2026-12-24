# S03 · 工作台对话完成文档

## 1. 阶段目标

工作台对话真实接通：让 turns、选项、依据、待确认和确认显示实际工作区数据，刷新后能够恢复。

## 2. 实际改动

- 新增：`src/main/java/com/ideamind/dto/CreateWorkspaceRequest.java` —— 可选标题和首句话请求 DTO。
- 新增：`src/main/resources/static/api.mjs` —— 配置、工作区、turns、全图确认和来源请求。
- 新增：`src/main/resources/static/render.mjs` —— 安全文本节点渲染对话、候选和来源。
- 修改：`src/main/java/com/ideamind/controller/WorkspaceController.java` —— 保留旧空请求行为，增加标题/首句话支持与 sources 查询。
- 修改：`src/main/java/com/ideamind/service/WorkspaceService.java` —— 在事务中创建带标题和首句话的创意，新增只读来源列表；修复模型操作未返回阶段时的空值回退。
- 修改：`src/main/resources/static/app.mjs` —— 启动加载配置/真实工作区，持久化工作区 ID，创建、切换、发送、加载来源和全图确认。
- 修改：`src/main/resources/static/index.html` —— 增加依据对话框容器。
- 删除：无。

## 3. 接口与数据结构

| 方法 | 路径 | 入参 | 出参要点 | 状态 |
| --- | --- | --- | --- | --- |
| POST | `/api/workspaces` | 无 body 保持原行为；JSON `{title?,firstThought?}` | WorkspaceView，首句话会生成真实 user/assistant messages | 已验收 |
| POST | `/api/workspaces/{id}/turns` | 原 TurnRequest，包括消息级 multi 使用的 questionId 与 selectedChoices | 返回持久化后的 WorkspaceView | 已验收 |
| GET | `/api/workspaces/{id}/sources` | 无 | 对话依据 SourceDto 列表 | 已验收 |
| POST | `/api/workspaces/{id}/confirm-image` | 原 ConfirmationRequest | WorkspaceView 与确认为真后的版本 | 已验收 |

原有 turn 与 confirm-image 接口语义未变，数据库 schema 无变更。纯空 body 的创建继续采用既有服务调用。

## 4. 关键实现决策

- 决策：AI 提案的确认/修改反馈经 turns；`confirm-image` 只在无 pendingProposal 时确认整张画像；原因：既有后端会在存在 pendingProposal 时拒绝整图确认；影响：选择操作只提交当前问题的真实 questionId 和 choice ID。
- 决策：多选仍以 MessageDto.multi 为准；原因：后端和数据库均用消息级字段；影响：多选选中后与自由输入一次性提交，单选点击立即提交。
- 决策：POST 创建通过 servlet request 读取空 body 或 JSON body，限制请求体 16 KiB，并将解析错误作为 400；原因：空 body 在具备/不具备 Content-Type 时均需兼容；影响：旧客户端空请求保留，新 UI 可传标题和首句话。
- 决策：`bandFor` 对 null `requestedBand` 回退至原有 node type 映射；原因：本地冲突模型合法返回不带 band 的 operation，原来的 `List.of(...).contains(null)` 会抛 NullPointerException；影响：不改变阶段优先级或访谈推理算法。
- 决策：未配置在线模型时如实显示“离线规则”，继续显示规则模式的实际回复和冲突候选；原因：不把原型数据当 AI 结果；影响：普通开放聊天不伪造 LLM 候选或 multi=true。

## 5. 自测记录

- 编译/检查命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; node --check src/main/resources/static/api.mjs; node --check src/main/resources/static/render.mjs; git diff --check`
  ```text
  Maven quiet compile：退出码 0
  三个 ES module 语法检查：退出码 0
  git diff --check：退出码 0，仅提示 CRLF 转换
  ```
- 测试命令：`mvn -q test`
  ```text
  Maven quiet test：标准输出空
  测试进程退出码：0
  ```
- H2 API 全流程输出：`{"online":false,"noBodyStatus":201,"emptyJsonStatus":201,"newStatus":201,"firstThoughtStored":true,"proposalKind":"CONFLICT","choiceCount":3,"multi":false,"sourceCount":1,"proposalResolved":true,"imageConfirmed":true,"planVersion":1,"messagesRestored":5}`。
- 浏览器验收：在线规则回复、conflict question options、依据展开/来源对话框、单选提交、关闭过期选项、刷新恢复均走 H2/API 真数据。console 异常数为 0。
- 安全验收：输入字面 `<img ... onerror=...>` 后显示为文本节点，`#chatMessages img` 数量 0，未执行脚本。
- 无法通过离线环境验证的情况：GET config 返回 online=false，真实在线模型候选生成和 MessageDto.multi=true 场景需要本机配置在线模型后复验。没有写入固定候选作为替代。

## 6. 已知问题与遗留

- 遗留项 1：当前运行环境没有在线模型配置；离线规则不推断任意开放式念头候选，故在线 LLM/多选候选分支待配置本机模型后验收。

## 7. 下一阶段前置条件

进入 S4 前重读索引及图谱/链路章节。图谱画布现为空态容器，S4 用 WorkspaceView 动态节点与连线填充，不在静态 HTML 放置示例节点。

## 8. 建议 commit message

`feat(stage-03): 接通真实对话与提案确认流程`
