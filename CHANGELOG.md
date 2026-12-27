# Changelog

## 0.6.4 — 2026-12-27

DSH 0.4.0-rc.1 兼容性维护。

- **运行要求**：`engines.dsh` 从 `^0.3.0-rc.5` 提升到 `^0.4.0-rc.1`。0.4.0-rc.1 安装包没有 `v0.4.0-rc.1` 指南条目；按 `v0.4.0-alpha.1`、`v0.4.0-alpha.2`、`v0.4.0-alpha.3` 以及插件仍未迁移完的 `v0.3.0-rc.4/agent-factory-start` 逐项核对。
- **导入种子会话**：0.4 的 `ctx.agents.create` 只接受空会话，传入 `seed` 会以 `AGENT_INVALID_OPTIONS` 拒绝。`createSeededSession` 改为先用 `ctx.sessionData.create(sessionId, { cwd }, { seed })` 生成可写种子数据，再交给 `ctx.agents.createFromData(data, { agentOptions })` 启动；数据所有权在调用时转交，失败后不再重复 `close`。保留 live 会话上的 `sessions.flush` 后 `dispose()` 的时序。
- **工作区环境**：0.4 移除了 `Workspace.path`，目录由默认环境提供。工作区目录改读 `registry.environments.mainDirectory(workspace.defaultEnvironmentId)`；同步时优先按插件保存的 `workspaceId` 复用工作区，用户改过工作区标题或文件夹后不会再创建第二个「对话」分组。
- **工作区成员与撤销**：0.4 的成员关系是显式会话 id，不再比对 `cwd`。撤销导入时合并 `workspace.sessionIds` 与原有的按目录查询，确保改过工作区文件夹后本地会话仍会被归档；导入账本新增可选 `cwd`，删除与损坏日志修复按导入时的物理目录定位会话文件，旧账本继续回退到插件目录。
- **其他接口核对**：`/status` 的 `capabilities.agents` 改为同时检查 `agents.createFromData` 和 `sessionData.create`；会话持久化、附件读取、工具拦截、LLM 注册、WebServer 的 `auth: 'required'`、设置页与快捷侧问的客户端槽位在 0.4 中仍兼容，客户端源码无需改动。
- **测试与实机验证**：离线套件新增并覆盖 `sessionData.create → agents.createFromData → flush → dispose`、启动失败后的数据所有权、缺失服务、默认环境主目录、按保存的 id 复用工作区、撤销时的显式成员与记录目录。`npm run check`、`npm test` 全过；在运行的 DSH 0.4.0-rc.1 中插件条目已激活，设置页、快捷侧问标签与会话头部按钮槽位均处于 active；插件生成的 16 条种子事件通过安装版 `checkSessionLog` / `validateSessionLog`（会话格式 v4）校验。

## 0.6.3 — 2026-12-25

DSH 0.3.0-rc.5 与网页端 2.10.2 兼容性维护。

- **运行要求**：`engines.dsh` 从 `^0.3.0-rc.2` 提升到 `^0.3.0-rc.5`。0.3.0-rc.5 安装包随附的升级指南仍只列到 rc.2，rc.3–rc.5 没有新增条目；实机加载与运行保持正常。
- **网页端形态更新**：用登录态浏览器核对了网页端 2.10.2（commit `9740c4b5`）的主包与真实请求，`x-client-version` 更新为 `2.10.2`，User-Agent 和 `sec-ch-ua` 更新为 Chrome 158 系列。bundle id、平台、时区 offset、device id 等既有请求头保持不变。
- **协议核对**：`chat/completion`、`chat_session/fetch_page`、`chat/history_messages`、`file/upload_file`、`chat/create_pow_challenge` 的请求/响应形状与 SSE 增量格式仍兼容。网页端当前启用的模型仍是 `default`（快速模式）；目录里的 `expert` / `vision` 在当前账号下处于 disabled。
- **验证**：离线套件全过；另用现有凭证实测 `currentUser`、`chatStatus`、会话列表、历史消息、PoW 求解，以及一次新建会话 → 非思考 completion → 删除临时会话的完整链路，均通过且未留下测试对话。

## 0.6.2 — 2026-12-14

DSH 0.3.0-rc.2 兼容性小更新。

- **运行要求**：`engines.dsh` 从 `>=0.2.0-rc.1 <0.3.0-0` 改为 `^0.3.0-rc.2`；可选 peer 更新为 Cordis `^4.2.0`、React `^19.3.1`（Web 客户端运行 React 19）。
- **导入建会话**：DSH 0.2.3-alpha.4 收起了 `agentLoop.createAgent` 等工厂入口，统一走 `ctx.agents`。`createSeededSession` 改用 `ctx.get('agents').create({ sessionId, meta: { cwd }, seed, agentOptions })`，仍先 `sessions.flush(live)` 再 `handle.dispose()`。
- **设置页路由**：DSH 0.2.2-rc.2 移除了 `connection.requestRejection`，把请求来源与凭据校验收进 WebServer。路由改为显式 `auth: 'required'`，匿名请求在进入 handler 前就被 WebServer 拒绝，不再手写 trust fence。
- **其他兼容核对**：按 0.3.0-rc.2 的升级指南核对了 session/persistence、LLM adapter、tool guard、workspace 与客户端 slot 接口，无需数据迁移；现有 `state.json`、导入会话和工作区保持兼容。
- **测试**：新增 `test/dsh-compat.test.mjs`，覆盖 `ctx.agents.create` 建种子会话、`flush` 先于 `dispose`、路由 `auth: 'required'` 以及不再依赖旧 `connection.requestRejection`。

