# HANDOFF · 手机端优化第 1–4 项已提交，第 5 项待开始（2027-01-01）

> 本文件按 AGENTS.md 五节结构维护。当前分支 `main`，交接时 HEAD = `b34fa96`（已推送，与 `origin/main` 一致），工作区干净。第 1–3 项在 `9eb8efc`，第 4 项在 `b34fa96`，均由协调者提交推送；OpenCode 不执行 git add/commit/push。

## 1. 当前总目标与验收标准

手机端（`/mobile-*` 路由、`src/components/mobile-*`、`src/views/Mobile*Page.vue`）连续优化，保持现有布局、尺寸、字号、两列/卡片结构与全部业务操作，只做手机端，不影响桌面端。

- 第 1–4 项已完成并由协调者提交（见第 2 节），用户/协调者验收通过第 1–3 项主交互与第 4 项主体，第 4 项最后两个边界（卸载落盘、缓存字段校验）也已在 `b34fa96` 内补齐。
- 下一步按协调者派发顺序做**第 5 项：手机设置主题入口精简为「浅色 / 深色 / 跟随系统」**，完成后停下汇报，不要顺手做第 6 项。
- 第 6 项（排队中）：**大策略组节点离屏卸载**，保留两列布局、提供商分组、选中项、测速、筛选与卡片尺寸。
- 每项完成标准：只改派发范围内文件；不构建/测试/预览/装依赖；静态自查 + `git diff --check`；汇报改动文件、交互、未覆盖边界；提交推送由协调者执行。

## 2. 已完成改动清单

### 第 1 项：连接页按完整策略链分组 + 每组独立 24 条分页（提交 `9eb8efc`）

- `src/components/mobile-connections/policies.ts`：`groupConnectionsByPolicy(connections)` 去掉 `limit` 截断与 `count`，返回每个策略组的全量 `connections`（保留首次出现顺序、最新时间计算）。
- `src/components/mobile-connections/MobileConnectionPolicyHeader.vue`：计数徽标直接显示 `group.connections.length`（全量匹配数）。
- `src/views/MobileConnectionsPage.vue`：
  - 策略视图 `groupedRows` 每组先放 header，展开后只放 `policyLimit(key)` 条连接，不足时追加一条 `{ key: 'more:<组key>', group, remaining }` 虚拟行；每组 `policyLimits = reactive(new Map())`，步长 `CONNECTION_PAGE_SIZE = 24`，`loadMorePolicy` 只增该组。
  - 原始视图仍用全局 `rawLimit`（默认 24）与列表下方全局「加载更多」按钮，**不要把原始视图改成按组分页**。
  - 搜索时 `collapsedMatches`（搜索态折叠覆盖）与 `policyLimits` 清空；`policyGroups` watcher 清理已消失组的 limit/展开 key。
- `src/components/mobile-app/MobileVirtualList.vue`：`defineExpose` 增加 `getItemStartByKey(key)`（按 `itemKey` 找 index，再读 `measurementsCache[index].start`），与既有 `getVirtualRows()`、`getItemStart(index)` 配套，供阅读位置锚点恢复。

### 第 2 项：底栏切页记忆（提交 `9eb8efc`）

目标：日志/连接/规则/代理四页切走再回来，恢复视图、搜索词、展开项、分页与阅读位置；状态按 `activeUuid` 隔离，**仅本次会话内存**（第 4 项的日志本机缓存是独立、默认关闭的另一功能，勿混为一谈）。

- 新增 `src/composables/use-mobile-reading.ts`：
  - 模块级 `sessions = new Map<activeUuid, State>()`，`useMobileReadingState()` 取/建当前后端状态；各页状态形状：`logs{view,query,expandedProcesses,collapsedMatches,manuallyUnfollowed,pastLatest,position,session}`、`connections{view,query,expandedPolicies,collapsedMatches,rawLimit,policyLimits,position}`、`rules{query,expanded:Set,position}`、`proxies{expandedGroup:Ref<string|null>,nodes,position}`。
  - `createReadingPosition()`、`CONNECTION_PAGE_SIZE=24`、`elementReadingList(root, attr)`（给非虚拟化的代理网格用，按 `data-group-name` 测量）。
  - `useMobileReadingPosition(saved, { root, lists, ready?, followTarget?, preferRow?, restored? })`：挂载后在最多 16 帧 / 连续 4 帧稳定内按「锚点 key 起始位置 − 保存时偏移」恢复 `scroller.scrollTop`；用户 `pointerdown/touchstart/wheel/keydown` 立即取消恢复；卸载时若恢复已结束则保存 `scrollTop` 与最多 4 个可见行锚点（`{key, offset}`），恢复未完成（`restoring=true`）时不覆盖旧位置。
