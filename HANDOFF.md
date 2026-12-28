# HANDOFF

> 2026-12-28 追加收尾：规则和规则集均已改为紧凑横条，连接、规则、日志的数据正文统一加粗。四视图静态预览见第 4 节。

## 1. 当前总目标与验收标准

390px 下规则和规则集用约 62px 高的两行横条，间距 8px，保留 x=16 对齐、卡内 14px 内缩、页面滚动和虚拟化；三页数据正文统一为 600 字重，日志保持单行约 57px，长正文自然撑高，读旧日志不漂移。

## 2. 已完成改动清单

- `src/components/mobile-rules/MobileRuleStrip.vue`：新增共享横条；正文与右侧操作并排，正文按钮用 `aria-expanded` 控制截断或完整换行。两行信息用 600 字重，正文最小高度 44px，上下各 8px 和 1px 边框。
- `src/components/mobile-rules/MobileRuleCard.vue`、`MobileRuleProviderCard.vue`：匹配值与出站策略、规则集名称与数量分别横排，下行显示序号、类型与统计或来源及更新时间。启停和更新独立操作。
- `src/views/MobileRulesPage.vue`：两处 `MobileVirtualList` 估高 62、gap 8，保留 `.zd-rules-controls` 局部 chips 对齐。
- `src/components/mobile-connections/MobileConnectionCard.vue`：`.zd-connection-content` 设为 600，覆盖链路、匹配规则、进程、速率和流量，主机名 650。`src/components/mobile-logs/MobileLogRow.vue` 的正文与时间设为 600。
- `src/views/MobileLogsPage.vue`：`controlsRef.closest()` 定位本页 `.zd-dashboard-scroll`；`handleScroll` 和 `getLogListOffset` 使用同一页面容器，离开列表顶部 8px 后关闭跟随并显示跳转按钮。`scrollToLatest` 在阅读旧日志时对齐列表顶部；在顶部筛选时保留控件位置。`MobileVirtualList` 直接使用页面滚动，`estimate-size=57`、`gap=8`、`keep-position=!followLatest`。控件卡 padding 为 `7px 10px`。
- `src/components/mobile-logs/MobileLogRow.vue`：独立卡片 padding 为 `7px 10px 8px`，头部及局部级别标签最小高度 20px，正文间距 3px、行高 17px，保留 `pre-wrap` 和 `overflow-wrap: anywhere`。单行盒模型 `7 + 20 + 3 + 17 + 8 + 2 = 57px`。
- `test/mock-server.mjs`：`createMockServer` 支持可选的 `ruleProviders`，默认空对象，供 `/providers/rules` 返回。
- `test/mobile-scroll.mjs`：取出 CDP 的 `evaluateJson`，提供真实的规则集样本，按“规则视图切换”定位 tab，检查两视图各组 chips 的左右内缩、卡片对齐和横向溢出。日志覆盖 20px 头部与标签、57±1px 单行、8px 间距、长 DEBUG 正文换行、页面滚动、虚拟化、插入锚点、点击回到列表顶部（误差 ≤1px）、手动回到页顶后开关恢复且下一批序号增长。
- `test/mobile-scroll.mjs` 追加 24 个规则集、长名称、Inline 来源、可更新规则样本，检查两视图紧凑高度、间距、展开后相邻项位置、滚动到底和三页数据正文字重。

## 3. 已运行验证与真实结果

