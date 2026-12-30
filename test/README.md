# test —— 手机端性能与行为回归脚本

使用本地模拟后端和 headless Chrome 的手机视口检查自动登录、页面滚动和高负载下的交互。

不需要装任何额外依赖,Node 22+ 自带 WebSocket,Chrome 用系统里已有的那个
(找不到就用 `CHROME_BIN=/path/to/chrome` 指一下)。

## 用之前

脚本跑的是构建产物,先构建:

```bash
pnpm build
```

## 移动端滚动：`pnpm test:mobile`

```bash
pnpm build
node test/mobile-scroll.mjs          # 移动路由回跳、触摸滚动、连接焦点、长规则和满缓冲日志锚点
node test/mobile-scroll.mjs --bench  # 同时测代理、节点浮层、连接、规则和日志
node test/mobile-scroll.mjs --bench-panel  # 单独测大策略组首次快滑
```

使用本地 mock：150 个策略组、60 个节点、300 条连接（加载到 96 条）、600 条长短混合规则，日志每 25 ms 一条，等满 1000 条再测。`--bench` 使用 390×844、DPR 2、CPU 4 倍降速；每帧滚动 50 px，采样 120 个 `requestAnimationFrame` 间隔，输出三次的 P95、最大间隔和超过 25 ms 的次数各自的中位数。可用 `--dist <目录>` 选择另一份构建产物。请在同一环境串行比较，结果不代表真机 FPS。

`--bench-panel` 使用相同视口和 CPU 降速，改为 150 组、每组 400 个节点加 DIRECT 和 REJECT。每轮重新展开浮层，动画结束后每帧滚动 100 px 直到末尾，取三轮中位数，避免复用已挂载的节点掩盖首轮耗时。检查占位块是否进入可视区、滚动高度、末节点、已挂载数量和外页滚动位置。

## 后端自动连接：`pnpm test:setup`

构建后运行，检查设置页的 URL 参数登录、同源自动登录、`127.0.0.1:9090` 自动登录，以及它们之间的优先级。

```bash
pnpm build
pnpm test:setup
```

脚本起两个假服务：一个同时提供构建产物和同源 API，另一个通过 Chrome 的 `--host-resolver-rules` 接管 `127.0.0.1:9090`。每个场景可以单独控制两边 `/version` 的响应（正常、要求 secret、401、HTML、缺少版本字段的 JSON、连接断开、延迟），所以不会碰到本机真实运行的内核。

覆盖的场景按分组输出：

- **URL 参数**：search 或 hash 里的 `hostname` 优先于同源和 127.0.0.1；`secret`、`label`、`disable*` 写进保存的后端；地址不可达或 secret 错误时停在设置页；与已保存后端相同时直接切换过去。
- **URL 形态**：search 在 `#/setup`、`#/mobile-proxies` 前面，hash query 挂在 `#/mobile-proxies`、`#/` 上，路径带 `index.html`，参数分散在 search 和 hash 两边（hash 优先）。登录后回到目标手机页面，默认进入手机首页。
- **同源**：自动登录，同时可用时优先于 127.0.0.1；读取 `secret` 等参数；地址固定为页面自身的协议、主机和端口，`protocol`、`port` 参数不改变它；返回 401 时保留同源地址和已填的 secret，不回退。
- **127.0.0.1:9090**：同源断开、返回 HTML 或无效 JSON 时自动登录；返回 401 或都不可用时停在默认表单。
- **已保存后端**：有活动后端时直接进入，不做任何探测；有后端但没有活动后端时不自动登录。
- **手动编辑**：探测过程中修改表单会取消自动登录，保留用户输入。

每个场景通过后打印一行 `✓`；断言失败时以非零退出码结束。

## 临时数据回归：`npm run test:fixture`

不用 Chrome，直接启动假后端并检查外部 JSON 是否真的生成了预期数据、组和连接链是否一致：

```bash
npm run test:fixture
```

脚本会验证 24 个策略组、12 个节点组、72 个节点、80 条连接、180 条日志，也会检查删除连接、
错误 JSON 校验和未使用 fixture 时的默认行为。

## 单独用假后端

想用真浏览器手动点，可以只把假后端跑起来:

```bash
node test/mock-server.mjs --groups 150 --nodes 60 --conns 300 --port 9999
```

然后 `pnpm dev`,在面板里添加后端 `http://127.0.0.1:9999`(密码留空)。

它实现了面板会用到的那部分 Clash API:`/version` `/configs` `/proxies` `/providers/proxies`
`/rules`,测速端点,以及 `/connections` `/traffic` `/memory` `/logs` 四个 WebSocket。
可用 `/__mock/control` 在运行时固定延迟值或放慢测速端点，观察测速中的状态。

## 用外部 JSON 造更丰富的临时数据

临时数据放在 `test/fixtures/` 里,不要写进 `src/`、`public/` 或正式构建产物。
仓库自带一份演示数据:

```bash
node test/mock-server.mjs --fixture test/fixtures/clash-demo.json --port 9999
```

这份数据会生成 24 个策略组、12 个节点组、72 个节点、80 条连接和 180 条日志流,
适合手动测试策略组、连接列表和日志页。可以用 `--conns` 和 `--logs` 覆盖连接、日志数量:

```bash
node test/mock-server.mjs --fixture test/fixtures/clash-demo.json --conns 120 --logs 300 --port 9999
```

fixture 里的组和节点定义固定，不能再传 `--groups` 或 `--nodes`，否则启动时会直接报错。

自定义数据文件可以配置 `strategyGroups`、`nodeGroups`、`nodeRegions`、
`nodeGroupRegions`、`connectionProfiles`、`logTemplates` 和 `counts`;加载时会检查字段类型和数值,
并且只在测试进程里读取，不会进入前端包。

## 目录

```
test/
  mobile-scroll.mjs  移动端滚动回归与性能基准
  setup.mjs          设置页登录与自动连接回归
  fixture.mjs        外部 fixture 数据一致性与 mock 端点回归
  mock-server.mjs    假的 mihomo 后端(也可单独跑)
  mock-dae-server.mjs 模拟 DAE 后端
  fixtures/
    clash-demo.json  手动测试用的外部演示数据
  lib/
    fixture-loader.mjs 读取并校验外部 JSON 数据
    cdp.mjs          够用就好的 CDP 客户端
    chrome.mjs       起一个一次性的 headless Chrome
    static-server.mjs 伺服 dist
    ports.mjs        临时端口
```

## 踩过的坑(改这些脚本时留意)

- **PWA 的 service worker 会拿旧构建应付请求**,量到的就不是刚 build 的那份。脚本里统一
  开了 `Network.setBypassServiceWorker`。
- **`localStorage` 要等页面真的落到应用 origin 之后再写**。写早了会写进 `about:blank` 的
  存储区,应用一个字节也读不到,表现是「明明配了后端却停在 /setup」。
