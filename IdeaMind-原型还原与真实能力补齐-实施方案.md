# IdeaMind 原型还原与真实能力补齐实施方案

## 文档目的

本方案将 `showcase/ideamind-cozi-preview.html` 作为唯一视觉与交互基准，规划如何把七个原型页面落到现有 Spring Boot + MyBatis 应用中，并用实际工作区、对话、画像、版本、社区、个人资料和设置数据驱动界面。当前阶段交付方案，不在本文档步骤之外顺带实施前端或后端改动。

## 一、目标与实施边界

### 目标

- 浏览 `http://127.0.0.1:8090` 时显示与独立原型逐块对齐的 IdeaMind 界面，包括主要色彩、字体回退、组件尺寸、间距、圆角、阴影、过渡和断点。
- 让七个页面中的内容与操作接入 API 和持久化数据，并支持刷新恢复。
- 保持工作台以对话为主视图。使用右侧工具栏展开与收起图谱面板，展开后仍可浏览同一组对话。
- 在保持现有访谈策略和已有接口行为的基础上补足应用能力，避免把原型演示数据误当成实际业务结果。

### 约束

- 原型只读，既有 API 的 HTTP 方法和业务语义不变。
- 保留 Spring Boot 3.5、Spring MVC、MyBatis、现有数据表和 Spring 静态资源入口。
- 继续使用原生 JavaScript 与 ES modules。保留 `vendor/Sortable.min.js`。不添加框架、构建流程、外网依赖、登录或多租户。
- 不改模型访谈算法、数据库连接配置、密码或默认 profile。不在 HTML、脚本或文档示例内存放任何实际密钥。
- 不实现文件上传、PDF/图片解析。模型偏好选项只保存前端偏好，不声称会改变模型行为。
- 统计、时间、标题、正文、节点与社区互动均由接口返回或从真实返回值计算，不将原型中的演示卡片、节点、日期和统计数字写成应用数据。

## 二、不超过 20 行的实施总览

1. 以七个页面作为导航骨架，保持原型 DOM、CSS 命名和响应式布局。
2. 工作台读取 `/api/config` 与当前工作区，按实际消息和提案恢复对话。
3. 新建工作区后可选提交第一句话，用户选项和自由输入均调用现有 turns 接口。
4. 将提案确认、节点编辑、链路拖拽和图谱来源连接到现有接口。
5. 增加工作区列表、工作区改名、版本列表与手动快照接口。
6. 增加来源列表、点子社区、收藏和 Fork 接口。
7. 增加单用户 profile 与 settings 查询更新接口。
8. 新增社区、收藏、资料、偏好相关表，并使用 H2/MySQL 兼容字段。
9. 按 controller/service/mapper/entity/dto 分层承载新增的领域能力。
10. 前端通过独立 API 模块统一处理请求、JSON 解析和错误提示。
11. 以渲染模块消费 DTO，用户输入和模型返回文本使用 `textContent` 安全呈现。
12. 工作区 ID 继续保存在 `localStorage`，切换和刷新均从后端拉取。
13. 方案文档从真实 plan API 组装并下载 Markdown。
14. 版本与创意统计只使用列表和版本 API 的实际内容。
15. 社区发布、收藏与 Fork 写入数据库并刷新列表和计数。
16. 个人资料与工作区偏好经过新增 API 保存并在刷新后恢复。
17. 对话失败时显示 toast，并保留待发送内容供重试。
18. 通过 Maven 测试、真实 API 冒烟、浏览器交互与四档布局回归验收。

## 三、七个页面与真实功能

### 3.1 探索工作台

**布局基准**：复用原型的左侧导航、聊天头部、聊天滚动区域、消息列、输入框、右侧窄工具条和可折叠图谱面板。聊天与图谱是同一个工作区的两个联动视图。

**加载与状态**：首次读取 `GET /api/config`。通过工作区列表选择最近更新项目；新建或切换时请求对应 `WorkspaceView`。用户输入存入原有 workspace ID 对应的数据。设置中的默认视图可决定首次打开图谱区域默认切到图谱或链路。

**对话**：将 `MessageDto` 的角色、正文、时间和 `choices` 安全渲染。按 `choice.multi` 区分多选暂存与单选即发送。所有消息都通过原有 `POST /api/workspaces/{id}/turns` 写入。等待网络时禁用发送操作；请求失败保留输入内容并显示 toast。

**依据与确认**：AI 依据链接展示相关节点 detail 或提案 detail，没有依据时不渲染无效入口。待确认提案复用原型 question-card 和 choice 样式。确认走原有 `POST /api/workspaces/{id}/confirm-image`，确认结果重新拉取并渲染工作区。

