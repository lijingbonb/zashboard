# HANDOFF · 移动端页面（2026-12-29）

## 1. 当前总目标与验收标准

移动端在 390px、320px 下保持紧凑、对齐、可操作且页面无横向溢出。本轮已完成代理页展开策略组的节点卡片压缩：两列、每行 **52px**、间距 **6px**，切换节点与测速互不误触，延迟加载不改变滚动范围。下一步仅调整连接卡片内部排布，须与调整前同宽同高，保持完整策略链、原有展开箭头和点击行为。**连接卡新布局尚未动工。**

## 2. 已完成改动清单

**本轮代理页：仅改以下两个源码文件，未执行提交或推送。**

- `src/components/mobile-proxies/MobileProxyNodeCard.vue`：展开后节点卡从 **68px 缩至 52px**。`.zd-proxy-node-heading` 高度从 40px 改为 24px，第一行保留全宽名称和图标；将 `.zd-proxy-node-meta` 移到下方选择按钮左侧，与右侧独立 `.zd-proxy-node-latency` 并排。测速区最小宽 52px、高 26px；保留选中、禁用、加载状态及独立事件。
- `src/components/mobile-proxies/MobileProxyNodeBatch.vue`：`.zd-proxy-node-batch` 的 `grid-auto-rows` 从 68px 改成 52px，实际节点和 `.zd-proxy-node-placeholder` 共用行高。`MobileProxyNodeGrid.vue` 的两列分批加载逻辑及 6px 间距沿用原实现。
- 本轮独立预览 `dist/proxy-nodes-preview.html`（默认展开，`?width=320` 切换窄屏，`#closed` 从折叠态开始）；实测截图 `dist/proxy-nodes-390.png`、`dist/proxy-nodes-320.png`。

**前序移动端改动：用户指定的前序提交为 `2073448`。当前容器没有 `git` 命令，未独立核对该提交的逐文件范围；不要将本轮两个节点文件视作已经包含在该提交中。**

- `src/views/MobileProxiesPage.vue`：策略组总览到“全部 / URLTest”等筛选栏的可见间距为 6px。`src/views/MobileConnectionsPage.vue`：汇总卡到搜索框间距为 6px。
- `src/components/mobile-connections/MobileConnectionCard.vue`：`chains` 使用 `getConnectionDisplayValue`、`KEY.Chains`、`mode: 'table'`、`showFullProxyChain: true` 和 `proxyChainDirection`。保留全部链路、箭头、长名称换行和空链 DIRECT；正文 600、主机名 650。
- `src/views/MobileRulesPage.vue`：去掉三行独立标题，保留 `MobileFilterChips` 的无障碍名称、计数及全部筛选。卡片内边距 `5px 14px`，间距 4px，搜索框 36px，筛选按钮 32px，规则集更新按钮 32px。规则/规则集筛选卡分别为 156px / 120px。
- `src/components/mobile-rules/MobileRuleStrip.vue`、`MobileRuleCard.vue`、`MobileRuleProviderCard.vue`：规则和规则集共用两行紧凑横条，约 62px 高、间距 8px、正文 600，展开和更新、启停操作独立。
- `src/components/mobile-logs/MobileLogRow.vue`：正文、时间、序号、级别均为 700，单行约 57px，长正文换行。`src/views/MobileLogsPage.vue`：沿用页面滚动和虚拟列表，间距 8px；阅读旧日志保留锚点，“回到最新”对齐列表顶部。
- `test/mock-server.mjs` 支持 `ruleProviders`；`test/mobile-scroll.mjs` 增加间距、DNS 完整链路、日志字重和 320/390px 规则筛选卡高度上限（170/120px）、对齐与溢出断言。

## 3. 已运行验证与真实结果

本轮通过 `node /tmp/opencode/preview-nodes.cjs` 编译当前代理页、`PanelReveal`、节点网格、批次、卡片等实际 Vue 源码，以模拟节点数据生成独立预览。`node /tmp/opencode/verify-nodes.mjs` 通过项目 CDP 工具在真实 **Headless Chromium 158.0.8127.0** 下运行，移动端触摸模拟，DPR 2。以下均为 CSS 像素实测：

| 视口      | 节点宽 × 高 | 列数 / 间距 | 列表可视高度 | 首屏完整行数 | 横向溢出 |
| --------- | ----------- | ----------- | ------------ | ------------ | -------- |
| 390 × 844 | 168 × 52    | 2 / 6px     | 349px        | 6            | 无       |
| 320 × 640 | 133 × 52    | 2 / 6px     | 244px        | 4            | 无       |

