# S05 · 方案与版本完成文档

## 1. 阶段目标
方案页面和版本历史读取真实画像数据，支持 Markdown 导出、版本列表和手动快照。

## 2. 实际改动
- 新增：`src/main/java/com/ideamind/dto/VersionSummaryDto.java` —— 版本列表摘要 DTO。
- 修改：`src/main/java/com/ideamind/mapper/ImageVersionMapper.java` —— 增加按工作区读取版本。
- 修改：`src/main/java/com/ideamind/service/WorkspaceService.java` —— 增加版本列表、手动快照和版本摘要计算。
- 修改：`src/main/java/com/ideamind/controller/WorkspaceController.java` —— 增加版本列表和快照接口。
- 修改：`src/main/resources/static/api.mjs` —— 增加 plan、versions API 调用。
- 修改：`src/main/resources/static/render.mjs` —— 增加方案和版本时间线的安全 DOM 渲染。
- 修改：`src/main/resources/static/app.mjs` —— 页面载入、方案刷新、Markdown 导出和快照保存。
- 修改：`src/main/resources/static/index.html` —— 方案刷新和版本快照按钮接入真实动作。

## 3. 接口与数据结构
| 方法 | 路径 | 入参 | 出参要点 | 状态 |
| --- | --- | --- | --- | --- |
| GET | `/api/workspaces/{id}/plan` | 无 | `title,version,overview,sections,remaining,markdown` | 已验收 |
| GET | `/api/workspaces/{id}/versions` | 无 | `versionNo,status,createdAt,confirmedAt,nodeCount,confirmedCount,summary` | 已验收 |
| POST | `/api/workspaces/{id}/versions` | 空 JSON | 新增版本摘要和递增版本号 | 已验收 |
数据库变更：无，复用 `ideamind_image_version`。

## 4. 关键实现决策
- 决策：手动快照使用 `SNAPSHOT` 状态，不改变工作区的 `automationReady` 和已确认版本；原因：保存当前理解不应伪装成整张画像确认；影响：版本列表可区分已确认版本和手动快照。
- 决策：方案导出根据当前页面导出 Markdown，图谱页面继续导出完整工作区 JSON；原因：两种导出对应不同业务对象；影响：文件扩展名和 MIME 类型分别为 `.md` 与 `.json`。
- 决策：方案章节和版本内容使用 DOM `textContent` 渲染；原因：标题、节点详情和备注均来自数据库；影响：用户文本不会被解释为 HTML。

## 5. 自测记录
- 编译与静态检查命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; node --check src/main/resources/static/api.mjs; node --check src/main/resources/static/render.mjs; git diff --check`
  ```text
  Maven quiet compile：退出码 0
  三个 ES module 语法检查：退出码 0
  git diff --check：退出码 0，仅提示既有 CRLF 转换
  ```
- H2 API 冒烟：创建并确认工作区后，确认版本为 `1`，两次 `POST /versions` 返回 `2、3`，列表为 `3:SNAPSHOT:1/1、2:SNAPSHOT:1/1、1:CONFIRMED:1/1`，plan 返回 `version=1` 与 Markdown。
- 浏览器验收：方案页面显示真实标题、版本和章节；版本页显示四条真实时间线，点击保存后出现版本 `4` 和 toast“已保存版本 4”。
- 浏览器验收：方案导出得到 `S5 方案版本验收.md`，console error/warn 数为 `0`。

## 6. 已知问题与遗留
- 无。

## 7. 下一阶段前置条件
创意库继续复用工作区列表接口，补齐统计、筛选、搜索、相对时间和切换后的工作台恢复。

## 8. 建议 commit message
`feat(stage-05): 接通方案渲染与版本快照`
