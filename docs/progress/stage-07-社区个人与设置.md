# S07 · 社区、个人中心与设置完成文档

## 1. 阶段目标
社区、个人中心和设置使用真实表与接口联调，计数、收藏/Fork、资料和偏好刷新后保持。

## 2. 实际改动
- 修改：`src/main/resources/schema.sql` —— 新增社区点子、收藏、profile、settings 四张 H2/MySQL 兼容表。
- 新增：`src/main/java/com/ideamind/entity/*CommunityIdeaEntity/FavoriteEntity/ProfileEntity/SettingsEntity.java` —— 新增领域实体。
- 新增：`src/main/java/com/ideamind/dto/*CommunityIdea*/FavoriteResultDto/Profile*/Settings*.java` —— 新增接口 DTO。
- 新增：`src/main/java/com/ideamind/mapper/*CommunityIdeaMapper/FavoriteMapper/ProfileMapper/SettingsMapper.java` —— 新增持久化映射。
- 新增：`src/main/java/com/ideamind/service/*CommunityService/ProfileService/SettingsService.java` —— 发布、收藏、Fork、资料和设置事务逻辑。
- 新增：`src/main/java/com/ideamind/controller/*CommunityController/ProfileController/SettingsController.java` —— 三组接口。
- 修改：`src/main/resources/static/api.mjs` —— 增加 S7 API 调用。
- 修改：`src/main/resources/static/render.mjs` —— 增加社区卡片、个人中心和设置渲染。
- 修改：`src/main/resources/static/app.mjs` —— 增加三页加载、发布、收藏、Fork、编辑和设置保存。
- 修改：`src/main/resources/static/index.html` —— 增加两个真实表单和可编辑设置控件。

## 3. 接口与数据结构
| 方法 | 路径 | 入参 | 出参要点 | 状态 |
| --- | --- | --- | --- | --- |
| GET | `/api/community/ideas` | `topic,query,sort` | 社区点子列表、标签、计数、收藏状态 | 已验收 |
| POST | `/api/community/ideas` | `workspaceId,title,summary,topic,tags` | 发布后的点子 | 已验收 |
| POST | `/api/community/ideas/{id}/favorite` | 空 JSON | `favorited,favoriteCount` | 已验收 |
| POST | `/api/community/ideas/{id}/fork` | 空 JSON | 独立新 `WorkspaceView` | 已验收 |
| GET/PATCH | `/api/profile` | `{name,bio}` | profile 和真实统计计数 | 已验收 |
| GET/PATCH | `/api/settings` | 可选偏好字段 | 合并后的 settings | 已验收 |
数据库变更：新增 `ideamind_community_idea`、`ideamind_favorite`、`ideamind_profile`、`ideamind_settings`。

## 4. 关键实现决策
- 决策：收藏表对 `idea_id` 建唯一约束并采用 toggle；原因：单用户应用只需维护一条收藏关系；影响：重复点击不会造成计数漂移。
- 决策：Fork 通过现有工作区创建流程生成独立 ID，再写入 `community` 来源记录；原因：复用访谈初始化逻辑并保持来源可追溯；影响：Fork 工作区可独立继续探索。
- 决策：资料与设置首次 GET 时惰性创建默认记录；原因：兼容既有数据库升级，不需要手工初始化数据；影响：刷新后使用持久化值。
- 决策：profile 响应增加真实工作区、收藏和 Fork 统计字段；原因：个人中心需要展示计数且不新增重复统计接口；影响：保留基础 name/bio/updatedAt 字段并扩展可选业务结果。

## 5. 自测记录
- 编译与静态检查命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; node --check src/main/resources/static/api.mjs; node --check src/main/resources/static/render.mjs; git diff --check`
  ```text
  Maven quiet compile：退出码 0
  三个 ES module 语法检查：退出码 0
  git diff --check：退出码 0，仅提示既有 CRLF 转换
  ```
- H2 API 冒烟：发布点子后列表 `ideaCount=1`、标签为“邻里|互助”，收藏切换 `True:1 → False:0`，Fork 标题为“来自社区 · 邻里种子交换”，资料名和统计、设置 defaultView/visibility/precheck 刷新保持。
- 浏览器验收：社区卡片显示真实标题、摘要、标签、收藏/Fork 计数；收藏后按钮变为“已收藏”且计数为 `1`；发布表单可打开。
- 浏览器验收：个人中心显示“种子策划者”、真实统计 `2/1/1` 和两个最近工作区；资料编辑表单可打开。
- 浏览器验收：设置页显示真实“简洁清晰、偏结构化、逻辑链路、隐藏来源、分享链接可见、关闭”，修改默认视图为 `map` 后刷新仍保持；console error/warn 数为 `0`。

## 6. 已知问题与遗留
- 无。

## 7. 下一阶段前置条件
进入 S8，运行整体验收、四档响应式回归、全量编译测试和 API 冒烟，并逐条记录方案书验收结论。

## 8. 建议 commit message
`feat(stage-07): 接通社区个人中心与设置`