## 0.6.1 — 2026-11-18

0.6.0 的正确性、兼容性与风控加固。

- **导入只取完整轮次**：网页端仍在生成时，历史末尾的 USER、WIP/INCOMPLETE/TIMEOUT/CONTENT_FILTER 的 ASSISTANT 不再被种子化；`trimIncompleteTail` 会退到最后一个 FINISHED 的完整回答，锚点也取该回答。旧的“锚点是提问”的绑定把迟到的回答作为续接 turn 追加，不再丢答案。
- **追加也只看完整回答**：`planAppend` 对普通轮次和 legacy answer-only 都要求 `status` 为 FINISHED（缺省兼容测试/旧 payload）；WIP 回答等到下一次同步再写，锚点不前进。如果失败/超时回答夹在中间，计划会返回 `blocked`/`blockedAt`，追加不会推进 `updatedAt`，同步报告记 `appendSkipped` 和 `lastSyncError`，不再静默冻结。
- **对话文件上传恢复**：当前 DSH 0.2.x 会在 adapter 之前把 `FileBlock` 投影成含本地只读路径的句柄文本。插件改为从活会话的原始 `deriveMessages()` 恢复当前消息的附件引用，上传后把 prompt 替换成用户原文或 `请查看附件：…`；恢复失败时 fail closed，绝不把本地路径发给网页端。只上传最新消息的附件，历史附件不再每轮重复上传。
- **纯图片消息**：`newestHumanMessage` 接受只带图片/文件、没有文字的最新人类消息；会生成附件名兜底 prompt，不再忽略或复用上一问。
- **导入会话保护**：网页端出现未追加的新轮次时不再静默推进 parent。完整可追加的轮次提示“离开并重开”，未完成/终态/锚点丢失/读取失败分别给出可操作错误，避免把后续回答甩在锚点之前。
- **风控与浏览器形态**：发送当前网页客户端版本、bundle id、浏览器 UA、真实时区、UUID device id；拉取并携带 `x-hif-leim` / `x-hif-dliq` 短时效 token；普通请求加轻微随机间隔并遵守 `x-fetch-after-sec` / `Retry-After`；captcha/WAF challenge 识别为 `CHALLENGE_REQUIRED`，不自动绕过。设置页“检测当前凭证”会顺带显示账号禁言状态。
- **自更新安全**：release 查询加超时和大小上限；仓库/资产名/下载 host 白名单；下载 cap 100 MB；强制 `sha256` digest 和大小校验；curl 加 `--proto =https`、重定向上限、UA；`.part` 失败清理保留。
- **发布链路**：新增 `npm run release:pack`（tgz + `.sha256`）和 tag 驱动的 GitHub Release workflow（版本/tag 一致、检查/测试、打包、上传资产）。
- **状态恢复**：`state.json` 损坏时备份为 `state.json.corrupt-<时间戳>`；schemaVersion 1；非对象 map 归一化；旧 `dsh-web-*` device id 迁移为 UUID v4。
- **其他**：撤销等待 append 队列；quick-ask 先记录线程再发 primer，失败不会留下未跟踪的网页对话；刷新背景失败保留旧线程；面板支持停止生成、失败/中止后恢复草稿与附件、关闭面板 abort；`inject` 不再强制侧栏服务；设置页显示追加统计；`attachSessions` 跳过已在工作区的会话；每轮只写一次 binding；401/403 标记凭证失效；REMOTE_FAILED/EMPTY_RESPONSE 不再当成功。
- 测试新增 `api-security`、`store-state` 等；离线套件 18 个。

## 0.6.0 — 2026-10-31

导入不再是一次性快照：网页端后来新增的轮次会追加进原来的 DSH 会话。

- **增量追加**：每轮同步检查已导入对话在网页端有没有新轮次。有就读取完整历史，从上次同步的锚点（`binding.parentMessageId`）之后取**完整的一问一答**，追加到原会话日志。会话 id、标题、工作区位置都不变，不产生第二条同名会话。
- **只在会话关闭后追加**：live agent 在挂载时把 turn 边界缓存进自己的 phase，从日志下面插事件会让它下一轮复用已经存在的编号（实测出现 turn 6 插在 turn 11 之后，日志混序）。所以追加只在会话关闭后进行：监听 `agent/disposed`，等写句柄释放后立即补一次；没赶上的由 5 分钟全局同步补。**离开会话、重新打开就能看到网页端的新轮次，但打开期间不会就地插入。**
- **打开着的会话为什么做不到「实时」**：写句柄被 live 会话占着只是表层；更关键的是 agent 的 turn 计数不会跟着外部 append 走。0.6.0 早期试过 `Session.append` + 5 秒轮询，实测会写坏正在使用的会话，已撤回——这是 Host 当前生命周期的一个硬限制，不是轮询间隔的问题。
- **空问答不写半轮**：只追加 user 后面紧跟有内容 assistant 的完整轮次。网页端正在生成、生成失败、连续两个提问，都停在原处等下一轮。
- **断掉的 turn 先补**：上一条追加若死在 `turn/start` 之后，日志尾部会留一个未关闭的 turn。下一次追加先补 `step/end` + `turn/end {interrupted}`，再按 `max(turn)+1` 编号新 turn；与 DSH resume 的 `interruptedTurnClosers` 同一套语义。
- **锚点对不上就跳过**：网页端删过消息、历史被截断或旧账本没有锚点时，不猜、不重复追加，记为 `appendSkipped` 并在 `lastSyncError` 里留原因；该行标记为已处理，避免每轮重复拉取。追加只增不删：网页端删掉的消息不会从 DSH 历史里消失。
- **会话文件不见了**：账本指向的会话已被删除时（`open` 返回 missing），删掉账本行与绑定，让下一轮导入重建，而不是留下一条永远跳过的记录。
- **坏日志自愈**：读日志时校验 `turn/start` 严格递增。发现编号回退或重复（旧版本在 live 会话上追加过就会这样），追加直接放弃，归档并删除该会话、丢掉账本行，下一轮按网页历史重新导入；归档失败则保留文件，不硬删。
- **写后自检**：追加并 flush 之后，通过同一个写句柄再读一遍。事件形状不对会在当轮报成 `appendFailed`，而不是留下一个下次打开才发现的损坏日志。
- **配置 `appendImports`**（默认 `true`）：设为 `false` 退回导入时的快照模式。
- **同步报告**新增 `appended`（追加的轮次数）、`appendBusy`、`appendFailed`、`appendSkipped`。
- 新增 `src/sync.js` 的 `planAppend` / `appendConversationTurns`，以及 `test/append.test.mjs`：锚点、只追加完整轮次、turn/seq 续号、断 turn 修复、单写者、空日志、写失败释放句柄。
- 已知边界：追加不经过 agent 生命周期，标题/预览这类派生投影可能滞后到下次读取；日志落盘与锚点落盘之间有一个极小的崩溃窗口，极端情况下同一轮会被追加两次。