**图谱**：按真实 nodes、edges、sources 绘制。包含 confirmed、guess、pending、conflict 四种状态和对应色彩。最多五个节点时使用原型固定坐标；更多节点时按链路阶段环形布置并提供滚动与居中。节点可点选，在来源详情中区分用户原话与 AI 推断并关联消息。缩放按原型的 65% 至 130%，每次 10%。导出使用 GET 工作区原始 JSON 响应。

**链路**：按照固定 band 顺序分组。拖拽沿用现有 SortableJS 文件并通过原 `PUT /chain/{nodeId}` 保存。点击卡片开启编辑表单，并用 `PATCH /nodes/{nodeId}` 保存标题、状态、阶段与备注。保存失败时按 API 返回重新同步状态。

### 3.2 创意库

由工作区列表数据实时计算总数、探索中数和已整理数。all、exploring、ready 状态与标题和摘要即时筛选。卡片状态、待确认数和更新时间来自服务端，不保留演示状态标签。选择卡片时请求完整工作区并刷新工作台标题。

### 3.3 方案与交付

从现有 `GET /api/workspaces/{id}/plan` 获取 title、version、overview、sections、remaining 和 markdown。章节按返回 band 分组。当前理解卡仅展示 confirmed 节点，待确认卡仅展示实际 remaining 条目。图片确认未完成时显示原型风格的状态提示。导出按标题生成 Markdown 文件，更新预览重新请求 plan 接口。

### 3.4 版本历史

读取新增工作区版本接口，按 `versionNo` 和创建时间排序。使用 `nodeCount`、`confirmedCount`、`summary` 等接口字段形成时间线描述。保存当前节点操作新增手动快照接口，并在成功后刷新列表。

### 3.5 点子社区

提供社区列表、关键词与主题过滤、最近更新/最多收藏排序。社区数据读自新增社区接口。发布操作只公开创意标题、已确认内容生成的摘要和用户填写的主题标签。收藏请求持久化。Fork 创建独立工作区，并将来源创意作为一条真实来源消息，而不共享原工作区中可变的节点或链路。

### 3.6 个人中心

通过新增 profile API 读取单用户昵称与简介。使用真实 workspace、收藏和 Fork 数据统计。最近整理复用工作区列表并显示前两项。资料编辑经 PATCH 接口写入，刷新后由 GET 接口恢复。

### 3.7 设置

通过 GET/PATCH settings API 持久化对话语气、探索风格、默认图谱视图、来源标记、可见范围和分享前检查。默认图谱视图、来源标记在前端生效。不得把对话风格选项传入现有模型或暗示其改变访谈算法。模型连接状态以 config 中 online 为准；离线模式须明确展示为规则/演示状态。

## 四、接口设计

### 4.1 原有接口

| 方法 | 路径 | 用途与响应 |
| --- | --- | --- |
| GET | `/api/config` | 获取 `{online, backend}` |
| POST | `/api/workspaces` | 无 body 时保留原语义；支持可选 `{title?, firstThought?}` 并返回 `WorkspaceView` |
| GET | `/api/workspaces/{id}` | 获取消息、节点、边、链路、来源和提案 |
| POST | `/api/workspaces/{id}/turns` | 处理自由文本或选择并返回 `WorkspaceView` |
| PATCH | `/api/workspaces/{id}/nodes/{nodeId}` | 编辑现有节点并返回 `WorkspaceView` |
| PUT | `/api/workspaces/{id}/chain/{nodeId}` | 更新现有链路位置、阶段或锁定状态 |
| POST | `/api/workspaces/{id}/confirm-image` | 确认画像并返回 `WorkspaceView` |
| GET | `/api/workspaces/{id}/plan` | 获取 `{title, version, overview, sections, remaining, markdown}` |

### 4.2 新增接口