- `src/App.vue`：`readingPages` 集合含 `/mobile-logs /mobile-connections /mobile-rules /mobile-proxies`；动态组件 key 对这些路由用 `` `${route.path}:${activeUuid}` ``，其余仍用 `route.path`（切后端强制重挂载到对应状态桶）。
- `src/components/mobile-app/MobileAppPage.vue`：`const scroller = useTemplateRef('scroller')` 并 `defineExpose({ scroller })`；模板滚动容器 `.zd-dashboard-scroll` 加 `ref="scroller"`。
- 四个页面接入：各自 `const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')`，模板 `<MobileAppPage ref="readingPage">`，并显式传 `root: () => readingPage.value?.scroller ?? null`。**不要在 composable 内再 `useTemplateRef('readingPage')`**（见第 5 节排雷）。
- 规则展开态提升到页面层（稳定 key，虚拟列表回收后仍展开）：
  - `MobileRulesPage.vue`：`expanded = state.rules.expanded`（Set），`toggleExpanded(key)`；规则 key = `` `rule:${rule.uuid || JSON.stringify([type,payload,proxy])}:${occurrence}` ``（同身份重复规则按出现序号消歧），规则集 key = `` `provider:${name}` ``；两个 `MobileVirtualList`（`ruleList`/`providerList`）都作为 `lists` 传入。
  - `MobileRuleStrip.vue` 由内部 `ref(false)` 改为 props `expanded:boolean` + emit `toggleExpanded`；`MobileRuleCard.vue`、`MobileRuleProviderCard.vue` 透传 `expanded` 与 `toggleExpanded`。
- 连接页展开 key：策略组 `policy:<策略链名>`；搜索态用 `collapsedMatches`，非搜索态用 `expandedPolicies`（与日志进程组同一套双 Set 模式）。

### 第 3 项：长域名 / 规则 / 日志 / 节点名完整查看与复制（提交 `9eb8efc`）

- 日志：新增 `src/components/mobile-logs/MobileLogDetailSheet.vue`（复用 `MobileSheet`、`Button`、Zinc 变量与 `.zd-mobile-detail-*` 同款行布局），展示解析字段（协议/进程/来源/域名 IP/目标/规则/出站节点/详情，每行独立复制按钮）+ 完整原始日志 `<pre>` + 整行「复制原始日志」。`src/components/mobile-logs/logs.ts` 新增 `LogDetailField` 与 `getLogDetailFields(log)`（**纯新增**，复用 `getLogHost`/`getNestedLogDetails`/`getLogConnection`，覆盖 `-->`、单箭头 `->`、`using/via/through`、`match/matched/matching`、`dial host --> node match Rule(...)`、`[DNS] resolve`、`[HTTP] tunnel ... through`、`[Rule] evaluate` 等；解析不出的字段隐藏，原始 payload 永远完整）。`MobileLogsPage.vue` 仅给「按进程」视图的紧凑日志行（`.zd-log-tree-row.is-log-row`，`role=button/tabindex/Enter`）加点击开抽屉；**原始日志视图行与样式未改**，紧凑卡 57px 尺寸/字号/省略不变。
- 代理节点名：新增 `src/components/mobile-proxies/MobileNodeNameSheet.vue`（全名换行 + 复制）；`MobileProxyNodeCard.vue` 在名称行右上角加绝对定位小眼睛按钮 `.zd-proxy-node-name-view`（在选中主 `<button>` 之外的兄弟按钮，`@click.stop`，不触发选节点/测速），名称加 `margin-inline-end:22px` 预留；有类型图标时眼睛 `inset-inline-end:31px`（与 20px 类型图标留约 3px 间隙）。`MobileProxyGroupCard.vue` 新增 `viewNode` emit 并在节点卡 `@view-name` 转发节点名；`MobileProxiesPage.vue` 托管唯一一个 `MobileNodeNameSheet` 与 `nodeName/nodeNameOpen`。
- 复制：新增 `src/components/mobile-app/MobileCopyButton.vue`（图标/整行两形态、勾选态、通知、`stopPropagation`）与 `src/helper/clipboard.ts`（Clipboard API + `execCommand` 回退；回退 textarea 挂到当前 `[role=dialog][data-state=open]` 内，`finally` 移除并恢复原焦点，避开 Reka 焦点陷阱）。