## 0.5.0 — 2026-10-27

插件内自更新：设置页「更新」一节，检查 → 下载 → 安装。

- **检查更新**：Host 查 GitHub 最新 Release，和当前版本按语义版本比较（`0.10.0 > 0.9.0`，tag 的 `v` 与 `-rc` 后缀不参与）；页面显示当前版本、最新版本，并给出 Release 链接。
- **下载并安装**：下载 tgz（先写 `.part`，校验 GitHub 的 `sha256` 摘要与字节数后才落地），交给宿主的 `pluginManager.installBundle` 安装并重组——安装是插件管理器的事，本插件只负责把文件准备好。完成后页面自动刷新（20 秒）；装失败时插件管理器恢复 profile 清单，旧版本继续运行。
- **代理**：配置 `updateProxy`（例如 `http://127.0.0.1:7890`）时，查询与下载都走 `curl -x`。Node 的 fetch 只在进程启动时读一次代理环境变量，运行期设置无效，所以不能只依赖 `HTTPS_PROXY`。
- **没有插件管理器的组合**：只下载并提示安装包路径，由用户在「设置 → 插件」里手动安装。
- **开发版可以装回发布版**：当前版本比最新 Release 新时（例如本地装的开发版），更新区块会提示并提供「装回发布版」按钮——下载与安装走同一条链路，方便在开发版上验证整个流程。
- 新增 `src/update.js`（版本比较、Release 查询、下载与摘要校验）与 `test/update.test.mjs`；`/status` 增加 `version` 字段，新增 `/update/status`、`/update/check`、`/update/install` 路由。
- `client-render` 测试断言更新区块：当前版本、检查按钮、已是最新提示。

## 0.4.1 — 2026-10-26

上传解析失败自动重试一次 + 报错带上下文。

- **解析失败自动重试**：网页端的解析在异步队列里跑，偶发 `FAILED` 不代表文件有问题。`uploadFile` 现在遇到 `PARSE_FAILED` 会重新解一次 PoW、重新上传、再等一次解析；第二次仍失败才报错。此前的实现一次失败直接抛错，用户看到的就是「image parse did not succeed (status FAILED, audit unknown)」。
- **报错信息可定位**：重试后的最终错误带上文件名、媒体类型、字节数，以及服务器返回的原始状态与审核结果（如 `status FAILED, audit unknown`），不再是只有一句泛化提示。
- **错误码修正**：解析失败从 `BIZ` 改为独立的 `PARSE_FAILED`（便于只对这一类做重试，同时不影响真正的业务拒绝）。
- 实测确认（用插件已有凭证、不建对话）：PNG（含 18.9 MiB 噪声图）、WebP、GIF 在当前网页端都能正常解析，`x-model-type: vision` 与 `file` 两种头也都可用——说明此前的失败是服务端偶发，不是格式或头部问题。
- 新增 `test/upload.test.mjs`：解析失败的错误类型、成功路径、一次重试、重试后仍失败时的上下文、以及业务拒绝不重试。

## 0.4.0 — 2026-10-26

文件上传：对话分组与侧栏面板都能把文件发给网页端模型。

- **对话分组（网页版 provider 会话）**：在 DSH 输入框里附的文件块不再只是 `[文件]` 文字占位——适配器通过附件服务读出原字节，按文件扩展名判定媒体类型，上传到网页端后把文件 id 放进 `ref_file_ids` 随 completion 一起发出。图片继续走 vision 路由，文档走 file 路由；图片块与文件块可以在同一轮并存。
- **`src/api.js`**：`uploadImage` 泛化为 `uploadFile`（多一个 `modelType: 'vision' | 'file'` 参数），图片调用保留为薄包装。上传失败仍标记「未提交」，整轮可安全重试。
- **侧栏面板**：composer 左下角新增回形针按钮（DSH 图标），可多选文件；选中的文件先经 `/quick-ask/upload` 以其原始字节上传到网页端，得到 id 后在发送时放进 `ref_file_ids`，同时把文件名记进对话记录作为气泡内的文件条展示。支持移除、上传中禁用发送、上传失败提示；失败时已暂存的附件会保留以便重试。
- **发送兜底**：只附文件不打字也能发送——prompt 自动变成「请查看附件：a.pdf、b.xlsx」，保证网页端始终收到一段非空文本。
- 新增 `readRawBody`（`src/http.js`）用于上传路由的原始字节读取，边读边限 20 MB；`mediaTypeForName` / `fileRefs` / `documentFileName`（`src/adapter.js`）负责文档的媒体类型推断与文件名修补（缺扩展名时按媒体类型补）。
- 测试：适配器新增「文档块上传」「文档上传失败可重试」两组；quick-ask 新增附件 id 传递、文件名记录、上传辅助的模型类型选择；client-render 断言回形针按钮、多选文件输入、文件条与发送禁用逻辑。