| 方法 | 路径 | 请求示意 | 响应示意 |
| --- | --- | --- | --- |
| GET | `/api/workspaces` | 无 | `[{id,title,status,summary,updatedAt,pendingCount,nodeCount,automationReady}]` |
| PATCH | `/api/workspaces/{id}` | `{title}` | 更新后的工作区列表项或 `WorkspaceView`，定稿时与既有 DTO 统一 |
| GET | `/api/workspaces/{id}/versions` | 无 | `[{versionNo,status,createdAt,confirmedAt,nodeCount,confirmedCount,summary}]` |
| POST | `/api/workspaces/{id}/versions` | 无 | 已写入的手动快照信息及版本号 |
| GET | `/api/workspaces/{id}/sources` | 无 | 当前工作区的只读来源列表 |
| GET | `/api/community/ideas?topic=&query=&sort=` | 筛选参数 | `[{id,title,summary,author,topic,tags,status,favoriteCount,forkCount,updatedAt}]` |
| POST | `/api/community/ideas` | `{workspaceId,title,summary,topic,tags}` | 新发布的点子 |
| POST | `/api/community/ideas/{id}/favorite` | 无 | 收藏状态与更新后的收藏数 |
| POST | `/api/community/ideas/{id}/fork` | 无 | 新建工作区的 `WorkspaceView` 或新工作区 ID |
| GET | `/api/profile` | 无 | `{name,bio,updatedAt}` |
| PATCH | `/api/profile` | `{name,bio}` | 更新后的 profile |
| GET | `/api/settings` | 无 | `{tone,style,defaultView,showSource,visibility,precheck}` |
| PATCH | `/api/settings` | 已修改的偏好字段 | 合并保存后的 settings |

对于新增 endpoint 的请求校验、HTTP 状态、Not Found、并发和事务边界，在落地时参照现有 controller 与 `GlobalExceptionHandler`，不得更改旧接口现有业务语义。资料和设置属于单用户数据，无需增加 workspace 租户列。

## 五、数据表和数据映射

继续复用 `ideamind_workspace`、`message`、`node`、`edge`、`chain_item`、`proposal`、`source` 和 `image_version`。新增下列表并全部使用 `CREATE TABLE IF NOT EXISTS`。

| 表 | 主要字段 | 用途 |
| --- | --- | --- |
| `ideamind_community_idea` | `id, workspace_id, title, summary, author, topic, tags, status, favorite_count, fork_count, created_at, updated_at` | 公开社区作品及展示信息 |
| `ideamind_favorite` | `id, idea_id, created_at` | 单用户的真实收藏关系 |
| `ideamind_profile` | `id, name, bio, updated_at` | 单用户资料，固定一条记录 |
| `ideamind_settings` | `id, tone, style, default_view, show_source, visibility, precheck, updated_at` | 单用户前端偏好，固定一条记录 |

使用 MySQL 和 H2 均支持的字段类型、主键与时间字段约定，避免引入单库专属语法。发布、收藏计数变更、Fork 和快照在事务内执行。Fork 生成新 ID、独立工作区和来源消息。若数据库启动时执行 schema，应验证既有安装升级时新表可安全创建。

状态映射固定为：confirmed → 已确认；guess → AI 猜测；pending → 待确认；conflict → 有冲突。来源 `source_kind=user` 表示用户原话，其余作为 AI 推断呈现；优先使用来源 message ID 找到实际原文。

时间统一格式化：刚刚、N 分钟前、昨天、周 X、M 月 D 日。时间排序和业务权威值仍使用服务端时间戳。

## 六、文件组织方案

### 前端

| 文件 | 职责 |
| --- | --- |
| `src/main/resources/static/index.html` | 对齐原型 DOM 骨架与七个页面入口、ARIA 属性 |
| `src/main/resources/static/style.css` | 搬入原型 CSS，保持原变量、类名、断点及动画 |
| `src/main/resources/static/app.mjs` | 页面导航、状态协调、事件绑定、响应式面板和交互 |
| `src/main/resources/static/api.mjs` | API URL、请求、错误解析以及所有接口方法 |
| `src/main/resources/static/render.mjs` | 使用安全 DOM API 绘制对话、节点、链路、卡片和版本 |
| `src/main/resources/static/engine.mjs` | 仅保留与运行时兼容且实际被用到的现有前端逻辑，避免继续与新渲染层产生双重数据源 |
| `src/main/resources/static/portrait.mjs` | 若服务于已有真实画像或方案功能则保留并接通接口；若与新页面职责重复，在实施时删除并说明原因 |
| `src/main/resources/static/vendor/Sortable.min.js` | 维持现文件，供逻辑链路排序使用 |

JS 模块通过单向状态流组织：bootstrap 加载配置和工作区，api 模块请求 JSON，app 模块应用新的工作区快照，render 模块安全渲染界面。不要在 JS 中通过拼接 HTML 的方式写入用户消息、模型输出、节点详情、社区内容或用户资料。状态类属性应校验合法枚举后再写入 DOM。

### 后端

遵循当前 `com.ideamind` package 分层，新建社区、个人资料、设置、版本与工作区列表相关 controller、service、mapper、entity 和 DTO。优先在现有 workspace service 可安全复用的只读逻辑中取列表与统计，不为完成界面重构改写对话、合并提案或画像判断算法。

## 七、实现阶段与依赖

### 阶段 A：建立基准与契约