### 第 4 项：日志可选本机缓存（提交 `b34fa96`，默认关闭）

- `src/components/mobile-logs/log-cache.ts`（新增）：
  - key `cache/mobile-logs:<activeUuid 或 'default'>`；文件格式 `{ version:1, entries: PersistedLog[] }`，`PersistedLog = LogWithSeq & { t:number }`，最新在前。
  - 上限：条数 `logRetentionLimit`（`src/store/settings.ts`，默认 1000）；时间 `MOBILE_LOG_MAX_AGE_MS = 24h`，按每条 `t` 过滤。
  - `loadLogCache` 校验 `payload/time/type` 为字符串、`seq` 与可选 `t` 为有限数（**缺 `type` 的旧/坏缓存必须丢弃**，否则页面 `log.type.toLowerCase()` 崩）；保留同秒重复日志，不做内容去重。
  - `saveLogCache` 先按时间+条数裁剪，配额异常时依次只写 50%/25%/10%（下限 20 条），再失败移除 key；全部 try/catch，不影响实时日志。
  - `mergeHistoryIntoLive(live, cached)` 仅在 store 无恢复行时把旧缓存拼到实时行之后并重排为唯一、倒序 seq；`hasRestoredHistory(rows)` 用是否存在带数字 `t` 的行判断已恢复（幂等，防二次进入重复追加）。
- `src/composables/use-mobile-log-persistence.ts`（新增）：
  - 开关 `useStorage('config/mobile-log-persist', false)`（全局手机偏好，默认 false；缓存数据仍按 uuid 隔离）。
  - 模块级 `restorerInstalled`、600ms 防抖 `saveTimer`、`WeakMap` 稳定实时行首次时间戳。
  - `installRestorer()` 调 `setLogHistoryRestorer(() => enabled ? loadLogCache(uuid) : null)`（只注册一次）。
  - setup 内 `restoreNow()` 覆盖「刷新落在别的手机页、进日志时 initLogs 已跑完」的竞态；`watch(logs, scheduleSave)`（组件作用域，离开页面停止）；`pagehide` 与 `visibilitychange=hidden` 立即 `saveNow()`。
  - `setPersistEnabled(false)` 停写、清 timer、`clearLogCache(currentUuid())`；`clearPersistedLogs()` 供现有「清空」在 `initLogs()` 前调用。
  - **卸载落盘防跨桶**：setup 记录 `boundUuid = currentUuid()`；`onBeforeUnmount` 移除监听/清 timer 后，仅当开关开且 `currentUuid() === boundUuid`（普通同后端路由离开）才 `saveNow()`；切后端导致 uuid 变化时跳过，避免把已被 `stopLogs()` 清空/正在重填的共享 `logs` 写错桶。
- `src/assembly/logs.ts`（共享 store，增量、默认不影响桌面）：
  - 序号提为模块级 `let logSeq = 1`，`initLogs` 开头重置 1，`onBatch` 用 `logSeq++`（暂停分支也递增，保持原语义）。
  - 新增 `LogHistoryRestorer`、`setLogHistoryRestorer`、`replaceLogs(next)`（设置 `logs.value` 并把 `logSeq` 抬到 `max(seq)+1`）。
  - `initLogs()` 在 `stopLogs()`、重置序号后、创建订阅前调用 `historyRestorer?.()`，有历史则先放入 `logs` 并把序号抬到缓存最大 seq+1，保证先恢复后接实时流、seq 唯一且倒序。
- `src/views/MobileLogsPage.vue`：导入并调用 `useMobileLogPersistence()`；控制卡内「自动跟随最新」行下方、搜索框上方新增紧凑单行 `.zd-logs-persist`（文案「刷新后保留本机日志」+ 同一个 `MobileSwitch`，`title` 提示 24h/1000 条/仅本设备当前后端）；`clearLogs()` 改为先 `clearPersistedLogs()` 再 `initLogs()` + `resetFollow()`。

