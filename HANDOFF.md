# HANDOFF · 移动端页面（2026-12-29）

## 1. 当前总目标与验收标准

**当前任务：仅将移动端连接列表横条按 `/tmp/opencode/reference-connection.png` 的三行模板重排，顶栏不用抄。业务代码未开始修改。** 还原横条的图标、颜色、文字粗细和信息位置，保持紧凑，长内容不溢出。保留现有顶部栏、汇总卡、搜索和筛选。完成后用真实浏览器在 390px、320px 下核对并停下汇报。

**已验收基线：** 代理页展开节点卡压缩（68px → 52px）和上一版连接卡内部布局重排均已完成并验收。用户确认连接页提交 `bfa7f22` 已推送到 `main`。以下历史验收记录对应这一基线，不代表新三行模板已实现。

## 2. 已完成改动清单

**本次三行模板：仅核对现状，项目内只更新了 `HANDOFF.md`。**

- 已确认参考图 `/tmp/opencode/reference-connection.png` 可读取，尺寸 1080×2400。项目外仅创建了 `/tmp/opencode/portable.cjs`、`/tmp/opencode/pixels.cjs` 和 `/tmp/opencode/browser-fonts.conf`，脚本未运行，未恢复浏览器或预览环境。
- 目标组件 `src/components/mobile-connections/MobileConnectionCard.vue` 目前仍是上一版四行布局：主机名与右上角地球图标、网络标签；完整策略链；规则与进程名；下载和上传速率、上下行合计及累计下载。`.zd-connection-main::after` 是展开箭头，`.zd-connection-close` 是独立的 44×44px 关闭按钮，支持 `canClose` 和 `pending`。
- `src/views/MobileConnectionsPage.vue` 负责顶部栏、汇总、搜索、筛选、虚拟列表及详情和关闭事件。`src/components/connections/ConnectionCard.tsx` 已有相似的三行字段及图标可供对照：累计量使用托盘上下箭头，实时速率使用普通上下箭头，关闭使用 `XMarkIcon`。最终视觉以参考图横条为准。
- 已核对 `src/assembly/connections.ts`：`getConnectionDisplayValue` 的 `KEY.ConnectTime` 通过 `fromNow(accessor.start(connection))` 显示相对时间；`KEY.Chains` 沿用 `mode: 'table'`、`showFullProxyChain: true` 和 `proxyChainDirection`。`src/helper/index.ts` 的 `getConnectionDownload`、`getConnectionUpload` 分别返回累计下载、上传，`connection.downloadSpeed`、`connection.uploadSpeed` 才是实时速率。Clash 和 dae 的 `networkType` 均返回以 `|` 分隔的类型与协议。

**代理页：展开节点卡（已验收）**

- `src/components/mobile-proxies/MobileProxyNodeCard.vue`：展开后节点卡从 **68px 缩至 52px**。`.zd-proxy-node-heading` 高度从 40px 改为 24px，第一行保留全宽名称和图标；将 `.zd-proxy-node-meta` 移到下方选择按钮左侧，与右侧独立 `.zd-proxy-node-latency` 并排。测速区最小宽 52px、高 26px；保留选中、禁用、加载状态及独立事件。
- `src/components/mobile-proxies/MobileProxyNodeBatch.vue`：`.zd-proxy-node-batch` 的 `grid-auto-rows` 从 68px 改成 52px，实际节点和 `.zd-proxy-node-placeholder` 共用行高。`MobileProxyNodeGrid.vue` 的两列分批加载逻辑及 6px 间距沿用原实现。
- 本轮独立预览 `dist/proxy-nodes-preview.html`（默认展开，`?width=320` 切换窄屏，`#closed` 从折叠态开始）；实测截图 `dist/proxy-nodes-390.png`、`dist/proxy-nodes-320.png`。

**连接页：上一版卡片内部布局（已验收，提交 `bfa7f22`）**

- `src/components/mobile-connections/MobileConnectionCard.vue`：主机名、策略链和规则左对齐，12px 图标与网络类型合并到右上角。进程名略向右移，字重从 600 提至 700。展开箭头和独立关闭按钮的位置保持不变。
- 右下角的 `downloadLabel` 显示 `getConnectionDownload(connection)` 返回的累计下载量；底行左侧保留下载速率、上传速率和上下行合计。

