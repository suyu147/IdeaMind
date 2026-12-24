# S01 · 数据层与工作区基础接口完成文档

## 1. 阶段目标

数据层与工作区基础接口：增加工作区列表与改名，并为后续功能准备可复用的数据查询。

## 2. 实际改动

- 新增：`src/main/java/com/ideamind/dto/WorkspaceSummaryDto.java` —— 工作区卡片及侧栏摘要 DTO。
- 新增：`src/main/java/com/ideamind/dto/WorkspaceRenameRequest.java` —— 工作区改名请求 DTO。
- 修改：`src/main/java/com/ideamind/controller/WorkspaceController.java` —— 增加列表与改名接口。
- 修改：`src/main/java/com/ideamind/service/WorkspaceService.java` —— 读取列表摘要、待确认与节点计数；校验并保存标题，更新存在的项目根节点；有效操作后更新工作区时间。
- 修改：`src/main/java/com/ideamind/mapper/WorkspaceMapper.java` —— 列表排序、工作区改名、更新时间戳。
- 修改：`src/main/java/com/ideamind/mapper/NodeMapper.java` —— 真实活跃节点数及项目摘要查询。
- 修改：`src/main/java/com/ideamind/mapper/ProposalMapper.java` —— 待确认提案数量统计。
- 修改：`src/main/java/com/ideamind/mapper/MessageMapper.java` —— 备用最近用户原话查询。
- 删除：无。

## 3. 接口与数据结构

| 方法 | 路径 | 入参 | 出参要点 | 状态 |
| --- | --- | --- | --- | --- |
| GET | `/api/workspaces` | 无 | 按更新时间排序的真实列表，返回 id、title、status、summary、updatedAt、pendingCount、nodeCount、automationReady | 已验收 |
| PATCH | `/api/workspaces/{workspaceId}` | `{ "title": "..." }` | 改名后的列表项；名称为空或超 255 字符返回 400，不存在工作区返回 404 | 已验收 |

数据库变更：无。列表与改名只用既有工作区、节点、消息及提案表。社区、收藏、profile 和 settings 表按用户要求放到 S7 一并建立。

## 4. 关键实现决策

- 决策：状态映射复用工作区 `automationReady`，值为 `ready` 或 `exploring`；原因：方案已有布尔状态且不得引入新的节点状态；影响：列表状态与已有生成条件一致。
- 决策：优先采用活跃项目根节点 detail 作为摘要，无摘要时取最近用户原话；原因：卡片应概括真实创意内容；影响：空白新工作区摘要为空，不补演示内容。
- 决策：改名同步活跃项目根节点 title；原因：根节点是该创意的项目名称；影响：工作区卡片与图谱根节点名称一致。
- 决策：每轮对话、画像节点修改、链路写入和画像确认更新工作区 `updated_at`；原因：列表需反映有效编辑的近期性；影响：现有 schema 和 API 返回结构不变。
- 决策：保持现有 `MessageDto.multi` 消息级多选语义，社区等四张表不进入 S1；原因：用户已确认多选模型，并明确选择这些表在 S7 与配套接口、页面一起建立；影响：S1 无数据库 schema 变更。

## 5. 自测记录

- 编译命令：`mvn -q -DskipTests compile`
  ```text
  标准输出：空（Maven quiet 模式）
  git diff --check：退出码 0（有现存 LF/CRLF 转换提示）
  进程退出码：0
  ```
- 全套测试命令：`mvn -q test`
  ```text
  标准输出：空（Maven quiet 模式）
  测试进程退出码：0
  ```
- H2 API 冒烟命令：`$env:SPRING_DATASOURCE_URL='jdbc:h2:mem:ideamind_s1;DB_CLOSE_DELAY=-1'; $env:SPRING_DATASOURCE_USERNAME='sa'; $env:SPRING_DATASOURCE_PASSWORD=''; $env:SPRING_DATASOURCE_DRIVER_CLASS_NAME='org.h2.Driver'; $env:SERVER_PORT='8091'; mvn -q spring-boot:run`，再调用 GET 列表、POST 建立工作区、PATCH 改名和 GET 详情。
  ```text
  {"initialCount":0,"createdId":"7b64f850-a63d-4f3f-a908-a5a3261f5541",
   "renamedTitle":"S1 H2 冒烟创意","listHasRenamed":true,
   "restoredTitle":"S1 H2 冒烟创意","invalidTitleStatus":400,"missingWorkspaceStatus":404}
  在线 POST turns 后摘要为用户实际提交的首句，status=exploring，时间戳有效。
  ```
- MySQL 曾以既有默认 profile 成功启动并连接，但为隔离验收写入数据，具体列表/改名冒烟在临时内存 H2 上完成；数据库配置未改动。

## 6. 已知问题与遗留

- S1 遗留项：0。手动根节点与最近用户原话摘要在 H2 冒烟流程中已覆盖后者；既有真实数据库的业务记录保持未修改。
- 新增接口已在 H2 测试。未来社区/profile/settings 双数据库 DDL 与行为仍待 S7 验证。

## 7. 下一阶段前置条件

进入 S2 前重读索引与方案书 CSS/页面基准。迁移原型 DOM 与 CSS 时保持原型只读，并维持单页 `/` 可工作的 Spring 静态入口。

## 8. 建议 commit message

`feat(stage-01): 增加工作区列表和改名接口`
