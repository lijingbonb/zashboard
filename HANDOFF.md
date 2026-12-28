# HANDOFF

> 2026-12-28：移动规则页、规则集和日志页收尾完成。已按用户要求使用现有静态预览，完成项目检查与页面滚动模拟。最终截图入口见第 4 节。

## 1. 当前总目标与验收标准

390px 下规则与规则集的控件卡、列表卡左边缘均为 x=16，chips 在卡内左右各内缩 14px，页面无横向溢出；日志使用页面滚动，控件卡约 160px，单行卡 56–58px、间隔 8px，长正文自然撑高，读旧日志时插入新记录不漂移，点击回到最新和手动滚回顶部都能恢复跟随。

## 2. 已完成改动清单

- `src/views/MobileRulesPage.vue`：保留 `.zd-rules-controls` 内的 scoped chips 覆盖，横向 margin/padding 为 0，由控件卡提供 14px 内边距。规则与规则集共用。
- `src/views/MobileLogsPage.vue`：`controlsRef.closest()` 定位本页 `.zd-dashboard-scroll`；`handleScroll` 和 `getLogListOffset` 使用同一页面容器，离开列表顶部 8px 后关闭跟随并显示跳转按钮。`scrollToLatest` 在阅读旧日志时对齐列表顶部；在顶部筛选时保留控件位置。`MobileVirtualList` 直接使用页面滚动，`estimate-size=57`、`gap=8`、`keep-position=!followLatest`。控件卡 padding 为 `7px 10px`。
- `src/components/mobile-logs/MobileLogRow.vue`：独立卡片 padding 为 `7px 10px 8px`，头部及局部级别标签最小高度 20px，正文间距 3px、行高 17px，保留 `pre-wrap` 和 `overflow-wrap: anywhere`。单行盒模型 `7 + 20 + 3 + 17 + 8 + 2 = 57px`。
- `test/mock-server.mjs`：`createMockServer` 支持可选的 `ruleProviders`，默认空对象，供 `/providers/rules` 返回。
- `test/mobile-scroll.mjs`：取出 CDP 的 `evaluateJson`，提供真实的规则集样本，按“规则视图切换”定位 tab，检查两视图各组 chips 的左右内缩、卡片对齐和横向溢出。日志覆盖 20px 头部与标签、57±1px 单行、8px 间距、长 DEBUG 正文换行、页面滚动、虚拟化、插入锚点、点击回到列表顶部（误差 ≤1px）、手动回到页顶后开关恢复且下一批序号增长。
- `/tmp/opencode/mobile-rules-logs-390.html`：在上一版静态预览上同步新尺寸，限制宽度 390px，加入三个可直接截图的 hash 入口。已清理旧预览文件名、临时验证脚本和 `rules-logs.tsbuildinfo`。

## 3. 已运行验证与真实结果

- `node test/fixture.mjs`：通过，36 组 / 72 节点 / 80 连接 / 180 日志。
- `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/rules-logs.tsbuildinfo`：通过。
- `node node_modules/prettier/bin/prettier.cjs --check src/views/MobileRulesPage.vue src/views/MobileLogsPage.vue src/components/mobile-logs/MobileLogRow.vue test/mobile-scroll.mjs test/mock-server.mjs`：通过。
- `node node_modules/eslint/bin/eslint.js src/views/MobileRulesPage.vue src/views/MobileLogsPage.vue src/components/mobile-logs/MobileLogRow.vue test/mobile-scroll.mjs test/mock-server.mjs`：通过。
- `node --check test/mobile-scroll.mjs`、`node --check test/mock-server.mjs`：均通过。另用本地 HTTP/WebSocket 检查了规则集响应与 INFO/DEBUG 日志分级，均通过。
- `node /tmp/opencode/check-page-logs.cjs`（临时脚本已清理）：使用 Vue 自定义渲染器加载实际 `MobileLogsPage`、`MobileVirtualList`、`MobileLogRow` 和 `assembly/logs.ts`，模拟 390×844 页面、254px 列表偏移、长短行及后端批次。初始 950 条，依次插入 20、30、17、21 条，总数为 970、1000、1000、1000，页面滚动量分别增加 1300、1950、1105、1365px；首条可见始终是 `#572`，偏移始终为 `-39px`。跳到列表首行、手动回到页顶后继续跟随、搜索与空态、暂停/继续、切换级别、清空和下载动作均通过模拟验证。
- 上一版 390px 静态预览由用户实测：规则与规则集左边缘为 x=16，日志页无横向溢出；旧控件卡 167px、旧单行 66px。最终版已用 PostCSS 对照源码和预览的关键样式，盒模型推算控件卡 159px、单行 57px，三个预览入口切换脚本均通过。新尺寸尚无浏览器实测，未执行完整 CDP 回归。

## 4. 未完成事项与下一步第一条指令

本轮指定检查已完成。复测时用 390×844 视口打开下列静态预览，直接入口会隐藏预览切换栏；去掉 hash 可手动切换三页。

- 日志：`file:///tmp/opencode/mobile-rules-logs-390.html#logs`（前两条为短行，第三条为长域名）
- 规则：`file:///tmp/opencode/mobile-rules-logs-390.html#rules`
- 规则集：`file:///tmp/opencode/mobile-rules-logs-390.html#providers`

如后续需要在已有完整构建及浏览器环境验收真实应用，使用最新源码构建后再运行 `node test/mobile-scroll.mjs`。静态预览只用于核对布局。

## 5. 关键约束与已排雷结论

- 遵守用户要求：不再查找浏览器、不扫描根目录、不安装依赖，不改代理页、连接页、PNPM、锁文件或 `package.json`。已对照 Git 索引确认 `src/`、`test/` 中的差异仅为上述五个源码和测试文件。
- 保持全局 `.zd-mobile-chip-scroll` 的页面级负边距及全局 `.zd-mobile-pill` 的 24px 最小高度；日志标签用局部样式覆盖。共享 `MobileVirtualList.vue` 无需改动。
- 点击“回到最新”对齐 `.zd-logs-list`，不能用页面 `scrollTop === 0` 判断。手动滚回页面最上方是另一条验证路径。不要恢复固定高度的内层日志滚动器。
- 前序 Vite 构建缺少 Linux Rolldown 绑定（`Error: Cannot find native binding`）；本轮按要求使用静态预览和模拟验证，未将旧 `dist/` 当作最终产物。