## 0.3.6 — 2026-10-26

侧问面板消息条目的收尾：去掉边框、修复流式首字变色、加复制与时间戳。

- **去掉 AI 回复的边框**：助手消息框只保留圆角底色，不再描边；用户气泡本来就无边框。
- **修复流式输出时首字变色**：此前流式行套用了 `[data-live="true"]` 的弱化色，回答落定后突然变回正文色，看起来像「开头颜色不一样」。该规则已删除，流式期间与落定后同一颜色。
- **每条消息加复制按钮**：气泡下方一行元信息，左侧复制图标（DSH 的 copy 轮廓），点击复制该条消息原文（用户提问复制原文，助手回复复制 Markdown 源文），1.6 秒内显示勾选图标表示已复制；剪贴板 API 不可用时退回临时 textarea + execCommand。
- **每条消息加时间戳**：`HH:mm`（`toLocaleTimeString` 按当前语言），与复制按钮同一行、弱化色。新消息在 Host 侧记录 `at`（提问时间 = 请求发出时，回答时间 = 流结束时）；旧线程没有该字段就不显示时间。
- 消息结构改为「行容器 → 气泡 → 元信息行」，用户/助手分别右/左对齐；`client-render` 测试断言每条消息都有复制按钮与合法时间文本、行容器存在。

## 0.3.5 — 2026-10-26

侧问面板的对话列留白回调。

- 73% 的列宽在常见面板宽度下偏窄，留白从 27% 降到 20%：两侧各 10%，对话列回到面板宽度的 80%。

## 0.3.4 — 2026-10-26

侧问面板的对话列收窄居中。

- 对话区域（说明卡、消息列表、输入框）统一收进面板宽度 73% 的居中列，两侧各留 13.5%（合计 27%）留白。
- 间距同步收紧：根列间距 10px→8px、消息间距 10px→8px、气泡内边距 8px 12px→7px 11px，视觉更紧凑。

## 0.3.3 — 2026-10-26

侧问面板的输入框：套用 DSH 原生 composer 布局，玻璃质感背景，权限选择换成网页端模型选择。

- **输入框结构对齐 DSH 原生**：上下两段式——多行输入区在上，底部一条工具栏（左：模型选择，右：圆形发送按钮），整体沿用原生 composer 的 28px 大圆角与内边距。
- **小米玻璃风格背景**：半透明底色 + `backdrop-filter: blur(20px) saturate(1.7)` + 顶部内高光 + 主题描边，明暗主题都用宿主 token（`--dsw-specific-input-major` 等）调出来，不会在深色下变成一片死白。
- **保留原有输入提示**：占位文案仍是「问点什么…（Enter 发送，Shift+Enter 换行）」。
- **权限选择替换为模型选择**：composer 左下角的模型胶囊（名称 + 旋转 chevron）打开一个向上弹出的菜单，列出网页端四条路由：普通对话 / 深度思考 / 智能搜索 / 搜索 + 深度思考（含一行说明）。当前项高亮，点击选择并关闭；选项与思考/搜索标志由 Host 的 `MODELS` 单一来源经 `/quick-ask/status` 下发，浏览器端只保留首帧兜底表。
- 发送按钮改为 DSH 的纸飞机轮廓图标 + 品牌主色圆形按钮，禁用态降透明度；Enter 发送、Shift+Enter 换行不变。
- `client-render` 测试补断言：composer/textarea/占位文案/模型胶囊/菜单行/选择后状态/发送按钮均存在。

## 0.3.2 — 2026-10-26

侧问面板：提示信息装进消息框，AI 回复做 Markdown 渲染。

- **顶部说明改成消息框**：说明文字从裸文本改为带边框、圆角、浅底色的卡片；卡片标题行就是折叠开关（Info 图标 + 标题 + 旋转 chevron），点整行收起/展开，收起后只留一条标题栏。折叠偏好继续存 `localStorage`。
- **AI 回复 Markdown 渲染**：助手回复从纯文本改为渲染后的富文本——支持标题、粗体/斜体/删除线、行内代码、围栏代码块、有序/无序列表、引用、分隔线、链接、管道表格，以及段落内换行。实现是插件内自带的小型渲染器（直接产 React 节点，不拼 HTML 字符串，模型输出无法注入标记），并且对「流式输出到一半」的文本宽容：未闭合的代码围栏按代码块渲染。
- **AI 回复改用圆角卡片**：与用户气泡对称的圆角消息框（主题底色 + 边框），代码块、行内代码、表格、引用按主题 token 着色，随明暗主题自动切换。
- `client-render` 测试补断言：粗体/代码块/列表/链接确实渲染为对应元素，用户输入保持字面（不吞星号），提示卡存在且点击标题行可折叠。

## 0.3.1 — 2026-10-26

侧问线程不再混进导入 + 面板视觉对齐 DSH。

