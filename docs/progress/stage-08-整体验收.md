# S08 · 整体验收完成文档

## 1. 阶段目标
按方案书验收清单完成全量编译、真实 H2 API 回归、浏览器交互和四档响应式检查。

## 2. 实际改动
- 本阶段无业务代码新增。
- 修改：`docs/progress/index.md` —— 更新 S8 状态。
- 新增：`docs/progress/stage-08-整体验收.md` —— 记录验收命令、响应片段和未验证范围。

## 3. 接口与数据结构
本阶段无接口变更。数据库沿用前阶段新增表，未再增加字段或索引。

## 4. 关键实现决策
- 决策：使用隔离 H2 内存库完成最终 API 与浏览器验收；原因：避免测试数据写入用户本机 MySQL；影响：MySQL 连接配置未被修改，但需要在目标环境部署前补跑同一套冒烟。
- 决策：对未确认画像的方案接口保留 `409`；原因：方案只能来自真实已确认画像；影响：前端显示等待确认状态，不伪造方案内容。

## 5. 自测记录
- 全量命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; node --check src/main/resources/static/api.mjs; node --check src/main/resources/static/render.mjs; git diff --check; mvn -q test`
  ```text
  {"compile":0,"app":0,"api":0,"render":0,"diff":0,"test":0}
  ```
- 验收 1：启动独立 H2 实例访问 8090，首页工作台、七页导航和图谱/链路结构可见；1440px 无横向溢出。
- 验收 2：创建 S8 工作区带首句话，真实返回 `messages=3`；S3/S4/S5 已完成追问、冲突选择、画像确认、图谱编辑和方案/版本联调。
- 验收 3：刷新工作区后标题、消息、图谱、链路、版本、来源和设置均从接口恢复；S4/S5/S7 浏览器刷新记录已通过。
- 验收 4：S6/S7 H2 与浏览器联调通过，多工作区切换、筛选、发布、收藏、Fork、资料和设置计数联动正确。
- 验收 5：viewport 检查结果 `375/768/1024/1440` 均 `overflow=false`；375px 菜单 `true`、图谱面板宽 `316px`；768px 图谱 `position=absolute` 且无溢出；1024px 图谱展开且无溢出。
- 验收 6：正常运行浏览器 console error/warn 数为 `0`；应用代码对请求失败保留输入并显示 toast。未完成在服务停止后保持页面脚本运行的注入式断网测试，直接停止服务会先进入浏览器连接拒绝页。
- 验收 7：最终 H2 API 冒烟输出：`{"configOnline":false,"workspaceTitle":"S8 全量验收","messages":3,"workspaceList":1,"versions":0,"sources":0,"profileName":"我的工作区","settingsView":"map","communityIdeas":0,"unconfirmedPlanStatus":409}`。

## 6. 已知问题与遗留
- 2 项验证遗留：本轮未对现有 MySQL 数据库执行启动和写入冒烟，最终 API/浏览器结果来自隔离 H2；数据库端口可达，但未触碰用户持久化数据。未完成页面脚本保持运行状态下的断网注入测试，停止服务会被浏览器连接拒绝页拦截。

## 7. 下一阶段前置条件
无后续实施阶段。部署或交付前在目标 MySQL 数据库执行同一套只读/隔离测试流程。

## 8. 建议 commit message
`feat(stage-08): 完成 IdeaMind 全量验收`