读取原型和既有接口 DTO、schema 与配置。核对七页 DOM/类名、现有工作区和版本实现、H2/MySQL mapper 约定。输出接口 DTO 与文件映射，建立原型对照截图基线。

### 阶段 B：共享模型与核心工作台

先增加工作区列表和版本/来源读取。实现全局 shell、最近创意切换、工作台实际对话、候选反馈、提案确认、图谱与链路。完成真实数据映射及错误提示。

### 阶段 C：交付与版本

接通真实方案、Markdown 下载、手动快照与版本列表，确保方案确认状态及待确认内容不会伪装成已定稿。

### 阶段 D：社区、个人中心与设置

增加社区和收藏存储，完成发布、列表、筛选排序、收藏、Fork。补足 profile 和 settings API 与页面持久化。

### 阶段 E：回归验收

运行 Maven 验证和 API/浏览器检查。若 MySQL 无法使用，分别明确报告 H2 与 MySQL 验证范围，不将未经实际运行的结果表述为通过。

## 八、验收清单与自测方法

| 编号 | 自测操作 | 通过条件 |
| --- | --- | --- |
| 1 | 启动 `mvn spring-boot:run`，浏览器访问 8090，与原型并排对照 | 首页和七页视觉结构一致，1440px 下无显著布局偏差 |
| 2 | 新建带首句话的创意，追问、选择、确认并生成方案 | 全链路返回真实 workspace 数据；状态更新可追踪，方案受确认状态约束 |
| 3 | 刷新已有工作区 | 标题、消息、图谱、链路、版本和统计由接口恢复 |
| 4 | 创建至少两个工作区，切换、筛选，发布社区点子，收藏、Fork，修改资料和设置 | 内容和计数在请求后刷新正确；Fork 创建隔离的新工作区；设置可在页面重载后恢复 |
| 5 | 分别模拟 375、768、1024、1440px 宽 | document/client width 无横向溢出；移动端抽屉、图谱浮层与侧栏工具按钮可操作 |
| 6 | 浏览器 console 检查并测试断网/服务错误 | 无未处理前端异常；请求失败有 toast，输入可重试，其他页面不白屏 |
| 7 | 运行 PowerShell 或 curl 冒烟流程 | 在最终报告列出可复跑命令与实际响应片段，不用编造返回值 |

建议 API 冒烟先测 config、创建空工作区、取回工作区、列表、plan、versions、sources、profile 和 settings，再测社区发布/收藏/Fork。响应片段应删除数据库连接细节和其他敏感配置。生成工作区和社区测试记录时使用专用的临时标题，并清理测试社区数据的方案须在实现时确定为隔离数据库或可重复的测试流程，避免误删用户已有内容。

建议 UI 回归顺序：1365×900 主工作台；图谱展开后的双栏工作台；小于 1000px 的图谱浮层；375px 的抽屉与输入框；七页面切换；错误提示和键盘操作。若使用自动化截图，尺寸需与验收要求一致，且截图应覆盖默认视图和展开图谱两种状态。

## 九、关键风险与处理

- **DTO 兼容**：现有响应字段必须保留，新增列表与页面能力使用单独 DTO 或新的接口。
- **遗留 schema**：`CREATE TABLE IF NOT EXISTS` 可建新表，不能自行假定旧库列变更已迁移。实施时确认是否需要非破坏性兼容迁移。
- **单用户收藏语义**：favorite endpoint 的状态切换需幂等或明确 toggle 行为，避免反复请求使计数失真。实现前固定接口语义和重复点击响应。
- **时间和排序**：时间排序、收藏/Fork 计数由服务端负责；前端仅负责状态呈现和相对时间格式化。
- **过多图谱节点**：环形布局要处理至少零至五、六个及更大节点集，同时避免标签互相重叠，并允许画布滚动。
- **错误恢复**：写操作完成后以响应中的 WorkspaceView 更新视图，异常时保留文本输入且不伪造成功状态。
- **MySQL/H2 双兼容**：表 DDL、布尔列、时间列与序号生成需以项目当前配置实际测试。
- **展示与事实分离**：预览样例可以存在于只读原型，但真实应用首页、项目数与社区卡片必须由数据库/API 提供。

## 十、最终交付内容

实施结束后按原任务要求报告：按前端、后端和配置分组的改动/新增文件清单；若确有旧文件删除，逐项说明缘由；新增接口的方法、路径、入参与返回结构；验收项 1–7 的逐条实际结果；失败或未验证项的具体原因；至少一组可复制的 API 冒烟命令和实际返回片段。不得将尚未执行的验收写为已通过。

---

## 文档阶段说明

本文件描述实施路径，不表示上述接口、表和页面已经实现。本阶段只完成任务拆解与方案归档。