- **侧问线程的网页命名与导入排除**：创建侧问线程后立即把网页对话重命名为 `SideBar：<对应 DSH 对话名>`（无标题时回退 `SideBar：快捷侧问`；网页端拒绝给空对话改名，所以无背景的裸线程在第一条回答落定后补改）。同步导入新增规则：**带 `SideBar：` 前缀的对话永远不导入**，旧版本的 `[SideBar]` / `[快捷侧问]` 拼写同样被拒。第二道保险是把 `quickAsk` 账本里的网页对话 id 并入 `boundChatIds`，覆盖改名尚未落地的窗口。
- **入口按钮图标**：`⚡` 字符换为宿主自带的 Sparkle 轮廓图标（16×16、strokeWidth 1、currentColor），与三点按钮同尺寸、同 hover 底色、同焦点环。
- **面板视觉**：改用宿主主题变量（`--dsw-specific-bubble`、`--dsw-radius-lg`、`--dsw-alias-*`），随明暗主题自动切换；用户气泡样式对齐聊天转录，助手回复按聊天惯例走纯文本；发送按钮用品牌主色，输入框与说明区改用 DSH 的边框/圆角/滚动条 token。样式表按宿主插件惯例注入（`style[data-plugin-css]`），仅注入一次。
- **顶部说明可折叠**：说明旁新增折叠按钮（旋转的 chevron），隐藏后只留「背景 N 字」与「刷新背景」；偏好存 `localStorage`，重开面板保持。
- 新增 `src/quick-ask-tag.js`（无依赖叶子模块：命名规则与排除判定，避免 `adapter → sync → quick-ask → adapter` 的导入环）；`test/quick-ask.test.mjs` 与 `test/sync.test.mjs` 补命名/排除用例。

## 0.3.0 — 2026-10-25

快捷侧问：在任意对话里用网页版模型问「旁边的小问题」，不污染原对话。

用内置模型开发到一半，遇到一个想问的小问题但不想花 API token——以前只能切到网页模型，代价是网页端多一个只有一句的孤立对话，而且回来后原对话的上下文被这轮往返撑长，之后每轮都多耗 token。现在会话头部（三点按钮旁）多了一个 ⚡ 按钮，点开右侧面板即可提问：

- **打开即带背景**：面板首次提问时，把当前对话压缩成摘要（人类输入 + 助手回答，从最新往回装进 12000 字符预算，剔除 harness 注入的运行时上下文），作为临时网页对话的第一条消息发过去。
- **原对话零增长**：问答只发生在面板和临时网页对话里，不写原会话日志——切回内置模型时上下文毫无变化。
- **一个会话一条线程**：临时网页对话按 DSH 会话复用，记录在 `state.json` 的 `quickAsk` 账本，重开面板可续聊；「刷新背景」按钮丢弃旧线程、用最新摘要重建。
- **实现走公开扩展点**：面板是右侧栏的一个 tab（`sidebarRightTabs` 注册，与文档预览同一条路径），入口按钮注册在会话头部 `conversation.session.header.utilities` 席位；没有右侧栏服务的组合自动退化为只有设置页。
- 回复走 SSE 流式渲染，请求断开即中止生成；创建线程失败可整轮重试，回复中断保留已到手的片段且父消息标记不动（避免重试分叉出两条回答）。

新增 `src/quick-ask.js`（压缩、线程管理、SSE 泵）与 `test/quick-ask.test.mjs`、`client-render` 面板用例。

## 0.2.1 — 2026-10-25

图片输入修复 + 一轮精简。功能无变化。

- **修复带图消息必然失败的问题**：`imageRefs()` 原来把附件引用裁剪成 `{attachmentId, mediaType, name}` 再传给附件服务的 `readImage`，而本地附件存储（`dsh-attachment-local`）读取时会**重新探测存储对象**并逐字段核对引用里的 `mediaType/bytes/width/height`——被裁掉的 `bytes/width/height` 变成 `undefined`，`data.byteLength !== undefined` 恒成立，于是每一次带图消息都以 `Stored attachment metadata does not match its reference`（`ATTACHMENT_CORRUPT`）被拒。现在引用原样携带全部验证字段，只有显示名会被规整。回归测试断言附件服务收到完整引用。
- error finish chunk 不再携带 `undefined` 的 `status`（harness 的 JSON walker 会拒绝，真实错误被序列化错误掩盖）
- 导入的会话种子补上带 id、带 `system-prompt` source 的 protected system head（否则第一条真实 system/message 会把整个 session log 判为损坏）
- **PoW 求解器去掉每轮的 scratch 清零**：三个 `fill(0)` 在每轮 Keccak 置换后执行，但 scratch 缓冲在下一轮被读取前总会被完全重写——清零是纯开销。一次 solve 跑约 15 万次候选 × 23 轮 × 136 字节块，这是热路径里可测的浪费。删除后对真实挑战向量（`9ca9fc17…`，答案 121636）行为逐位一致。
- **删除死代码**：`webSessions` Set（4 处写入、0 处读取，其注释宣称的职责已由 durable binding ledger 承担）与 `StateStore.importedBySession()`（无调用方）。
- **设置页 status 路由的模型列表提为模块级常量**：常量数据不再每次请求重建。
- `adapter.stream()` 里 `newestRealUser` 的重复遍历合并为一次（`buildPrompt` 就是同一次遍历的包装）。
- **上传文件名必须带与声明类型一致的扩展名**（实测发现）：网页端按文件名扩展判断文件类型，`ref.name` 无扩展名或扩展名与 `mediaType` 不符（改名保存的 `.png` 实为 WebP 之类）会被拒为 `unsupported file type`。现在这样的名字会被替换为生成的 `image.<ext>`，名字与类型一致时保留原名。
- 新增 `test/live-image.mjs`（`npm run test:live` 的一部分）：用真实凭证走完 上传 → 解析等待 → 带 `ref_file_ids` 的 completion 全链路，实测验证 PoW 求解器与上传链路。
- 删除 `test/__surfaces.mjs`：引用本机绝对路径的一次性诊断脚本，不属于测试套件。

