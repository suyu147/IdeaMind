# IdeaMind Demo

IdeaMind 把对话中的模糊创意逐步整理成一份用户自己确认过的理解画像，再生成方案。心智图谱呈现概念、状态和来源，逻辑链路按五个阶段组织可交付的方案。

## 启动

需要 Java 17+、Maven 3.9+ 和 MySQL 8。先在 MySQL 中执行 CREATE DATABASE IF NOT EXISTS ideamind CHARACTER SET utf8mb4，再在 PowerShell 中配置连接。

```powershell
$env:SPRING_PROFILES_ACTIVE = 'mysql'
$env:IDEAMIND_DB_USERNAME = 'root'
$env:IDEAMIND_DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'MySQL 密码' -AsSecureString)).Password
$env:PORT = '8090'
mvn spring-boot:run
```

浏览器打开 http://127.0.0.1:8090。对话、画像和已确认版本保存在 MySQL。浏览器保存当前工作区 ID。

## 体验流程

1. 点击「新建创意」开始空白对话，先描述一个模糊概念。
2. AI 会围绕最影响方向的问题给出几个具体选择。选项可以多选、组合，也可以跳过后在输入框自由描述。
3. 模糊输入先作为对话原话保留，不会直接成为已确认项目。配置真实模型后，AI 会根据对话决定开放追问或提出几个不同的可能理解。选择只作为探索反馈，用户确认 AI 对当前理解的总结后，核心念头才进入画像。
4. 右侧图谱随对话增长。点击节点可查看状态和对话来源。重复内容会先提出合并建议，等待用户选择。
5. 切到「逻辑链路」，拖拽重排，或用上移与下移按钮调整同一阶段内的顺序。点击节点名称编辑文本、状态、阶段与备注。锁定后可手动编辑内容，解除锁定后可再次重排。
6. 最终确认整张画像后，「生成完整方案」才会启用。它会预览正文、总链路图和未决清单，Markdown 导出包含 Mermaid 图。图谱右上角可导出整个工作区的 JSON。

## 后端分层

后端使用 Spring Boot + Spring MVC + MyBatis，代码按 controller / service / mapper / entity / dto / model 分层。工作区、消息、节点、边、链路、提案、来源和画像版本均落到数据库。

默认 H2 配置用于本地演示。接入 MySQL 前创建 ideamind 数据库，设置 IDEAMIND_DB_USERNAME、IDEAMIND_DB_PASSWORD，并启用 mysql profile。

本机当前未检测到 MySQL 客户端或服务，因此 MySQL 实机连接尚未验收。H2 已验证工作区、访谈提案、确认入图、节点编辑、链路锁定、画像版本和刷新恢复。

## 接入真实模型（可选）

在启动服务的 PowerShell 中设置 OpenAI 兼容的 Chat Completions 地址。URL 需要填完整的接口路径，模型名按供应商填写。开放式念头探索依赖真实模型。

```powershell
$env:IDEAMIND_LLM_URL = 'https://api.deepseek.com/chat/completions'
$env:IDEAMIND_LLM_MODEL = 'deepseek-chat'
$env:IDEAMIND_LLM_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'DeepSeek API Key' -AsSecureString)).Password
mvn spring-boot:run
```

模型凭据保存在服务端进程环境中。配置后，服务会把当前消息、近期对话和工作区的节点及链路发给所配置的模型。失败时仅当前轮回退到离线规则。离线规则会保留用户原话并允许继续自由聊天，但不会生成固定候选或假装已经理解用户念头。复杂改写、参考资料检索和冲突识别由真实模型或手动编辑完成。

## 开源复用

- [SortableJS v1.15.6](https://github.com/SortableJS/Sortable/tree/1.15.6)（MIT）用于链路拖拽，原版分发文件与许可证置于 `src/main/resources/static/vendor/`。
- [Progressive Mindmap](https://github.com/web4zn/Progressive-Mindmap)（MIT）是对话增量编辑的设计参考。
- [Mermaid](https://github.com/mermaid-js/mermaid) 用于导出链路图源码，可在支持 Mermaid 的 Markdown 查看器中渲染。