## 3. 已运行验证与真实结果

- 按用户/协调者要求，第 1–4 项开发期间**未运行构建、测试、预览，未安装或修改任何依赖**；没有浏览器/真机实测结果。
- 仅做只读静态核对：通读改动文件与调用链；只读查看 `node_modules/@vue/runtime-core` 3.5.48 的 `useTemplateRef`/`setRef`/`getComponentPublicInstance`（exposeProxy 经 `proxyRefs` 解包）、`@tanstack/virtual-core` 的 `anchorTo`/测量补偿逻辑；曾用 `@vue/compiler-dom` 对一小段模板做**不落盘** codegen 确认字符串 ref 行为。
- 交接时在项目根目录（Windows PowerShell）执行并通过：
  - `git diff --check` → 退出 0；
  - `git diff --cached --check` → 退出 0；
  - `git status --short --branch` → 仅 `## main...origin/main`，工作区干净；`git log -1` = `b34fa96 手机日志增加可选本地缓存`，`b34fa96` 与 `9eb8efc` 均含上述文件，协调者确认已推送。
- 历史会话曾在 Windows Chrome（`C:\Program Files\Google\Chrome\Application\chrome.exe`）跑过 `test/mobile-scroll.mjs`、`test/mobile-navigation.mjs` 与 `npm run build/type-check`（见更早的 HANDOFF 历史，已随 git 保留），但那些结果**不覆盖**本次第 1–4 项新代码；下次若协调者授权验证，需重新构建并跑移动回归，重点见第 4、5 节边界。

## 4. 未完成事项与下一步第一条指令

**新会话第一条指令：先完整阅读本 `HANDOFF.md`（必要时再读第 2 节点名的关键文件），然后只做第 5 项；完成后停下汇报，不要自行开始第 6 项，也不要做 git 写操作。**

### 第 5 项（下一步，立即开始）：手机设置主题入口精简

- 目标：手机设置里的主题/外观选择入口精简为三个选项：**浅色 / 深色 / 跟随系统**。
- 必须保留：
  - 顶栏/状态栏颜色机制（`status-bar-tint`、`theme-color`、`useThemeColor` 等，先读代码确认实际文件）；
  - Monet / 主题色（动态取色或自定义 primary/`--zd-*` 变量）机制与现有入口能力，不能因精简三选项删掉主题色/Monet 逻辑；
  - 旧值兼容：历史 `theme`/外观枚举（可能含 `auto`、`system`、`light`、`dark` 及旧的 Monet/主题色开关、`emoji`、`font` 等，见 `src/store/settings.ts`、`src/helper/theme.ts`、`src/composables/use-appearance-vars.ts`、`src/composables/use-theme-color.ts`、手机设置相关 `Mobile*` 视图/组件）要能正确映射到新三态或保持原行为，旧 localStorage 值不能导致白屏/报错；
  - 桌面端外观设置与样式不受影响（手机端通常是独立的 Mobile 设置页/组件，先确认共享 store 与组件边界）。
- 约束：沿用现有 shadcn Zinc 控件与手机设置行/分段控件风格，不新增大型卡片、路由或依赖；保持手机设置页现有布局尺寸。
- 完成后汇报：改动文件、三态与旧值映射表、主题色/Monet/顶栏颜色如何保留、未覆盖边界。

### 第 6 项（排队，第 5 项验收后再做）：大策略组节点离屏卸载

- 目标：代理大策略组展开后的节点网格（`MobileProxyNodeGrid` / `MobileProxyNodeBatch` / `MobileProxyNodeCard`，在 `MobileProxyGroupCard` 的 `PanelReveal` 浮层内）对离屏节点做卸载/虚拟化，降低 400+ 节点（测试 fixture 有 402 个 `.zd-proxy-node`）的挂载与滚动开销。
- 必须保留：两列网格布局与卡片尺寸、提供商分组 section（`groupProxiesByProviderName`、订阅信息）、当前选中节点高亮、单节点/组测速、节点筛选/分批 IntersectionObserver 预取、`PanelReveal` 的 `stable-layout`/`getPanelStyle` 定位与展开动画、节点点击选择逻辑。
- 注意：现有 `MobileProxyNodeGrid` 已用 `MobileProxyNodeBatch`（每批 12）+ IntersectionObserver + idle 预取做“分批挂载”，第 6 项要解决的是**已挂载批次滚远后不卸载**导致的节点数只增不减；方案需与现有分批/测量/浮层内部滚动（`.zd-proxy-node-list`，矮屏时组 body 滚动）共存，不要简单改成整列表虚拟滚动而破坏提供商分组标题与 `PanelReveal` 高度测量。