## 0.2.0 — 2026-10-24

支持图片输入。

在 DSH 里用「DeepSeek 网页版」模型的对话可以直接贴图了。图片走网页端自己的上传接口（`POST /api/v0/file/upload_file`，为该端点单独解一次 PoW），上传后轮询解析状态，拿到文件 id 随 `ref_file_ids` 一起进入 completion——与浏览器端的请求形状一致。

- 图片存在网页对话里，不在本地落盘
- 解析未完成时发送会被拒（HTTP 422），所以上传后等到 `SUCCESS` 才继续；等待上限 60 秒
- 上传/解析失败都发生在 completion 之前，整轮可以安全重试
- 声明 `inputModalities: ["text", "image"]`，Host 不再在入口处拒绝带图消息
- 附件服务未挂载的部署上，带图消息明确报错，纯文本不受影响


## 0.1.20 — 2026-10-23

同步范围从「本周」改为**最近 7 个自然日**。

- **窗口按自然日计算，含今天**。以 10-23 为例，起点是 `10-17 00:00`（17/18/19/20/21/22/23 共七天），和网页产品自己「最近 7 天」的划分一致。
- **锚定本地 00:00**。用「现在减 N×24 小时」会在早上 10 点从七天前的 10:00 起算，把那天上午的对话排除在外；午夜边界保证整日都在范围内。
- **窗口是滚动的**。每次同步用当时的时间重算，每过一天起点自动前移一天。已经导入的对话不受影响——窗口只决定下一轮去拉什么，不负责清理。
- **`'week'` 保留为已废弃别名**，映射到同一个七天窗口。不这样处理，旧配置会掉进数字分支（`Number('week')` 是 `NaN`），窗口退回 `0` 也就是全部历史。
- 默认 `syncWindow` 从 `'week'` 改为 `7`；数字参数按自然日处理（`3` = 今天加前两天）。
- 设置页文案从「本周」改为「最近 7 天」。
- 测试用固定日期断言起止日，并验证连续四天窗口各前移一天。

## 0.1.9 — 2026-10-22

文档补充：加入 DSH 界面内的安装步骤。

- README 的安装一节拆成两种方式。**方式一是 DSH 界面**：设置 → 插件 → 添加插件，把仓库地址填进「包名或地址」。步骤取自插件管理器界面本身（`dsh-client-ui-plugin-manager`），用的就是界面上的文案（「添加插件」「包名或地址」「安装」），不是推测的说法。
- 补一句安装源提示：界面里可以切到国内镜像源，GitHub 连不上时用得上。
- 方式二保留命令行，两种方式都说明装完要重启。

## 0.1.8 — 2026-10-22

文档重写。功能无变化。

- **README 重写为面向使用者**。原来那份实际上是设计文档：开篇是功能列表，随后用大半篇幅解释撤销为什么先归档、种子事件为什么要那样排、prompt 为什么只发一句。想装插件的人需要的是"装哪条命令、token 从哪来、然后看哪"。现在 README 只有安装、四步上手、常见问题、限制，共 130 行。
- **安装命令改正**。原文档写的是 `dsh plugin add "C:\path"`——缺 `--profile`，会装到错误的 profile；而且对从 GitHub 获取的人完全不可用。现在按形态给出两条准确命令（`--profile desktop` / `--profile web`），并说明 `dsh` 已在 PATH 时可以省掉 `npx` 前缀。
- **顶部展示图标**（`icon.png`，128px）。
- **技术内容迁到 [docs/DESIGN.md](docs/DESIGN.md)**：数据流、模块表、种子事件格式、撤销的顺序与来源判定、prompt 卫生、标题同步、PoW、凭据提交边界、重试标记、SSE 解析、工具白名单。
- 卫生检查相应放宽为「**某份**文档提到每个模块」，而不是只认 README——模块表搬走后原来的判据会误报。
- `files` 加入 `docs`，发布包带上设计文档。

## 0.1.7 — 2026-10-22

工程整洁与门禁。功能无变化。

- **抽出两个独立模块**：`src/http.js`（JSON 回复 + 带上限的请求体读取）与 `src/tool-guard.js`（工具白名单）。后者是安全边界，独立成文件后可以脱离 Host 单独审阅和测试。`index.js` 从 893 行降到 815 行——剩下的体量是一个编排函数本身的复杂度，拆成工厂只会把闭包变成参数样板。
- **新增 CI**（`.github/workflows/ci.yml`）：Node 20/22/24 矩阵跑 `npm run check` 与 `npm test`，另加一个 manifest 门禁，校验 `exports` 目标存在、图标格式与 256 KiB 上限、locale 含 `meta.title`/`meta.description`、`files` 列出的路径真实存在。
- **新增两个零依赖门禁**（`npm test` 的一部分）：
  - `manifest.test.mjs` —— 插件清单契约，与 CI 同一套判据，本地也能跑。
  - `hygiene.test.mjs` —— 无遗留标记、无未使用的 import、无 import 环、文件以 LF 结尾、README 覆盖每个发布模块。
