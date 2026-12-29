# HANDOFF · 移动端页面（2026-12-29）

## 1. 当前总目标与验收标准

**连接列表三行横条已完成，用户已核对 390px 和 320px 的最终长链预览并验收通过。当前状态：等待新任务。**

仅参考 `/tmp/opencode/reference-connection.png` 的列表横条结构、图标、颜色和字重。普通横条与长链横条实测均为 **80px** 高，策略链单行省略，实时下载和圆形关闭按钮固定在右侧，无横向溢出。保留原有顶部栏、汇总卡、搜索和筛选。

## 2. 已完成改动清单

**本轮最终版：`src/components/mobile-connections/MobileConnectionCard.vue`**

1. 第一行：左侧主机名过长省略，右侧 `KEY.ConnectTime` 显示相对时间。主机名字重 750，其余文字 700。
2. 第二行：左侧网络类型与协议，右侧为累计下载 `KEY.Download`、累计上传 `KEY.Upload`，分别用绿色下行、蓝色上行托盘箭头。
3. 第三行：`.zd-connection-route` 使用单行弹性布局。左侧 `.zd-connection-chain` 保留 `ProxyIcon`、名称及 `ArrowRightCircleIcon` 的顺序，超长显示省略号。`chainLabel` 保留完整链路，空链显示 `DIRECT`，可点开详情查看全文。右侧 `.zd-connection-speeds` 仅显示绿色下箭头和实时下载 `KEY.DlSpeed`；最右是圆形 `XMarkIcon`，独立关闭按钮 `.zd-connection-close` 为 44×44px，保留 `canClose`、`pending` 和防重复点击行为。

**当前文件状态**

- 本轮项目内改动为上述组件和 `HANDOFF.md`；本次交接收尾仅更新 `HANDOFF.md`。未修改 `src/views/MobileConnectionsPage.vue`、其他页面、共享样式、虚拟列表、测试文件、pnpm、锁文件或项目依赖。预览脚本和截图位于项目外的 `/tmp/opencode/`。
- 本轮未执行暂存、提交或推送。`.git/HEAD` 指向 `main`，交接时本地 `refs/heads/main` 为 `8c9e404`。环境执行 `git status --short --branch` 报 `git: command not found`，无法核实整个工作树及暂存区状态。`bfa7f22` 是用户此前确认已推送的上一版连接页提交。

**以下为前序历史记录，旧连接卡布局已由本轮三行版取代。**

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

**本轮连接页最终版：真实浏览器预览和针对性检查均通过。** `/tmp/opencode/preview-connection.cjs` 使用项目 Vue 编译器、实际连接页组件和模拟数据生成独立预览。`/tmp/opencode/verify-connection.mjs` 通过项目 CDP 工具驱动 Headless Chromium 158.0.8127.0，启用移动端触摸模拟，DPR 2。以下尺寸均为 CSS 像素。

| 视口      | 普通横条 | 长链横条 | 列表间距 | 横向溢出 / 控件重叠 |
| --------- | -------- | -------- | -------- | ------------------- |
| 390 × 844 | 358 × 80 | 358 × 80 | 8px      | 无 / 无             |
| 320 × 640 | 296 × 80 | 296 × 80 | 8px      | 无 / 无             |

- 两个视口各 6 条样例均为三行，每行 20px。长链样例在 390px 下内容宽 680px、可用 226px，在 320px 下内容宽 645px、可用 173px，均单行省略，分隔箭头未换行。各样例下载速率右边缘与关闭图标位置一致。汇总卡到搜索框仍为 6px。
- 已验证长主机名省略、空链、链路正反向、图标、累计上下行和实时下载数值、完整链路详情、独立关闭及等待态、无关闭权限、深色模式、搜索和筛选。
- 用户验收的最终长链截图：`/tmp/opencode/connection-compact-list-390.png`、`/tmp/opencode/connection-compact-list-320.png`。含顶部栏的整页截图：`/tmp/opencode/connection-compact-390.png`、`/tmp/opencode/connection-compact-320.png`。不带 `compact` 的截图属于中间版本。

**本轮通过的命令**（在 `/workspace` 执行）：

```sh
node /tmp/opencode/verify-connection.mjs
node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/mobile-connection.tsbuildinfo
node node_modules/eslint/bin/eslint.js src/components/mobile-connections/MobileConnectionCard.vue
node node_modules/prettier/bin/prettier.cjs --check src/components/mobile-connections/MobileConnectionCard.vue
node node_modules/prettier/bin/prettier.cjs --check HANDOFF.md
```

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

**等待新任务。** 本轮已验收，无待办。新会话先读取此文件，等待用户给出新的具体指令；不重复改动或复测已验收的 UI。

## 5. 关键约束与已排雷结论

- 仅按用户要求修改目标组件。**不改无关页面、pnpm、锁文件、`package.json`、项目依赖**；不擅自清理用户文件、提交或推送。前序页面已通过，不重做；共享样式、`MobileVirtualList.vue`、连接页汇总与搜索间距保持原状。
- 连接列表 `estimate-size=80`、`gap=8`。最终验收以**策略链单行省略、第三行仅实时下载**为准，旧版长链换行和中间版实时上传均已取消。`displayOptions` 使用 `mode: 'table'`、`showFullProxyChain: true` 和 `proxyChainDirection`；`mode: 'card'` 会丢失中间节点。仅在列表中做视觉省略，保留完整数据。
- 节点卡片高度由批次网格控制，不能只改卡片内边距。规则页局部覆盖 chips 的负边距，保留全局样式；日志不要恢复内层固定高度滚动器。
- 本轮 Vite 因缺 Linux Rolldown 原生绑定报 `Cannot find native binding`，故用 Vue 源码独立预览和 `/tmp/opencode/preview-browser/` 的便携 Chromium 验证，未运行整站构建或全套 `test/mobile-scroll.mjs`。该测试仍含旧规则、进程和合计字段断言。不要为此重装依赖或改锁文件；原有 `dist/` 不能代表最新源码，临时脚本和预览跨环境可能失效。