**前序移动端改动（前序提交 `2073448`）**

- `src/views/MobileProxiesPage.vue`：策略组总览到“全部 / URLTest”等筛选栏的可见间距为 6px。`src/views/MobileConnectionsPage.vue`：汇总卡到搜索框间距为 6px。
- `src/components/mobile-connections/MobileConnectionCard.vue`：`chains` 使用 `getConnectionDisplayValue`、`KEY.Chains`、`mode: 'table'`、`showFullProxyChain: true` 和 `proxyChainDirection`。保留全部链路、箭头、长名称换行和空链 DIRECT；正文 600、主机名 650。
- `src/views/MobileRulesPage.vue`：去掉三行独立标题，保留 `MobileFilterChips` 的无障碍名称、计数及全部筛选。卡片内边距 `5px 14px`，间距 4px，搜索框 36px，筛选按钮 32px，规则集更新按钮 32px。规则/规则集筛选卡分别为 156px / 120px。
- `src/components/mobile-rules/MobileRuleStrip.vue`、`MobileRuleCard.vue`、`MobileRuleProviderCard.vue`：规则和规则集共用两行紧凑横条，约 62px 高、间距 8px、正文 600，展开和更新、启停操作独立。
- `src/components/mobile-logs/MobileLogRow.vue`：正文、时间、序号、级别均为 700，单行约 57px，长正文换行。`src/views/MobileLogsPage.vue`：沿用页面滚动和虚拟列表，间距 8px；阅读旧日志保留锚点，“回到最新”对齐列表顶部。
- `test/mock-server.mjs` 支持 `ruleProviders`；`test/mobile-scroll.mjs` 增加间距、DNS 完整链路、日志字重和 320/390px 规则筛选卡高度上限（170/120px）、对齐与溢出断言。

## 3. 已运行验证与真实结果

**本次仅核对参考图、源码和环境。** 未改业务代码，未运行编译、类型检查、ESLint、Prettier 或三行模板预览。当前环境未找到系统 Chromium，上一轮临时浏览器和连接预览脚本已不在 `/tmp/opencode/`。按用户要求在此交接，不继续恢复环境。

**以下为历史验证结果。**

代理页和连接页均使用实际 Vue 源码与模拟数据生成独立预览，通过项目 CDP 工具在 **Headless Chromium 158.0.8127.0** 下实测，启用移动端触摸模拟，DPR 2。以下尺寸均为 CSS 像素。

**连接页**

- 通过 `/tmp/opencode/preview-connection.cjs` 和 `/tmp/opencode/verify-connection.mjs` 对比同一组数据。390×844 下普通卡改前、改后均为 358×80px，320×640 下均为 296×80px；长链样例的 93px、107px 高度也均与改前一致，列表间距仍为 8px。
- 用户已核对两种宽度的 Chromium 截图。INNER、EBPF 网络类型及图标、累计下载量和进程名位置符合预期。长主机名按需省略，策略链完整换行，无横向溢出。展开箭头位置、详情打开、44×44px 独立关闭按钮及无关闭按钮场景均已验证。
- Vue 类型检查、ESLint、`node --check test/mobile-scroll.mjs`、`git diff --check` 及 Prettier 检查均通过。

**代理页**（`/tmp/opencode/preview-nodes.cjs`、`/tmp/opencode/verify-nodes.mjs`）

| 视口      | 节点宽 × 高 | 列数 / 间距 | 列表可视高度 | 首屏完整行数 | 横向溢出 |
| --------- | ----------- | ----------- | ------------ | ------------ | -------- |
| 390 × 844 | 168 × 52    | 2 / 6px     | 349px        | 6            | 无       |
| 320 × 640 | 133 × 52    | 2 / 6px     | 244px        | 4            | 无       |