- 两种宽度下样例协议截断数均为 0，长名称省略正常。点测速从 67ms 变为 107ms，选中节点不变；点名称、协议、子组图标可切换，测速值不被误改；收起再展开正常。74 个节点滚到底，补渲染前后列表高度均为 2140px，末项 `REJECT` 底部误差 0px，外层页面滚动量 0px。桌面预览内嵌宽度 390/320px 均复核为 52px 高。
- 本轮以下命令通过：
  - `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/node-card.tsbuildinfo`
  - `node node_modules/eslint/bin/eslint.js src/components/mobile-proxies/MobileProxyNodeBatch.vue src/components/mobile-proxies/MobileProxyNodeCard.vue`
  - `node node_modules/prettier/bin/prettier.cjs --check src/components/mobile-proxies/MobileProxyNodeBatch.vue src/components/mobile-proxies/MobileProxyNodeCard.vue`
- 前序用户真实 Chrome 复测通过：390px 和 320px 下代理、连接两处间距均 6px，`DNS → ALL 延迟最低 → 香港 01` 完整显示，日志四处字重均 700。规则和规则集筛选卡两种宽度下均为 156px / 120px，DomainSuffix 4 条 → 停用 2 条 → 规则集 12 条 → 切回仍 2 条；卡片左对齐、类型栏内横向滚动正常，页面无横向溢出。
- 前序 `node test/fixture.mjs`（36 组 / 72 节点 / 80 连接 / 180 日志）、`node --check test/mobile-scroll.mjs`、Vue 类型检查和改动文件 ESLint、Prettier 检查均通过。当前未跑完整生产构建及整套 `node test/mobile-scroll.mjs`；本轮真实 Chromium 数据来自节点独立预览。

## 4. 未完成事项与下一步第一条指令

**下一步第一条指令：阅读 `AGENTS.md`、`HANDOFF.md`，核对 `src/components/mobile-connections/MobileConnectionCard.vue` 当前模板、样式和数据字段，用同一组样例记录改动前的卡片尺寸，然后仅调整该卡片内部布局。**

1. 保持卡片整体宽度、高度、列表间距不变。左侧图标缩小并移到右上角，信息整体移到左边，`INNER TCP` 或 `EBPF TCP` 等网络类型放在右上角，与小图标协调排布。**展开箭头暂时不变**。下载量放右下角，进程名略向右移并加粗，使其更醒目。
2. 核对 `.zd-connection-avatar`、`.zd-connection-content`、`.zd-connection-title-row`、`.zd-connection-meta`、`.zd-connection-process`、`.zd-connection-traffic` 和 `.zd-connection-main::after`。当前 `downloadLabel` 表示下载速率，`totalLabel` 是下载与上传合计；下载量使用 `getConnectionDownload(connection)` 的累计值，避免把速率或合计误标成下载量。保留完整链路、详情打开和独立关闭操作。
3. 对比 390×844、320×640 同一数据调整前后的外框尺寸，覆盖两种网络类型、长主机名、长链、进程名与无进程、流量数值、按钮命中和横向溢出。运行针对性检查，用真实预览核对，停下汇报。连接卡新布局未实施、未验收。

## 5. 关键约束与已排雷结论

- 仅按用户要求修改目标组件。**不改无关页面、pnpm、锁文件、`package.json`、项目依赖**；不擅自清理用户文件、提交或推送。前序页面已通过，不重做；共享样式、`MobileVirtualList.vue`、连接页汇总与搜索间距保持原状。
- 连接列表当前 `estimate-size=80`、`gap=8`，卡片 `min-height: 80px`，独立关闭按钮 44×44px；估高不是实测高度。长链可换行，按相同样例对照外框，不要用固定高度裁掉链路。`src/assembly/connections.ts` 的 `getVisibleChains` 在 `mode: 'card'` 下会压成首尾两段；`src/helper/index.ts` 的 `getChainsStringFromConnection` 用空串拼接，不能代替已通过的完整显示逻辑。
- 节点卡片高度由批次网格控制，不能只改卡片内边距。规则页局部覆盖 chips 的负边距，保留全局样式；日志不要恢复内层固定高度滚动器。
- 环境曾缺 Linux Rolldown 原生绑定，Vite 报 `Cannot find native binding`。不要为此重装依赖或改锁文件。`dist/` 原有构建不能代表最新源码。前序 `dist/mobile-lists-390.html` 在本轮环境已不存在；临时脚本和预览跨环境可能失效，先核对是否存在。
- 本轮使用 `/tmp/opencode/preview-browser/` 的便携 Chromium、`/tmp/opencode/browser-fonts.conf`、`/tmp/opencode/preview-nodes.cjs` 和 `verify-nodes.mjs`；无系统安装，无项目依赖改动。直接 `--dump-dom` 曾超时，改用 `test/lib/chrome.mjs`、`test/lib/cdp.mjs`、`test/lib/ports.mjs` 实测成功。不要研究 apt 或扫描根目录。遵守 `AGENTS.md` 的隐私和交接要求。