## 5. 关键约束与已排雷结论

### 协作与流程

- **业务代码只能由 OpenCode（Crux）改**；提交、推送、发版由协调者（Orca）执行。OpenCode **不要** `git add/commit/push`，不要切分支/重置；工作区改动留给协调者提交（本次交接时工作区是干净的，HANDOFF.md 覆盖后会显示为已修改，属预期，不要自行提交）。
- 用户明确要求：**不构建、不测试、不预览、不安装依赖、不改依赖**（除非协调者后续明确授权）。改代码用精确补丁（本环境用 `edit`/`write`，等价 apply_patch），不要整文件重写未读过的文件。
- 遵守 AGENTS.md：同一会话完成端到端修改与静态自查；不压缩上下文、不中途换模型；接近 78–80 轮或上下文 ~180–200K tokens 时更新本文件并提醒开新会话，避免撞 100 次工具调用上限。
- 只做手机端：`/mobile-*` 路由、`src/views/Mobile*.vue`、`src/components/mobile-*/`、`src/composables/use-mobile-*.ts` 及必要的共享 store 增量；**不改桌面端视图/样式/交互**。共享模块（如 `src/assembly/logs.ts`）只能加默认关闭/不注册的钩子，保证桌面端零行为变化。
- 保持现有布局、尺寸、字号、间距、热区与业务操作；不要顺手重构无关代码、不要做派发外的第 5/6 项交叉改动。

### 已排雷：Vue / 组件 ref / 虚拟列表

- Vue 3.5.48 中 `useTemplateRef(key)` 会在 `instance.refs` 上定义不可配置的 getter/setter；**同一组件实例对同一 key 调用两次**，第二次只告警且其返回 ref 不会被写入（重复 `Object.defineProperty` 被跳过）。因此 `readingPage` 只在页面组件里声明一次，composable 不要再声明同名 ref。
- 模板里字符串 `ref="readingPage"` 经编译器生成 `ref: "readingPage"`，运行时 `setRef` 走 `refs[key] = value`，会命中 `useTemplateRef` 定义的 setter；子组件 `defineExpose({ scroller })` 后，父级拿到的是 `new Proxy(proxyRefs(exposed))`，`readingPage.value.scroller` 自动解包为真实 `HTMLElement`（无需 `.value`）。
- `MobileVirtualList`（TanStack Vue Virtual）：行 `start/end` 已含 `scrollMargin`（列表相对 `.zd-dashboard-scroll` 的布局偏移），可直接与 `scroller.scrollTop` 同坐标系比较；模板里 `top: row.start - scrollMargin`。`getItemStartByKey` 读 `measurementsCache[index].start`（含 margin）。`anchorTo: keepPosition ? 'end' : 'start'` 只影响内容变化时的锚定补偿，不会在挂载时主动滚到底；挂载初始位置仍由外部设置 `scrollTop`。
- 虚拟列表行 key 必须稳定且唯一：连接用 `connection:<id>` / `policy:<组名>` / `more:<组名>`；规则用 `rule:<身份>:<出现序号>` / `provider:<name>`；日志用数字 `seq` 与 `process:<进程名>`。不要用数组下标当 key（实时插入/分页会错位）。
- 规则/连接/日志卡片在虚拟列表里会被回收，**展开态、搜索折叠态、分页 limit 必须提升到页面或模块状态**，不能留在卡片/Strip 组件本地 `ref`，否则滚出视口再回来状态丢失。

### 已排雷：日志页（最易回归）