- 补 `http.test.mjs`：空 body 返回对象、跨 chunk 重组、上限在读的过程中生效、畸形 JSON 报错而不是静默吞掉。

未引入 TypeScript：为一个零依赖插件加编译期依赖不划算。类型信息仍由 JSDoc 承载，上面的卫生门禁覆盖了最容易腐化的那一类问题（未使用 import、循环引用、文档漂移）。

## 0.1.6 — 2026-10-22

凭据提交边界。

- **被拒绝的 token 不再可能落盘**。`flush()` 原来在**调用时**快照，于是 token 保存进行中排队的普通后台写入（绑定、账本行）会把尚未被接受的候选值一起写进文件；保存随后失败并回滚，磁盘上却留着插件明确拒绝过的凭证。现在快照在**写入执行时**取，并且凭据事务期间只落盘 `committedToken`（磁盘当前持有的值）。
- 保存失败的回滚目标是 `committedToken` 而不是"内存里刚才的值"，避免与并发写入交错时恢复到更旧的状态。
- `unknown` 来源不再计入 `archivedLocal`：界面曾把同一个会话同时描述为"你在 DSH 内新建"和"无法确认来源"。

测试用可控的 `persist` 注入取代了"用目录占位逼迫 rename 失败"的技巧——后者在 Windows 上会因杀毒索引或时机差异返回 EPERM，`token-serial` 因此不稳定。凭据用例现在由显式门闩驱动：凭据写挂起 → 排入后台写 → 放行使其失败 → 观察后台写到盘的值。该用例在修复前的实现上会失败于「the candidate never reached the disk」。

## 0.1.5 — 2026-10-22

第三轮复核指出 `0.1.4` 的重试标记与 token 事务仍有缺口。

### 重试标记两个方向都修正

`error.submitted` 现在只在**能够证明**的情况下取值，任何"说不准"的情况都留给适配器保守处理。

- **提交前失败一律可重试**。此前只标记 `DeepSeekWebError`，而挑战阶段的普通 `TypeError`（畸形 challenge 等）没有被标记，适配器因此拒绝了一次完全安全的重试。现在 `markUnsubmitted` 对任何抛出的值生效（冻结对象除外，它保持未标记=保守）。
- **提交中失败不再宣称可重试**。completion 的 `fetch` 拒绝无法区分"请求没发出去"和"服务端收到了但响应丢了"——两种情况下 socket 都一样断。原实现一律标 `submitted: false`，网络抖动后重试就会重复提交、得到两次回答。现在标记为未确定（不设置），适配器据此**不重试**。

代价是：请求在途断开后需要手动重发。这个方向是刻意的——重复回答比要求用户重发更糟。

### token 事务串行化

`setToken` 的整个「设值 → 持久化 → 失败回滚」现在按队列串行。只靠 `flush` 的写排序不够：保存 A 失败回滚会把内存恢复到 A 的快照，而保存 B 已经写盘成功，结果磁盘是 B、内存是 A 的前值。现在 `tokenQueue` 保证前一次事务完全结束后才开始下一次。

### 其他

- 撤销结果在界面上展示 `keptUnknown` 与 `keptArchiveFailed` 计数。此前只报告"清理了几个"，文件为什么还留着没有解释。
- `npm run check` 补上两个 worker 模块。

### 测试

新增 `retry-marker.test.mjs`（提交前 TypeError 可重试、在途 fetch 拒绝不可重试、HTTP 拒绝算已提交、冻结错误对象保持保守）与 `token-serial.test.mjs`（并发保存后内存与磁盘一致）。

## 0.1.4 — 2026-10-22

第二轮独立复审后的修复。复审确认 0 项可利用漏洞，但指出上一轮撤销保护本身有漏洞——下面第 1、2 项都是我自己修复里的缺陷。

### 数据保留（P1）

- **来源判定改用不可变 `origin`**。上一轮用 `binding.seeded === false` 判本地来源，但适配器在首轮回答完成后会把 `seeded` 改成 `true`——它表示"聊过了"，不是"从哪来的"。于是一个在 DSH 里新建、聊过几轮的对话，升级后仍会被撤销删掉日志。现在绑定记录 `origin: 'imported' | 'local'`，写入后再不改动。
- **来源不明的旧记录一律保留**。`origin` 之前写入的账本无法证明来源，按不可删除处理（`keptUnknown` 计数上报）：删掉用户写的对话不可逆，留一个文件只是不整洁。
- **归档失败不再删除日志**。原实现只把失败 ID 记进 `failedSessionIds`，删除循环没有排除它们——日志先被删掉，重试归档时已经没有可读的文件。现在归档失败即保留文件与账本条目（`keptArchiveFailed`）。**没有归档能力时同样不删**，因为无法停止活动、也无法确认可以安全移除。

### 可靠性（P2）

- **后台记账写失败不再产生未处理拒绝**。`onExchange` 用 `void` 丢弃了 `persistExchange` 的 Promise，而后者 `await store.flush()` 现在会 reject——在普通 Node 进程里这会直接终止进程。改为显式 `catch` 并记录诊断。
- **提交前的 PoW/挑战失败允许重试**。此前只有「创建会话失败」会释放去重标记；PoW 失败发生在 completion POST 之前，同一条消息重试会被当作已完成而返回空 stop。现在 `DeepSeekWebError` 带 `submitted` 标记：POST 之前的失败（无挑战、PoW 未解、连接失败）释放标记，POST 之后的失败（服务端已收到）保持保守，避免一次提问得到两次回答。
- **两个撤销真正串行**。用一个布尔量挡不住并发撤销：两个请求都进入 teardown，先完成的把标志清掉，同步随即启动——而第二个撤销还在删。改成共享 Promise 队列 + 排队计数。

