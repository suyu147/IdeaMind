# S06 · 创意库完成文档

## 1. 阶段目标
创意库使用真实工作区列表提供统计、状态筛选、搜索、相对时间和多工作区切换。

## 2. 实际改动
- 修改：`src/main/resources/static/render.mjs` —— 增加创意库统计和项目卡片安全渲染。
- 修改：`src/main/resources/static/app.mjs` —— 增加创意库页面加载、筛选、搜索和卡片切换。
- 修改：`src/main/resources/static/style.css` —— 增加工作区卡片元信息样式。

## 3. 接口与数据结构
| 方法 | 路径 | 入参 | 出参要点 | 状态 |
| --- | --- | --- | --- | --- |
| GET | `/api/workspaces` | 无 | `title,status,summary,updatedAt,pendingCount,nodeCount,automationReady` | 已验收 |
| GET | `/api/workspaces/{id}` | 工作区 ID | 完整 `WorkspaceView`，切换后刷新工作台 | 已验收 |
数据库变更：无。

## 4. 关键实现决策
- 决策：统计直接从服务端工作区列表计算；原因：列表 DTO 已包含状态和节点计数；影响：统计与卡片来自同一批真实数据。
- 决策：搜索同时匹配标题和摘要，状态筛选在前端即时组合；原因：当前工作区数量适合一次读取且不新增查询接口；影响：筛选切换不改变数据库内容。
- 决策：时间显示采用“刚刚、N 分钟前、昨天、N 天前、月日”；原因：与原型时间信息密度一致；影响：排序仍由服务端更新时间负责。

## 5. 自测记录
- 编译与静态检查命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; node --check src/main/resources/static/api.mjs; node --check src/main/resources/static/render.mjs; git diff --check`
  ```text
  Maven quiet compile：退出码 0
  三个 ES module 语法检查：退出码 0
  git diff --check：退出码 0，仅提示既有 CRLF 转换
  ```
- H2 API 冒烟：创建三项工作区，列表返回 `count=3, ready=1, exploring=2`，标题来自真实数据库。
- 浏览器验收：创意库显示 `3/2/1` 统计，点击“探索中”只显示两个探索工作区，输入“雨水”只显示“城市雨水花园”。
- 浏览器验收：点击创意卡后工作台标题变为“城市雨水花园”，刷新后的页面和 console error/warn 数为 `0`。

## 6. 已知问题与遗留
- 无。

## 7. 下一阶段前置条件
社区、个人中心和设置需要新增四张单用户/社区表及对应接口，页面示例全部改为真实返回数据。

## 8. 建议 commit message
`feat(stage-06): 接通创意库统计筛选与切换`