- 日志最新在**顶部**，原始视图“回到最新”= `scrollTop = 0`（不是滚到底；早期“跳底”记录已失效）。
- 日志页已有三套滚动机制，新增功能不要与之打架：
  1. `followLatest = !pastLatest && !manuallyUnfollowed`，`handleScroll` 区分进程视图（按 `getLatestOffset()` 与阈值判断 `pastLatest`）与原始视图；
  2. `jumpToLatest()` 用 `pinFrame` 在 ~400ms 内反复钉到 `0`（原始）或 `getLatestOffset()`（进程，会 `expandLatest()`）；
  3. `keepReadingPosition()` + 虚拟列表 `:keep-position="!followLatest"` 负责实时插入时保持阅读行。
  通用 `useMobileReadingPosition` 只负责**切页重挂载后的一次性位置恢复**，不要在日志页传 `followTarget` 去和上述逻辑抢 `scrollTop`；恢复期间用户触摸即取消。
- 日志数据层 `src/assembly/logs.ts`：`logs = shallowRef<LogWithSeq[]>` 最新在前，`seq` 是客户端自增（**重连/重新 initLogs 会从 1 重启**），`time` 只有 `HH:mm:ss`；`initLogs()` 先 `stopLogs()`（清空 `logs`、取消订阅）再重建，订阅随 `logLevel` 变化重连但队列/序号属同一会话。
- 第 4 项缓存与 seq 重启：跨刷新不能用旧 seq 直接和新实时行共存（会撞 key）。store 恢复路径在订阅前种入缓存并把模块 `logSeq` 抬到 `max(seq)+1`；晚合并路径用 `mergeHistoryIntoLive` 重排唯一倒序 seq。清空必须**先** `clearLogCache(uuid)` 再 `initLogs()`，否则 restorer 会把刚删的缓存种回。卸载 flush 必须校验 `activeUuid === boundUuid`，因为 App key 含 uuid，切后端时旧日志页卸载瞬间全局 uuid 已变、共享 `logs` 可能已清空或属于新后端。
- 缓存坏数据：`isPersistedLog` 必须校验 `type` 为字符串、`seq`/`t` 为有限数；否则 `MobileLogsPage` 的 `filteredLogs` 调 `log.type.toLowerCase()` 会在渲染期抛错。

### 已排雷：代理页 / 第 6 项相关

- 代理策略组展开用的是 `src/components/common/PanelReveal.vue` 自定义浮层（`position:fixed` 面板 + 遮罩，非 Reka Dialog），`MobileProxyGroupCard.vue` 里折叠卡与展开面板是两个根节点；面板位置由 `getPanelStyle(rect)` 按视口与卡片上下位置计算，`stable-layout` 时只等首帧布局。第 6 项做节点离屏卸载时不要破坏面板高度/滚动与 `ResizeObserver`/IntersectionObserver 依赖的布局。
- 节点网格 `MobileProxyNodeGrid.vue` 已按提供商分组（`groupProxiesByProviderName`），每批 `MobileProxyNodeBatch` 12 个，IntersectionObserver root 取 `.zd-proxy-node-list`（或矮屏时的父级 `.zd-proxy-group-body`），并有 idle 预取；`MobileProxyNodeCard` 主按钮选节点、独立 `.zd-proxy-node-latency` 测速、新增的 `.zd-proxy-node-name-view` 看全名，三者热区/事件已隔离，第 6 项不要把它们重新嵌套进同一个 `<button>`（button 内不能放 button）。
- 代理类型筛选 `selectedTypes` 用 `useSessionStorage('cache/mobile-proxy-group-types')` 且按 `activeUuid` 分子键；这是**既有**的会话存储，与第 4 项日志 localStorage 缓存不是一回事，第 5/6 项不要误删。

### 环境 / 命令

- 本机 Windows + PowerShell：命令不要用 `&&` 串联（旧版 PowerShell 报错），用 `;` 或分多次执行；路径含中文/空格时加引号。
- 历史回归命令（**本次未授权运行，仅备查**）：`$env:CHROME_BIN='C:\Program Files\Google\Chrome\Application\chrome.exe'; node test/mobile-scroll.mjs`、`node test/mobile-navigation.mjs`；构建 `npm run build`、类型 `npm run type-check`。若协调者授权验证，优先跑移动滚动/导航回归并重点看：连接每组 24 条与组内加载更多、四页切走回来的视图/搜索/展开/分页/位置、规则卡滚出再回仍展开、日志跟随/取消/回到最新/清空/刷新缓存、代理眼睛按钮与节点浮层。
- 不要联网安装依赖；如确需新依赖，先停下问协调者/用户。