- 本轮 `node test/fixture.mjs`、`node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/mobile-strips.tsbuildinfo`、`node --check test/mobile-scroll.mjs` 均通过。Prettier `--check`、ESLint 对本轮 6 个 Vue 文件及滚动脚本通过。
- 用实际 Vue 组件和样例数据生成 390px 四视图，每种 12 条。SSR 检查通过：两种规则视图各 12 个可展开正文，Inline 不显示更新，双操作规则正常渲染。Vue 自定义渲染测试通过：正文展开和收起不会触发更新/启停，操作按钮各发出一次对应事件。PostCSS 核对横条盒模型 62px、正文 600、页面滚动和 chips 样式。未做浏览器像素实测。以下为上轮验证记录：
- `node test/fixture.mjs`：通过，36 组 / 72 节点 / 80 连接 / 180 日志。
- `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/rules-logs.tsbuildinfo`：通过。
- `node node_modules/prettier/bin/prettier.cjs --check src/views/MobileRulesPage.vue src/views/MobileLogsPage.vue src/components/mobile-logs/MobileLogRow.vue test/mobile-scroll.mjs test/mock-server.mjs`：通过。
- `node node_modules/eslint/bin/eslint.js src/views/MobileRulesPage.vue src/views/MobileLogsPage.vue src/components/mobile-logs/MobileLogRow.vue test/mobile-scroll.mjs test/mock-server.mjs`：通过。
- `node --check test/mobile-scroll.mjs`、`node --check test/mock-server.mjs`：均通过。另用本地 HTTP/WebSocket 检查了规则集响应与 INFO/DEBUG 日志分级，均通过。
- `node /tmp/opencode/check-page-logs.cjs`（临时脚本已清理）：使用 Vue 自定义渲染器加载实际 `MobileLogsPage`、`MobileVirtualList`、`MobileLogRow` 和 `assembly/logs.ts`，模拟 390×844 页面、254px 列表偏移、长短行及后端批次。初始 950 条，依次插入 20、30、17、21 条，总数为 970、1000、1000、1000，页面滚动量分别增加 1300、1950、1105、1365px；首条可见始终是 `#572`，偏移始终为 `-39px`。跳到列表首行、手动回到页顶后继续跟随、搜索与空态、暂停/继续、切换级别、清空和下载动作均通过模拟验证。
- 上一版 390px 静态预览由用户实测：规则与规则集左边缘为 x=16，日志页无横向溢出；旧控件卡 167px、旧单行 66px。最终版已用 PostCSS 对照源码和预览的关键样式，盒模型推算控件卡 159px、单行 57px，三个预览入口切换脚本均通过。新尺寸尚无浏览器实测，未执行完整 CDP 回归。

## 4. 未完成事项与下一步第一条指令

本轮指定检查已完成。上轮 `/tmp` 预览已失效，本轮独立预览位于 `dist/mobile-lists-390.html`（下次完整构建可能清空 dist）。预览使用实际组件模板和局部 CSS，模拟数据及列表容器，可点正文切换展开/收起。截图入口：

- 规则：`file:///workspace/dist/mobile-lists-390.html#rules`
- 规则集：`file:///workspace/dist/mobile-lists-390.html#providers`
- 连接：`file:///workspace/dist/mobile-lists-390.html#connections`
- 日志：`file:///workspace/dist/mobile-lists-390.html#logs`

如后续需要在已有完整构建及浏览器环境验收真实应用，使用最新源码构建后再运行 `node test/mobile-scroll.mjs`。静态预览只用于核对布局。

## 5. 关键约束与已排雷结论

- 最新用户要求包含连接卡正文字重。保持现有筛选对齐和整页滚动，不查找浏览器、不扫描根目录，不改代理页、PNPM、锁文件、依赖或 `package.json`。
- 保持全局 `.zd-mobile-chip-scroll` 的页面级负边距及全局 `.zd-mobile-pill` 的 24px 最小高度；日志标签用局部样式覆盖。共享 `MobileVirtualList.vue` 无需改动。
- 点击“回到最新”对齐 `.zd-logs-list`，不能用页面 `scrollTop === 0` 判断。手动滚回页面最上方是另一条验证路径。不要恢复固定高度的内层日志滚动器。
- 前序 Vite 构建缺少 Linux Rolldown 绑定（`Error: Cannot find native binding`）；本轮按要求使用静态预览和模拟验证，未将旧 `dist/` 当作最终产物。
