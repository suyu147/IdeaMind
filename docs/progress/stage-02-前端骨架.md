# S02 · 前端骨架完成文档

## 1. 阶段目标

前端骨架：迁移原型 HTML/CSS，建立七页导航、侧边栏、弹窗、toast、响应式布局。

## 2. 实际改动

- 修改：`src/main/resources/static/index.html` —— 用原型 DOM 建立七页应用框架；移除示例创意内容和假统计，以空状态结构等待后续 API 数据。
- 修改：`src/main/resources/static/style.css` —— 从只读原型完整迁入样式与全部断点设置。
- 修改：`src/main/resources/static/app.mjs` —— 图标、导航、图谱显隐、tab、搜索入口、新建弹窗、快捷键、toast 与对话输入框基础交互。
- 未修改：`showcase/ideamind-cozi-preview.html`、配置、现有访谈算法、`engine.mjs`、`portrait.mjs`、Sortable 供应文件。
- 删除：无。

## 3. 接口与数据结构

本阶段无接口变更，数据库变更：无。

保留页面容器 `screen-workspace/library/deliverable/versions/community/profile/settings`，为后续阶段更新预留真实内容区域。尚未接入服务的表单不会假装写入成功。

## 4. 关键实现决策

- 决策：原型 CSS 按原文本复制，DOM 保留原型结构与 CSS 类名；原因：视觉唯一基准为 `showcase/ideamind-cozi-preview.html`；影响：颜色、布局、动画曲线和 1100/1000/800/520 断点均不另行改造。
- 决策：静态页面不保留原型中的样例节点、对话、社区点子、版本、个人信息或数量；原因：展示内容在后续必须来自真实接口；影响：空白页通过原型样式提示数据将从 API 加载。
- 决策：图谱暂无 `.graphStage` 元素，仅保留画布容器；原因：避免空数据时固定画布造成不必要横向滚动；影响：S4 在收到真实节点时创建实际画布节点和连线。
- 决策：SVG 图标形状使用固定资源标记填充；工作区文本仍留给 API 阶段通过 `textContent` 更新；原因：维持原生无构建项目且避免把业务文本解析为 HTML；影响：暂无动态模型数据被写入 DOM。
- 决策：S2 表单只预告后续阶段的真实写入能力；原因：S3/S5/S7 才接入对话、交付、设置和社区；影响：不会生成虚假工作区、收藏、快照或确认结果。

## 5. 自测记录

- 命令：`mvn -q -DskipTests compile; node --check src/main/resources/static/app.mjs; git diff --check`
  ```text
  Maven quiet compile：退出码 0
  Node.js module syntax check：退出码 0
  git diff --check：退出码 0，只有工作区现存 LF/CRLF 转换提示
  ```
- HTTP 命令：`$page=Invoke-WebRequest -Uri 'http://127.0.0.1:8091/'; $css=Invoke-WebRequest -Uri 'http://127.0.0.1:8091/style.css'; $module=Invoke-WebRequest -Uri 'http://127.0.0.1:8091/app.mjs'; [pscustomobject]@{page=[int]$page.StatusCode;css=[int]$css.StatusCode;module=[int]$module.StatusCode;sevenPageIds=([regex]::Matches($page.Content,'id="screen-(workspace|library|deliverable|versions|community|profile|settings)"')).Count;sampleProjectNodes=([regex]::Matches($page.Content,'data-project=|class="graph-node |class="chain-card|class="version-entry|class="idea-card"><div class="idea-card-top')).Count}|ConvertTo-Json -Compress`
  ```text
  {"page":200,"css":200,"module":200,"sevenPageIds":7,"sampleProjectNodes":0}
  ```
- 浏览器验收：Edge 页面 7 个容器均能切换，导航搜索能聚焦输入；心智图谱工具可展开与收起；快捷键 Ctrl/⌘+N 打开弹窗；Esc 关闭弹窗与移动端侧栏。console 异常数：0。
- 响应式验收：375/768/1024/1440px 下 document width 等于 viewport width；375/768 使用图谱侧浮层且工具栏可继续触达；空图谱 canvas 无横向滚动。
- 输入框验收：30 行输入高度上限 140px；Enter 触发当前阶段说明，Shift+Enter 保留换行能力。
- 视觉基线验收：原型 `<style>` 与 `style.css` 去除首尾空白后相等；桌面默认和图谱展开截图人工逐块对照；原型文件 diff 为空。

## 6. 已知问题与遗留

- S2 遗留项：0。接口数据与提交操作按后续阶段接通。
- 当前空白页只作加载状态，非实际创意卡片；工作区状态与首屏数据应由 S3/S6 接入。

## 7. 下一阶段前置条件

进入 S3 前重新阅读进度索引和对话/候选/确认章节。新增 API 调用并接入 messages、choices、pendingProposal 和确认结果；保持错误 toast 和输入重试。

## 8. 建议 commit message

`feat(stage-02): 迁移 Cozi 风格七页前端骨架`
