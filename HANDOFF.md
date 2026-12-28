# HANDOFF

> 2026-12-28 连接页压缩收尾完成。总览为 76px、单卡为 80px、关闭热区为 44 × 44px；规则列已明确保留 60% 宽度，用户核对的 390px 预览中长文本、流量和 350px 详情弹层均无横向溢出。代理页本轮未改动。

## 1. 当前总目标与验收标准

移动连接页在 390px 下提高首屏信息密度，同时保留连接数据、搜索、TCP/UDP/QUIC 筛选、加载更多、整卡详情、关闭连接和详情内关闭；总览与单卡不溢出，虚拟列表无空白、重叠或跳动。

## 2. 已完成改动清单

- `src/components/mobile-connections/MobileConnectionsSummary.vue`
  - 移除大装饰图标、34px 数字、两块速度子卡和流量比例条。
  - 改为紧凑指标条：活跃连接数一列，下载/上传两列，实时与本次累计各一行。
  - 保留实时下载、实时上传、本次累计下载和本次累计上传。
- `src/components/mobile-connections/MobileConnectionCard.vue`
  - 卡片设为 80px 最小高度，头像从 38px 缩为 28px，上下内边距收紧。
  - 保留 host、协议、链路、规则、进程、实时下载、实时上传和累计流量。
  - 按 host+协议、链路、规则+进程、流量四行排版；长文本省略，流量使用固定下载/上传列和可省略累计列。
  - 规则列 `flex-basis/max-width: 60%`；有进程时进程列最多占 `calc(40% - 6px)`，无进程时规则列恢复占满。
  - 关闭按钮仍为 44 × 44px，独立于整卡主按钮并保留 pending 禁用态。
- `src/views/MobileConnectionsPage.vue`
  - 删除 chips 下方重复的“活跃会话”标题及计数。
  - 搜索框与筛选 chips 间距收紧，列表前间距收紧。
  - `MobileVirtualList` 从 `estimate-size=115/gap=10` 同步为 `estimate-size=80/gap=8`。
  - 搜索、筛选、加载更多、详情、关闭权限和失败处理逻辑未改动。
- `test/mobile-scroll.mjs`
  - 连接页断言改为检查加载到 96 条时仍显示“还有 204 条”。
  - 增加总览/卡片/关闭热区的 390px 尺寸断言，确认重复 section label 已删除。
  - 增加搜索输入与清空、UDP 空状态、恢复全部、详情弹层宽度和横向溢出断言。
  - 增加无进程分支断言：移除 process `span` 后，规则元素命中 `:first-child:last-child`、`max-width` 恢复为 `none` 且宽度占满 meta 行。
- `/tmp/opencode/mobile-connections-preview.html` 和 `/tmp/opencode/mobile-connections.tsbuildinfo`：已清理。

## 3. 已运行验证与真实结果

- `node test/fixture.mjs`：通过，36 组 / 72 节点 / 80 连接 / 180 日志。
- `node --check test/mobile-scroll.mjs`：通过；包含无进程规则列验证。
- `node node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.app.json --tsBuildInfoFile /tmp/opencode/mobile-connections.tsbuildinfo`：通过；生成的 tsbuildinfo 已删除。
- `node node_modules/prettier/bin/prettier.cjs --check src/components/mobile-connections/MobileConnectionsSummary.vue src/components/mobile-connections/MobileConnectionCard.vue src/views/MobileConnectionsPage.vue test/mobile-scroll.mjs`：通过。
- 前一轮 `eslint` 和 `node --check test/mobile-scroll.mjs`：通过。
- 用户已核对 390px 预览：总览 76px、单卡 80px、关闭热区 44 × 44px，长域名/规则/流量无横向溢出，详情弹层 350px 正常。该预览已在收尾时删除。
- `node node_modules/vite/bin/vite.js build`：仍受环境阻断，原样摘要为 `Error: Cannot find native binding`，缺少 `@rolldown/binding-linux-x64-gnu`，随后尝试 `@rolldown/binding-wasm32-wasi` 也失败。未安装依赖、未修改锁文件或 `package.json`。
- 新源码对应的 `node test/mobile-scroll.mjs` 未运行：当前无法生成新构建产物，且前序环境报告 `spawn google-chrome-stable ENOENT` / `spawn chromium ENOENT`。没有用旧 `dist` 作为本轮源码验收结果。

## 4. 未完成事项与下一步第一条指令

1. 若需要完整浏览器回归，构建环境恢复后运行：`node node_modules/vite/bin/vite.js build`。
2. 构建成功且已有浏览器可用后运行：`node test/mobile-scroll.mjs`；重点确认规则/进程长文本在真实字体下仍保持规则至少 60%。
3. 若实际渲染与 CSS 计算有差异，仅调整连接页局部样式或 `estimate-size/gap`，然后重复类型检查和移动滚动回归。

## 5. 关键约束与已排雷结论

- 仅改移动连接页和直接相关的移动滚动验证；代理页及其历史验收改动禁止改动。
- 不删关键连接信息；搜索、类型筛选、加载更多、整卡详情、关闭连接、权限判断、关闭中禁用、失败处理、空状态和详情内关闭必须保留。
- 关闭按钮保持至少 44 × 44px，点击不能触发整卡详情；规则列保留至少 60% 的可用宽度。
- 不操作 pnpm、依赖、锁文件、`package.json`，不安装 Chromium、Playwright 或其他依赖；不重建或使用旧 `dist` 证明新源码通过。
- 连接页不再渲染 `.zd-mobile-section-label`；日志页仍使用自己的同名标题，滚动脚本中的日志断言不能删除。
- 共享 `MobileVirtualList.vue`、共享移动样式和代理页没有改动；连接页通过局部 80/8 参数同步虚拟列表与卡片实际尺寸。