### 其他

- `setToken` 持久化失败时回滚内存值，避免候选 token 被后续成功的写入带出去，造成运行态与重启后不一致。
- `lastWriteError` 送到设置页显示，并在后续写入成功后清除（此前设置后从不清）。
- README 更正两处：新建会话**不写** `imported`；`config.token` 会在每次挂载时覆盖 `state.json` 的值。

### 测试

撤销测试重写为覆盖全部四种来源：`origin: imported`（删除）、`origin: local`（保留）、无 `origin`（保留并计入 unknown）、归档失败（保留文件）。新增「PoW 未解后重试」与「已提交失败不重试」两个 adapter 用例。

## 0.1.3 — 2026-10-22

针对**高频使用**的优化。这一版的目标不是新功能，而是把「偶尔用没问题、连续用就难受」的地方修掉。

- **PoW 求解移出主线程**。求解是一秒量级的紧循环，跑在 Host 线程上会把其它会话、设置页和正在飞的同步一起卡住。现在放进 worker 线程（`src/pow-worker.js` + `src/pow-async.js`）；worker 不可用时回退到进程内求解并记录一次告警，不会因此失败。测试用「求解期间事件循环仍能响应」来钉住这一行为。
- **请求与流增加截止时间**。普通请求 30 秒、SSE 空闲 120 秒。此前一次卡住的列表请求会永久占住 `syncInFlight`，等于把同步关掉直到重启。
- **继续对话前刷新父消息 id**。你可以在网页端继续聊，而 DSH 这边记的 `parent_message_id` 会过期——从旧父消息续接会丢掉网页端后续的轮次。现在间隔超过 60 秒就重读一次网页历史，取真正的尾部；60 秒内的连续对话不额外请求（我们自己的回复已经把 id 推进了）。
- 关于「已导入对话在网页端新增的消息」：`Session.append()` 只对 **live** 会话可用，导入的会话在同步后已经 dispose，所以做不到真正的增量追加。目前的语义是**导入即快照**，新增消息会在你下一次继续对话时通过上述父消息刷新被接上。

### 新增测试

`pow.test.mjs` 增加 worker 路径与事件循环响应性断言；`sse.test.mjs` 增加空闲超时；`adapter.test.mjs` 增加陈旧/新鲜父消息两种情形。

## 0.1.2 — 2026-10-22

修复一份独立安全与正确性审查指出的问题（安全结论为 0 项可利用漏洞，以下为正确性与可靠性缺陷）。

### 数据完整性

- **撤销不再删除在 DSH 里新建的对话**（P1）。适配器曾把本地新建的网页对话也写入导入账本用于去重，撤销时按账本删除，导致用户自己的对话日志被删——与文档承诺相反。现在账本只记录「从网页导入」的会话，撤销按 `binding.seeded === false` 判定来源，本地新建的只归档、保留日志。旧安装里已被污染的账本同样按此规则处理。
- **撤销部分失败不再清空全部账本**。失败归档/删除的条目会保留，`failedSessionIds` 回传给调用方，便于重试。

### 可靠性

- **持久化失败不再报告成功**。`flush()` 曾经吞掉写入拒绝，`setToken` 因此无法感知磁盘失败，页面显示「已保存」而重启后回退旧凭证。现在本次写入的错误传播给调用方，内部队列在失败后仍可继续；后台记账写走 `flushSoon()`，失败记在 `lastWriteError` 上。
- **提交前的失败允许重试**。`noteSent` 曾在创建网页会话之前就标记消息，一旦首次尝试失败，同一消息的重试会被当作已完成而返回空 stop。现在只有在确认未提交时才回滚标记（创建失败），已提交但结果未知的情况仍保守拒绝，避免重复生成。
- **SSE 解析兼容 CRLF**。原先按 `\n\n` 切分，`\r\n\r\n` 分隔的多条记录会被合并成一段无法解析的文本并退化成 `data: null`，整条回复丢失。改为逐行解析，覆盖 CRLF、跨 chunk 边界、多行 data、注释字段与未终止的尾块。

### 竞态

- **同步与撤销互斥**。撤销会等待在途同步结束，并在自身进行期间拒绝启动新的同步；否则一次后台同步可能在撤销清空账本之后重建它、并清除刚设置的暂停。

### 文档与界面一致性

- 「立即同步」按钮不再自称「全部对话」——它遵循同步范围设置。
- 同步范围文本补了「本月」，此前月份范围会显示成「本周」。
- `autoSyncSeconds` 反映定时器是否真的已启动（`autoSync: false` 时不再显示为开启）。
- 保存 token 后 `tokenSource` 就地更新，不必等重新挂载。
- README 的默认间隔从 60 秒更正为 300 秒。

### 测试

新增 `test/sse.test.mjs`（SSE 分帧，含 CRLF 回归），并为上述每一项补充了断言：撤销保留本地日志、`failedSessionIds`、失败后重试、CRLF 双记录。

## 0.1.1 — 2026-10-22

- 后台同步默认间隔从 60 秒放宽到 300 秒，每次在 ±30% 内随机浮动。固定节拍本身就是最强的机器特征。
- `syncNow` 加并发保护：两轮并发会各自读到旧账本，给同一个网页对话建出两个会话。
- 设置页显示当前自动同步间隔。

## 0.1.0

首个版本：网页对话导「对话」工作区、`deepseek-web` provider（PoW + SSE）、撤销/归档、标题双向同步、设置页与写文件拦截。