- 两种宽度下样例协议截断数均为 0，长名称省略正常。点测速从 67ms 变为 107ms，选中节点不变；点名称、协议、子组图标可切换，测速值不被误改；收起再展开正常。74 个节点滚到底，补渲染前后列表高度均为 2140px，末项 `REJECT` 底部误差 0px，外层页面滚动量 0px。桌面预览内嵌宽度 390/320px 均复核为 52px 高。
- 代理页以下命令通过：
  - `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/node-card.tsbuildinfo`
  - `node node_modules/eslint/bin/eslint.js src/components/mobile-proxies/MobileProxyNodeBatch.vue src/components/mobile-proxies/MobileProxyNodeCard.vue`
  - `node node_modules/prettier/bin/prettier.cjs --check src/components/mobile-proxies/MobileProxyNodeBatch.vue src/components/mobile-proxies/MobileProxyNodeCard.vue`

**前序验证**

- 用户真实 Chrome 复测通过：390px 和 320px 下代理、连接两处间距均 6px，`DNS → ALL 延迟最低 → 香港 01` 完整显示，日志四处字重均 700。规则和规则集筛选卡两种宽度下均为 156px / 120px，DomainSuffix 4 条 → 停用 2 条 → 规则集 12 条 → 切回仍 2 条；卡片左对齐、类型栏内横向滚动正常，页面无横向溢出。
- `node test/fixture.mjs`（36 组 / 72 节点 / 80 连接 / 180 日志）、`node --check test/mobile-scroll.mjs`、Vue 类型检查和改动文件 ESLint、Prettier 检查均通过。

## 4. 未完成事项与下一步第一条指令

**下一步第一条指令：读取 `/tmp/opencode/reference-connection.png`，只参考连接列表横条，在 `src/components/mobile-connections/MobileConnectionCard.vue` 内按下列三行重排。不要照搬截图顶部工具栏。**

1. 第一行：左侧主机名，右侧时间。第二行：左侧网络类型，右侧分别显示累计下载和累计上传。第三行：左侧策略链，右侧显示实时下载和上传速率，关闭按钮在最右。
2. 按参考图核对图标、颜色、文字粗细和间距。长主机名、长策略链和大流量数值不能挤压右侧控件或造成横向溢出。保留详情打开、独立关闭和等待状态。若新环境中参考图缺失，先请用户重新提供原图。
3. 完成后在 390×844、320×640 下用真实浏览器预览，与参考图对照横条，核对长内容、空链、流量数值和按钮命中；运行针对性检查后停下汇报。

## 5. 关键约束与已排雷结论

- 仅按用户要求修改目标组件。**不改无关页面、pnpm、锁文件、`package.json`、项目依赖**；不擅自清理用户文件、提交或推送。前序页面已通过，不重做；共享样式、`MobileVirtualList.vue`、连接页汇总与搜索间距保持原状。
- 连接列表当前 `estimate-size=80`、`gap=8`，卡片 `min-height: 80px`，独立关闭按钮 44×44px；估高不是实测高度。长链可换行，按相同样例对照外框，不要用固定高度裁掉链路。`src/assembly/connections.ts` 的 `getVisibleChains` 在 `mode: 'card'` 下会压成首尾两段；`src/helper/index.ts` 的 `getChainsStringFromConnection` 用空串拼接，不能代替已通过的完整显示逻辑。
- 节点卡片高度由批次网格控制，不能只改卡片内边距。规则页局部覆盖 chips 的负边距，保留全局样式；日志不要恢复内层固定高度滚动器。
- 环境曾缺 Linux Rolldown 原生绑定，Vite 报 `Cannot find native binding`。不要为此重装依赖或改锁文件。`dist/` 原有构建不能代表最新源码。前序 `dist/mobile-lists-390.html` 在本轮环境已不存在；临时脚本和预览跨环境可能失效，先核对是否存在。
- 历史预览曾使用 `/tmp/opencode/preview-browser/` 的便携 Chromium。直接 `--dump-dom` 曾超时，改用 `test/lib/chrome.mjs`、`test/lib/cdp.mjs`、`test/lib/ports.mjs` 实测成功。不要研究 apt 或扫描根目录。遵守 `AGENTS.md` 的隐私和交接要求。
