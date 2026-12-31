// npm run build 后运行 node test/mobile-scroll.mjs；--bench 测常规滚动，--bench-panel 测大组首次快滑。
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { connectBrowser, sleep, waitFor } from './lib/cdp.mjs'
import { launchChrome } from './lib/chrome.mjs'
import { findFreePort } from './lib/ports.mjs'
import { DIST_DIR, serveDirectory } from './lib/static-server.mjs'
import { createMockServer } from './mock-server.mjs'

const { values } = parseArgs({
  options: {
    bench: { type: 'boolean' },
    'bench-panel': { type: 'boolean' },
    dist: { type: 'string', default: DIST_DIR },
  },
})
const panelBench = values['bench-panel']
const ruleTypes = ['Domain', 'DomainSuffix', 'DomainKeyword', 'DomainRegex']
const rules = Array.from({ length: 600 }, (_, index) => ({
  index,
  type: ruleTypes[index % ruleTypes.length],
  payload: `site-${index + 1}.${index % 4 === 0 ? 'long-domain.'.repeat(12) : ''}example.com`,
  proxy: `Group-00${index % 6}`,
  extra: { disabled: index % 5 === 0, hitCount: index + 1, missCount: index },
}))
const ruleProviders = Object.fromEntries(
  Array.from({ length: 24 }, (_, index) => {
    const name = index === 0 ? `provider-${'long-name-'.repeat(8)}` : `provider-${index}`
    return [
      name,
      {
        name,
        type: 'Rule',
        behavior: 'Domain',
        format: 'yaml',
        vehicleType: index === 2 ? 'Inline' : 'HTTP',
        ruleCount: 600,
        updatedAt: new Date().toISOString(),
      },
    ]
  }),
)
Object.assign(rules[1], { type: 'RuleSet', payload: 'provider-1' })
rules[9].type = rules[10].type = 'DstPort'
const telegramDetails =
  '[2001:67c:4e8:f004::b]:443 match RuleSet(Telegram_IP) using Telegram[德国-02-便宜]'
const longProcess = 'org.example.messaging.background.network.connection.service'
const noProcess = '[UDP] [2001:db8:1234:5678:abcd:1234:5678:abcd]:5353 --> dns.test:53 using DIRECT'
const mock = await createMockServer({
  nodes: panelBench ? 400 : 60,
  rules,
  ruleProviders,
  fixture: {
    logTemplates: [
      { type: 'info', payload: '[TCP] dial example.com --> DIRECT' },
      {
        type: 'warning',
        payload: '[TCP] 192.168.100.201:54321(app) -->   a.io:443 match GeoIP(CN)',
      },
      {
        type: 'info',
        payload: `[TCP] [::1]:49888 (by.apreleteam.gram, uid=10654) --> ${telegramDetails}`,
      },
      { type: 'info', payload: '[TCP] mihomo --> 223.5.5.5:443 using DIRECT' },
      { type: 'info', payload: `[UDP] [::1]:5353 (${longProcess}) --> dns.test:53 using DIRECT` },
      { type: 'error', payload: noProcess },
      {
        type: 'debug',
        payload: `[TCP] {sourceIP}:{sourcePort}(app) --> long-payload: ${'example'.repeat(32)}`,
      },
    ],
  },
  logs: 1500,
  logIntervalMs: 25,
})
mock.activeConnections[0].chains = ['香港 01', 'ALL 延迟最低', 'DNS']
Object.assign(mock.activeConnections[1].metadata, { network: 'udp', destinationPort: '53' })
mock.activeConnections[2].metadata.network = 'udp' // UDP on port 443 is shown as QUIC.
// Keep the benchmark workload at 150 visible cards after removing the all-types tab.
if (values.bench || panelBench) {
  for (const name of mock.groupNames) mock.proxies[name].type = 'Selector'
}
const app = await serveDirectory(resolve(values.dist))
const port = await findFreePort()
const chrome = await launchChrome({ port })
const browser = await connectBrowser(port)
const viewport = { width: 390, height: 844, mobile: true }
const scroller = '.zd-dashboard-scroll'

const run = async () => {
  const page = await browser.newPage({
    ...viewport,
    cpuThrottling: values.bench || panelBench ? 4 : 1,
  })
  const { evaluate, evaluateJson, call } = page
  await call('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 2 })
  await call('Emulation.setTouchEmulationEnabled', { enabled: true })
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.errors = []
      addEventListener('error', event => errors.push(event.message))
      addEventListener('unhandledrejection', event => errors.push(String(event.reason)))`,
  })

  const until = async (expression) => {
    const elapsed = await waitFor(() => evaluate(`Boolean(${expression})`), { timeout: 45000 })
    assert.notEqual(elapsed, null, `等待超时: ${expression}`)
  }
  const click = (selector) => evaluate(`document.querySelector('${selector}').click()`)
  const checkBodyWeight = async (minimum, ...selectors) => {
    const weights = await evaluate(`${JSON.stringify(selectors)}.map(selector =>
      Number(getComputedStyle(document.querySelector(selector)).fontWeight))`)
    weights.forEach((weight, i) =>
      assert.ok(weight >= minimum, `${selectors[i]} 字重仅为 ${weight}`),
    )
  }
  const checkSummaryGap = async (summary, control) => {
    const gap = await evaluate(`document.querySelector('${control}').getBoundingClientRect().top -
      document.querySelector('${summary}').getBoundingClientRect().bottom`)
    assert.ok(gap > 0 && gap <= 8, `${summary} 与下方控件间距: ${gap}px`)
  }
  const scroll = async (fraction, selector = scroller) => {
    await evaluate(`(() => {
      const el = document.querySelector('${selector}')
      el.scrollTop = (el.scrollHeight - el.clientHeight) * ${fraction}
    })()`)
    await sleep(350)
  }
  const open = async (route, selector) => {
    await evaluate(`location.hash = '/mobile-${route}'`)
    await until(`document.querySelector('${selector}')`)
    await sleep(800)
  }

  const sampleScroll = (selector) =>
    evaluate(`new Promise(resolve => {
      const el = document.querySelector('${selector}')
      const max = el.scrollHeight - el.clientHeight
      if (max <= 0) throw Error('列表不可滚动: ${selector}')
      const gaps = []
      const firstPass = ${Boolean(panelBench)}
      const step = firstPass ? 100 : 50
      const count = firstPass ? Math.ceil(max / step) : 120
      let last, blanks = 0, direction = 1
      const observer = new IntersectionObserver(entries => {
        blanks += entries.filter(e => e.intersectionRatio > 0).length
      }, { root: el, threshold: 0.001 })
      el.querySelectorAll('.zd-proxy-node-placeholder').forEach(e => observer.observe(e))
      const tick = () => {
        const now = performance.now()
        if (last !== undefined) gaps.push(now - last)
        last = now
        if (gaps.length === count) {
          observer.disconnect()
          gaps.sort((a, b) => a - b)
          resolve({
            p95: gaps[Math.ceil(count * 0.95) - 1], max: gaps.at(-1),
            slow: gaps.filter(ms => ms > 25).length, blanks,
          })
          return
        }
        if (el.scrollTop >= max) direction = -1
        else if (el.scrollTop <= 0) direction = 1
        el.scrollTop += step * direction
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })`)

  const report = (name, mounted, samples) => {
    const median = (key) => samples.map((s) => s[key]).sort((a, b) => a - b)[1]
    console.log(name, {
      mounted,
      p95Ms: +median('p95').toFixed(1),
      maxMs: +median('max').toFixed(1),
      over25Ms: median('slow'),
    })
    assert.ok(
      samples.every((s) => s.blanks === 0),
      `${name} 滚动中出现空白占位`,
    )
  }
  const benchmark = async (name, row, selector = scroller) => {
    if (!values.bench) return
    await sleep(800)
    const mounted = await evaluate(`document.querySelectorAll('${row}').length`)
    const samples = []
    for (let i = 0; i < 3; i++) {
      await scroll(0, selector)
      samples.push(await sampleScroll(selector))
    }
    report(name, mounted, samples)
    await scroll(0, selector)
  }

  // 从未配置后端开始，确保登录后仍回到带查询参数的移动路由。
  const target = '#/mobile-proxies?from=scroll'
  await page.goto(`${app.url}/?hostname=127.0.0.1&port=${mock.port}&disableUpgradeCore=1${target}`)
  await until(`location.hash === '${target}' && document.querySelector('.zd-proxy-group')`)
  await sleep(800)
  const checkGroupType = async (type) => {
    const visible = await evaluate(`Array.from(document.querySelectorAll('.zd-proxy-group'),
      card => card.dataset.groupName)`)
    assert.deepEqual(
      visible,
      mock.groupNames.filter((name) => mock.proxies[name].type === type),
    )
  }
  await checkGroupType('Selector')
  if (!values.bench && !panelBench) {
    const tabs = '.zd-proxies-section .zd-mobile-chip'
    assert.deepEqual(
      await evaluate(`Array.from(document.querySelectorAll('${tabs}'), tab =>
        [tab.firstElementChild.textContent, Number(tab.lastElementChild.textContent)])`),
      [
        ['Selector', 50],
        ['URLTest', 100],
      ],
    )
    await click(`${tabs}:last-child`)
    await checkGroupType('URLTest')
    await click(`${tabs}:first-child`)
    await checkGroupType('Selector')
  }
  const nodes = '.zd-proxy-node-list'
  const openPanel = async () => {
    const opening = await evaluate(`new Promise(resolve => {
      const start = performance.now()
      const observer = new MutationObserver(() => {
        const panel = document.querySelector('.panel-reveal-panel:not(.invisible)')
        if (!panel) return
        clearTimeout(timeout)
        observer.disconnect()
        resolve({
          readyMs: Math.round(performance.now() - start),
          mounted: panel.querySelectorAll('.zd-proxy-node').length,
        })
      })
      observer.observe(document.querySelector('.zd-proxies-list'), {
        childList: true, subtree: true, attributeFilter: ['class'],
      })
      const timeout = setTimeout(() => { observer.disconnect(); resolve(null) }, 5000)
      document.querySelector('.zd-proxy-group-toggle').click()
    })`)
    assert.ok(opening, '策略组展开超时')
    assert.ok(opening.mounted > 0 && opening.mounted < 60, '应该先显示首屏，而非一次挂载整组')
    if (values.bench || panelBench) console.log('策略组展开', opening)
    await until(
      `document.querySelector('.panel-reveal-panel:not(.panel-reveal-moving) .zd-proxy-node')`,
    )
    return opening.mounted
  }
  const closePanel = async () => {
    await click('.is-expanded .zd-proxy-group-toggle')
    await until(`!document.querySelector('.panel-reveal-panel')`)
  }
  const checkEnd = async (height) => {
    await until(`(() => {
      const list = document.querySelector('${nodes}')
      const last = Array.from(list.querySelectorAll('.zd-proxy-node')).at(-1)
      return last?.querySelector('.zd-proxy-node-name').textContent === 'REJECT' &&
        Math.abs(last.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom) <= 1
    })()`)
    assert.equal(
      await evaluate(`document.querySelector('${nodes}').scrollHeight`),
      height,
      '补渲染后滚动范围变化',
    )
    assert.equal(await evaluate(`document.querySelector('${scroller}').scrollTop`), 0)
  }

  if (panelBench) {
    // 每次重新展开，否则后两次滚过的是已挂载的卡片，中位数会掩盖首次快滑的长帧。
    const samples = []
    let mounted
    for (let i = 0; i < 3; i++) {
      mounted = await openPanel()
      const height = await evaluate(`document.querySelector('${nodes}').scrollHeight`)
      samples.push(await sampleScroll(nodes))
      await checkEnd(height)
      assert.equal(await evaluate(`document.querySelectorAll('.zd-proxy-node').length`), 402)
      await closePanel()
    }
    report('大组首次快滑', mounted, samples)
    assert.deepEqual(await evaluate('window.errors'), [])
    return
  }

  await checkSummaryGap('.zd-proxy-summary', '.zd-proxies-section .zd-mobile-chip')
  await benchmark('代理', '.zd-proxy-group')
  await openPanel()
  const height = await evaluate(`document.querySelector('${nodes}').scrollHeight`)
  await benchmark('节点浮层', '.zd-proxy-node', nodes)
  // 留出最后一小段用触摸滚完，检查到达边界时页面不会跟着滚动。
  await scroll(0.98, nodes)
  const { x, y } = await evaluate(`(() => {
    const el = document.querySelector('${nodes}')
    const r = el.getBoundingClientRect()
    if (!el.scrollTop || el.scrollHeight - el.clientHeight <= el.scrollTop) throw Error('节点列表无法滚动')
    return { x: r.left + r.width / 2, y: r.bottom - 25 }
  })()`)
  for (let i = 0; i <= 10; i++) {
    await call('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x, y: y - i * 20 }],
    })
    await sleep(20)
  }
  await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await sleep(350)
  await checkEnd(height)
  await closePanel()

  const sizes = [
    [320, 568],
    [viewport.width, viewport.height],
  ]
  const setViewport = async (width, height) => {
    await call('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      mobile: true,
      deviceScaleFactor: 2,
    })
    await until(`innerWidth === ${width} && innerHeight === ${height}`)
  }

  await open('connections', '.zd-connection-card')
  const checkConnectionSummary = async (width) => {
    // The first snapshot has no previous byte counters to calculate speeds from.
    await until(`document.querySelector('.zd-connections-metrics').textContent.includes('kB/s')`)
    const summary = await evaluate(`(() => {
      const card = document.querySelector('.zd-connections-summary')
      const count = card.querySelector('.zd-connections-count').getBoundingClientRect()
      const rows = [...card.querySelector('.zd-connections-metrics').children]
      return {
        size: [card.offsetWidth, card.offsetHeight],
        values: rows.map(row => [...row.children].map(el => el.textContent.trim())),
        fits: card.scrollWidth <= card.clientWidth && rows.every(row => {
          const [label, total, speed] = row.children
          const [a, b, c] = [label, total, speed].map(el => el.getBoundingClientRect())
          return row.scrollWidth <= row.clientWidth && count.right <= a.left &&
            a.right < b.left && b.right < c.left && c.right <= card.getBoundingClientRect().right &&
            Math.max(a.top, b.top, c.top) < Math.min(a.bottom, b.bottom, c.bottom) &&
            parseFloat(getComputedStyle(total).fontSize) > parseFloat(getComputedStyle(speed).fontSize)
        }),
      }
    })()`)
    assert.deepEqual(summary.size, [width === 320 ? 296 : 358, 76])
    assert.ok(summary.fits, `${width}px: 连接概览挤压或换行 ${JSON.stringify(summary)}`)
    assert.equal(summary.values.length, 2)
    const [download, upload] = summary.values
    assert.equal(download[0], '下载')
    assert.match(download[1], /^1(?:\.\d)? GB$/)
    assert.equal(download[2], '· 实时 300 kB/s')
    assert.deepEqual(upload, ['上传', '100 MB', '· 实时 30 kB/s'])
  }
  const searchConnections = (query) =>
    evaluate(`(() => {
      const input = document.querySelector('.zd-connection-search input')
      input.value = ${JSON.stringify(query)}
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
  const checkAllConnections = async () => {
    await until(
      `document.querySelector('.zd-connection-load-more')?.textContent.includes('还有 276 条')`,
    )
    assert.deepEqual(
      await evaluate(`Array.from(document.querySelectorAll('.zd-connection-card')).slice(0, 3).map(card =>
        [card.querySelector('.zd-connection-host').textContent, card.querySelector('.zd-connection-network').textContent])`),
      [
        ['example-0.com:443', 'HTTP | tcp'],
        ['example-1.com:53', 'HTTP | udp'],
        ['example-2.com:443', 'HTTP | quic'],
      ],
    )
  }
  for (const [width, height] of sizes) {
    await setViewport(width, height)
    await checkConnectionSummary(width)
    await checkSummaryGap('.zd-connections-summary', '.zd-connection-search')
    await checkSummaryGap('.zd-connection-search', '.zd-connection-card')
    assert.ok(
      await evaluate(`document.querySelector('.zd-connection-search + .zd-connection-list') &&
        !document.querySelector('${scroller} [role="tablist"]') &&
        document.querySelector('.zd-connections-count strong').textContent === '300' &&
        document.querySelector('.zd-connection-card').offsetHeight === 74`),
      `${width}px: 连接总数、搜索框与列表布局异常`,
    )
    await checkAllConnections()
    await searchConnections('  EXAMPLE-1.COM  ')
    await until(`document.querySelector('.zd-connection-host')?.textContent === 'example-1.com:53'`)
    assert.equal(await evaluate(`document.querySelectorAll('.zd-connection-card').length`), 1)
    await searchConnections('no-match.invalid')
    await until(
      `document.querySelector('.zd-mobile-empty')?.textContent.includes('没有匹配的连接')`,
    )
    await click('.zd-mobile-search-clear')
    await checkAllConnections()
  }
  assert.equal(
    await evaluate(`document.querySelector('.zd-connection-chain').textContent.trim()`),
    'DNS → ALL 延迟最低 → 香港 01',
  )
  await checkBodyWeight(
    600,
    '.zd-connection-host',
    '.zd-connection-network',
    '.zd-connection-chain',
  )
  for (let i = 0; i < 3; i++) await click('.zd-connection-load-more')
  await until(
    `document.querySelector('.zd-connection-load-more').textContent.includes('还有 204 条')`,
  )
  const connectionLayout = await evaluateJson(`(() => {
    const card = document.querySelector('.zd-connection-card')
    const close = document.querySelector('.zd-connection-close')
    const chain = card.querySelector('.zd-connection-chain')
    const network = card.querySelector('.zd-connection-network')
    return JSON.stringify({
      cardHeight: card?.getBoundingClientRect().height ?? 0,
      closeWidth: close?.getBoundingClientRect().width ?? 0,
      closeHeight: close?.getBoundingClientRect().height ?? 0,
      chainBelowNetwork: chain.getBoundingClientRect().top >= network.getBoundingClientRect().bottom,
      chainClearOfClose: chain.getBoundingClientRect().right <= close.getBoundingClientRect().left,
      chainSingleLine: getComputedStyle(chain).whiteSpace === 'nowrap' &&
        getComputedStyle(chain).textOverflow === 'ellipsis',
      hasTrafficColumns: Boolean(card.querySelector('.zd-connection-traffic, .zd-connection-total')),
      hasSectionLabel: Boolean(document.querySelector('.zd-mobile-section-label')),
    })
  })()`)
  assert.ok(
    Math.abs(connectionLayout.cardHeight - 74) <= 1,
    `连接行高度: ${connectionLayout.cardHeight}px`,
  )
  assert.ok(connectionLayout.closeWidth >= 44 && connectionLayout.closeHeight >= 44)
  assert.ok(connectionLayout.chainBelowNetwork && connectionLayout.chainClearOfClose)
  assert.ok(connectionLayout.chainSingleLine)
  assert.equal(connectionLayout.hasTrafficColumns, false)
  assert.equal(connectionLayout.hasSectionLabel, false)
  await searchConnections('example-95.com')
  await until(
    `document.querySelector('.zd-connection-list').textContent.includes('example-95.com')`,
  )
  await click('.zd-mobile-search-clear')
  await checkAllConnections()
  for (let i = 0; i < 3; i++) await click('.zd-connection-load-more')
  await until(
    `document.querySelector('.zd-connection-load-more').textContent.includes('还有 204 条')`,
  )
  await benchmark('连接', '.zd-connection-card')
  await click('.zd-connection-main')
  await until(`document.querySelector('.zd-connection-detail')`)
  const detailLayout = await evaluateJson(`(() => {
    const sheet = document.querySelector('.zd-mobile-sheet')
    const body = document.querySelector('.zd-mobile-sheet-body')
    return JSON.stringify({
      sheetWidth: sheet?.getBoundingClientRect().width ?? 0,
      bodyOverflow: body ? body.scrollWidth > body.clientWidth + 1 : true,
    })
  })()`)
  assert.ok(detailLayout.sheetWidth > 0 && detailLayout.sheetWidth <= 390)
  assert.equal(detailLayout.bodyOverflow, false)
  await click('.zd-mobile-sheet-header button')
  await until(`!document.querySelector('.zd-connection-detail')`)
  await evaluate(`document.querySelector('.zd-connection-close').focus({ preventScroll: true })`)
  const currentAction = () =>
    evaluate(`document.querySelector('.zd-connection-close:focus')?.getAttribute('aria-label')`)
  const focused = await currentAction()
  assert.ok(focused)
  await scroll(0.5)
  const afterScroll = await currentAction()
  assert.ok(!afterScroll || afterScroll === focused, '焦点转移到了另一条连接的关闭按钮')
  await scroll(1)
  await until(
    `document.querySelector('.zd-connection-list').textContent.includes('example-95.com')`,
  )
  await click('.zd-connection-close[aria-label*="example-95.com"]')
  await until(`document.querySelector('.zd-connections-count strong').textContent === '299' &&
    !document.querySelector('.zd-connection-list').textContent.includes('example-95.com')`)
  assert.ok(!mock.activeConnections.some((connection) => connection.id === 'conn-95'))

  await open('rules', '.zd-rule-card')
  const pageWidth = `Math.max(document.documentElement.scrollWidth, document.body.scrollWidth,
    document.querySelector('${scroller}').scrollWidth)`
  const checkRulesLayout = async (width, cardSelector, textSelector) => {
    const layout = await evaluate(`(() => {
      const controls = document.querySelector('.zd-rules-controls')
      const rect = controls.getBoundingClientRect()
      const outer = getComputedStyle(controls)
      const search = controls.querySelector('.zd-mobile-search')
      const field = search.getBoundingClientRect()
      const input = search.querySelector('input[type="search"]')
      const page = document.querySelector('${scroller}')
      const cards = [...page.querySelectorAll('${cardSelector}')]
      const list = cards[0].closest('.zd-rules-list')
      const first = cards[0].getBoundingClientRect()
      return {
        controlsLeft: rect.left,
        outer: [outer.borderWidth, outer.padding, outer.backgroundColor, outer.boxShadow],
        searchBox: [field.height, getComputedStyle(search).borderWidth, field.width === first.width],
        searchFont: [getComputedStyle(input).fontSize, getComputedStyle(input, '::placeholder').fontSize],
        searchOnly: search.matches(':only-child') && controls.querySelectorAll('input, button').length === 1,
        placeholder: input.placeholder,
        ariaLabel: input.getAttribute('aria-label'),
        controlsFit: [controls, search].every(el => el.scrollWidth <= el.clientWidth),
        cardLeft: first.left,
        gap: cards[1].getBoundingClientRect().top - first.bottom,
        pageScroll: page.scrollHeight > page.clientHeight && getComputedStyle(page).overflowY === 'auto',
        listOverflow: getComputedStyle(list).overflowY,
        compact: cards.every(card => {
          const height = card.getBoundingClientRect().height
          const body = card.querySelector('.zd-rule-strip-body').getBoundingClientRect()
          const actions = card.querySelectorAll('.zd-rule-update, .zd-rule-card-toggle')
          return height === 62 && card.scrollWidth <= card.clientWidth + 1 &&
            [...actions].every(action => action.getBoundingClientRect().left >= body.right)
        }),
        pageWidth: ${pageWidth},
      }
    })()`)
    const inset = width === 320 ? 12 : 16
    assert.ok(Math.abs(layout.controlsLeft - inset) <= 1)
    assert.ok(layout.searchOnly, `${width}px: 搜索卡内有多余控件`)
    assert.equal(layout.placeholder, '搜索类型、匹配内容或策略')
    assert.equal(layout.ariaLabel, '搜索规则')
    assert.deepEqual(layout.outer, ['0px', '0px', 'rgba(0, 0, 0, 0)', 'none'])
    assert.deepEqual(layout.searchBox, [36, '1px', true])
    assert.deepEqual(layout.searchFont, ['16px', '16px'])
    assert.ok(layout.controlsFit, `${width}px ${cardSelector} 搜索卡横向溢出`)
    assert.ok(Math.abs(layout.cardLeft - layout.controlsLeft) <= 1)
    assert.ok(layout.compact, `${cardSelector} 不是紧凑横条或操作区挤压正文`)
    assert.ok(Math.abs(layout.gap - 8) <= 1)
    assert.ok(layout.pageScroll)
    assert.equal(layout.listOverflow, 'visible')
    assert.ok(layout.pageWidth <= width, `${width}px ${cardSelector} 页面宽 ${layout.pageWidth}px`)
    const body = `${cardSelector} .zd-rule-strip-body`
    await click(body)
    await until(`(() => {
      const text = document.querySelector('${textSelector}')
      const [first, next] = document.querySelectorAll('${cardSelector}')
      return text.clientHeight > 18 && text.scrollWidth <= text.clientWidth + 1 &&
        next.getBoundingClientRect().top >= first.getBoundingClientRect().bottom + 7 &&
        ${pageWidth} <= ${width}
    })()`)
    await click(body)
    await until(`document.querySelector('${cardSelector}').getBoundingClientRect().height <= 64`)
  }
  const searchRules = (query) =>
    evaluate(`(() => {
      const input = document.querySelector('.zd-rules-controls input')
      input.value = ${JSON.stringify(query)}
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
  const positions = (card) =>
    evaluate(
      `Array.from(document.querySelectorAll('${card} .zd-rule-index'), el => el.textContent)`,
    )
  const checkCleared = async () => {
    await until(`document.querySelector('.zd-rules-controls input').value === '' &&
      !document.querySelector('.zd-rules-controls .zd-mobile-search-clear') &&
      document.querySelector('.zd-rule-card .zd-rule-index')?.textContent === '#1'`)
    assert.deepEqual(
      await evaluate(`Array.from(document.querySelectorAll('.zd-mobile-section-label small'),
        el => el.textContent.trim())`),
      ['600 / 600', '24 / 24'],
    )
  }
  for (const [width, height] of sizes) {
    await setViewport(width, height)
    await checkRulesLayout(width, '.zd-rule-card', '.zd-rule-card-payload')
    await checkBodyWeight(
      600,
      '.zd-rule-card-payload',
      '.zd-rule-card-proxy',
      '.zd-rule-card-metrics',
    )
    assert.ok(await evaluate(`document.querySelector('.zd-rule-card .zd-rule-update') !== null`))
    await searchRules('  dstPORT  ')
    assert.deepEqual(await positions('.zd-rule-card'), ['#10', '#11'])
    assert.ok(
      await evaluate(`(() => {
        const search = document.querySelector('.zd-rules-controls .zd-mobile-search')
        const center = el => {
          const r = el.getBoundingClientRect()
          return r.top + r.height / 2
        }
        return ['.zd-mobile-search-icon', 'input', '.zd-mobile-search-clear', '.zd-mobile-search-clear svg']
          .every(selector => Math.abs(center(search.querySelector(selector)) - center(search)) <= 1)
      })()`),
      `${width}px: 搜索框内容未垂直居中`,
    )
    await searchRules('site-599.')
    assert.deepEqual(await positions('.zd-rule-card'), ['#599'])
    await searchRules('group-005')
    assert.equal((await positions('.zd-rule-card'))[0], '#6')
    assert.equal(
      await evaluate(`document.querySelector('.zd-mobile-section-label small').textContent.trim()`),
      '100 / 600',
    )
    await click('.zd-rules-controls .zd-mobile-search-clear')
    await checkCleared()
    await searchRules('inline')
    await until(`document.querySelector('.zd-provider-card')`)
    assert.deepEqual(await positions('.zd-provider-card'), ['#3'])
    assert.deepEqual(await positions('.zd-rule-card'), [])
    await searchRules('no-match.invalid')
    await until(`document.querySelector('.zd-rules-results .zd-mobile-empty')`)
    await click('.zd-rules-results .zd-mobile-button-soft')
    await checkCleared()

    await evaluate(
      `document.querySelector('.zd-rules-provider-tools').scrollIntoView({ block: 'center' })`,
    )
    await until(`(() => {
      const rules = document.querySelectorAll('.zd-rule-card')
      const last = rules[rules.length - 1]
      const first = document.querySelector('.zd-provider-card')
      const heading = document.querySelector('.zd-rules-provider-tools').getBoundingClientRect()
      return last?.querySelector('.zd-rule-index').textContent === '#600' &&
        first?.querySelector('.zd-rule-index').textContent === '#1' &&
        last.getBoundingClientRect().top >= 0 && last.getBoundingClientRect().bottom <= heading.top &&
        first.getBoundingClientRect().top >= heading.bottom && first.getBoundingClientRect().bottom < innerHeight
    })()`)
    await checkRulesLayout(width, '.zd-provider-card', '.zd-provider-name')
    await checkBodyWeight(600, '.zd-provider-count', '.zd-provider-meta', '.zd-provider-updated')
    await scroll(1)
    await until(
      `Array.from(document.querySelectorAll('.zd-provider-card .zd-rule-index')).at(-1)?.textContent === '#24'`,
    )
    await scroll(0)
    await checkCleared()
  }
  await benchmark('规则', '.zd-rule-card')
  await scroll(0.5)
  assert.ok(
    await evaluate(`[...document.querySelectorAll('.zd-rule-card')].some(el => {
      const r = el.getBoundingClientRect()
      return r.top <= innerHeight / 2 && r.bottom + 10 >= innerHeight / 2
    })`),
    '规则列表中段露白',
  )

  await open('logs', '.zd-log-row')
  await checkBodyWeight(
    700,
    '.zd-log-payload',
    '.zd-log-time',
    '.zd-log-seq',
    '.zd-log-row .zd-mobile-pill',
  )
  const logsLayout = await evaluate(`(() => {
    const page = document.querySelector('${scroller}')
    const controls = document.querySelector('.zd-logs-controls')
    const list = document.querySelector('.zd-logs-list')
    const rows = [...list.querySelectorAll('.zd-log-row')]
    const first = rows[0].getBoundingClientRect()
    const singleLine = rows.find(row => row.textContent.includes('dial example.com'))
    return {
      controlsHeight: controls.getBoundingClientRect().height,
      rowHeight: singleLine.getBoundingClientRect().height,
      headHeight: rows[0].querySelector('.zd-log-row-head').getBoundingClientRect().height,
      pillHeight: rows[0].querySelector('.zd-mobile-pill').getBoundingClientRect().height,
      gap: rows[1].getBoundingClientRect().top - first.bottom,
      mounted: rows.length,
      total: Number(controls.querySelector('.zd-logs-count').textContent.split('/')[1]),
      pageOverflowY: getComputedStyle(page).overflowY,
      listOverflowY: getComputedStyle(list).overflowY,
      hasInnerViewport: Boolean(document.querySelector('.zd-log-viewport, .zd-log-viewport-card')),
      pageWidth: ${pageWidth},
    }
  })()`)
  assert.ok(logsLayout.controlsHeight > 0 && logsLayout.controlsHeight <= 160)
  assert.ok(Math.abs(logsLayout.rowHeight - 57) <= 1, `单行日志高度: ${logsLayout.rowHeight}px`)
  assert.equal(logsLayout.headHeight, 20)
  assert.equal(logsLayout.pillHeight, 20)
  assert.ok(Math.abs(logsLayout.gap - 8) <= 1)
  assert.ok(logsLayout.mounted < logsLayout.total, '日志列表未虚拟化')
  assert.equal(logsLayout.pageOverflowY, 'auto')
  assert.equal(logsLayout.listOverflowY, 'visible')
  assert.equal(logsLayout.hasInnerViewport, false)
  assert.ok(logsLayout.pageWidth <= viewport.width + 1)
  const following = `document.querySelector('.zd-logs-follow [role="switch"]').getAttribute('aria-checked') === 'true'`
  const jumpVisible = `document.querySelector('.zd-log-jump') !== null`
  const logTop = `document.querySelector('${scroller}').scrollTop`
  assert.ok(await evaluate(`${logTop} === 0 && ${following} && !(${jumpVisible})`))
  const touch = (type, point, timestamp) =>
    call('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [], timestamp })
  const levelStrip = '.zd-logs-level [role="tablist"]'
  const checkLogLevels = async (width) => {
    await until(`!document.querySelector('${levelStrip}').getAnimations({ subtree: true }).length`)
    const layout = await evaluate(`(() => {
      const strip = document.querySelector('${levelStrip}')
      const tabs = [...strip.children]
      const active = tabs.find(el => el.ariaSelected === 'true')
      const css = getComputedStyle(strip)
      const selected = getComputedStyle(active)
      const bounds = strip.getBoundingClientRect()
      return {
        labels: tabs.map(el => el.textContent),
        selected: tabs.filter(el => el.ariaSelected === 'true').map(el => el.textContent),
        strip: [bounds.height, css.borderRadius, css.gap, css.overflowX],
        active: [selected.borderRadius, selected.boxShadow],
        distinct: selected.backgroundColor !== css.backgroundColor &&
          selected.color !== getComputedStyle(tabs[0]).color,
        compact: tabs.every(el => {
          const r = el.getBoundingClientRect()
          const x = r.left + r.width / 2
          return r.height === 24 && getComputedStyle(el).fontSize === '11px' &&
            r.top === bounds.top + 2 && r.left >= bounds.left && r.right <= bounds.right &&
            el.scrollWidth <= el.clientWidth && [bounds.top + 1, bounds.bottom - 1].every(y =>
              el.contains(document.elementFromPoint(x, y)))
        }),
      }
    })()`)
    assert.deepEqual(layout.labels, ['DEBUG', 'INFO', 'WARN', 'ERROR', 'SILENT'])
    assert.deepEqual(layout.selected, ['INFO'])
    assert.deepEqual(layout.strip, [28, '6px', '2px', 'auto'])
    assert.deepEqual(layout.active, ['4px', 'none'])
    assert.ok(
      layout.distinct && layout.compact,
      `${width}px 日志等级条异常: ${JSON.stringify(layout)}`,
    )

    // Where the labels outgrow the available width, the strip must scroll independently.
    assert.ok(
      await evaluate(`(() => {
        const strip = document.querySelector('${levelStrip}')
        strip.style.maxWidth = '190px'
        strip.scrollLeft = strip.scrollWidth
        const last = strip.lastElementChild.getBoundingClientRect()
        const visible = strip.scrollLeft > 0 && last.right <= strip.getBoundingClientRect().right + 1
        strip.style.removeProperty('max-width')
        strip.scrollLeft = 0
        return visible
      })()`),
      `${width}px: 日志等级条无法横滚至末项`,
    )
    for (const [level, expected] of [
      ['WARN', ['ERROR', 'WARN']],
      ['ERROR', ['ERROR']],
      ['SILENT', []],
      ['INFO', ['ERROR', 'INFO', 'WARN']],
    ]) {
      const point = await evaluate(`(() => {
        const tab = [...document.querySelector('${levelStrip}').children].find(el => el.textContent === '${level}')
        const r = tab.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })()`)
      await touch('touchStart', point)
      await touch('touchEnd')
      // Cached WARN/ERROR rows may render before the next INFO batch arrives.
      const ready = expected.length
        ? `[...document.querySelectorAll('.zd-log-row .zd-mobile-pill')].some(el => el.textContent === '${level}')`
        : `document.querySelector('.zd-logs-results .zd-mobile-empty')`
      await until(
        `document.querySelector('${levelStrip} [aria-selected="true"]')?.textContent === '${level}' && ${ready}`,
      )
      const visible =
        await evaluate(`Array.from(document.querySelectorAll('.zd-log-row .zd-mobile-pill'),
        el => el.textContent)`)
      assert.deepEqual([...new Set(visible)].sort(), expected, `${width}px: ${level} 筛选错误`)
    }
  }
  for (const [width, height] of sizes) {
    await setViewport(width, height)
    const rows = await evaluate(`Array.from(document.querySelectorAll('.zd-log-row'), row => {
      const pill = row.querySelector('.zd-mobile-pill')
      const level = pill.getBoundingClientRect()
      const source = row.querySelector('.zd-log-source')
      const text = row.querySelector('.zd-log-source-text')
      const network = row.querySelector('.zd-log-network')
      const time = row.querySelector('.zd-log-time')
      const body = row.querySelector('.zd-log-payload')
      const fontSize = el => getComputedStyle(el).fontSize
      const sameLine = el => {
        const rect = el.getBoundingClientRect()
        return rect.top >= level.top && rect.bottom <= level.bottom && rect.left >= level.right
      }
      return {
        source: source?.textContent, network: network?.textContent, body: body.textContent,
        fits: sameLine(time) && fontSize(time) === '12.5px' && fontSize(pill) === '12.5px' &&
          fontSize(row.querySelector('.zd-log-seq')) === '12px' && fontSize(body) === '13.5px' &&
          getComputedStyle(body).lineHeight === '17px' &&
          row.querySelector('.zd-log-row-head').offsetHeight === 20 &&
          row.offsetHeight === 40 + body.offsetHeight &&
          (!source || (sameLine(source) && sameLine(network) &&
            fontSize(network) === '12.5px' &&
            fontSize(text) === (source.textContent === text.textContent ? '13.5px' : '12.5px') &&
            getComputedStyle(text).whiteSpace === 'nowrap' && getComputedStyle(text).textOverflow === 'ellipsis' &&
            source.scrollWidth <= source.clientWidth && text.clientWidth > 0 &&
            (text.scrollWidth <= text.clientWidth || getComputedStyle(text).overflowX === 'auto') &&
            source.getBoundingClientRect().right <= network.getBoundingClientRect().left &&
            network.getBoundingClientRect().right <= time.getBoundingClientRect().left)) &&
          body.getBoundingClientRect().top >= level.bottom && body.scrollWidth <= body.clientWidth &&
          body.scrollHeight <= body.clientHeight && row.scrollWidth <= row.clientWidth
      }
    })`)
    assert.ok(
      rows.every((row) => row.fits),
      `${width}px: 日志头行错位或卡片溢出`,
    )
    assert.equal(
      rows.find((row) => row.body.includes('dial example.com'))?.body,
      '[TCP] dial example.com --> DIRECT',
    )
    for (const [network, source, body] of [
      ['TCP', 'app', 'a.io:443 match GeoIP(CN)'],
      ['TCP', 'by.apreleteam.gram', telegramDetails],
      ['TCP', 'mihomo', '223.5.5.5:443 using DIRECT'],
      ['UDP', longProcess, 'dns.test:53 using DIRECT'],
      ['UDP', '[2001:db8:1234:5678:abcd:1234:5678:abcd]:5353', noProcess],
    ]) {
      assert.deepEqual(
        rows.find((row) => row.source === source),
        { network, source, body, fits: true },
        `${width}px: 日志来源或正文不符 ${source}`,
      )
    }
    assert.ok(
      await evaluate(`(() => {
        const text = [...document.querySelectorAll('.zd-log-process')].find(el => el.textContent === '${longProcess}')
        const time = text.closest('.zd-log-row').querySelector('.zd-log-time')
        const left = time.getBoundingClientRect().left
        text.scrollLeft = text.scrollWidth
        const scrolled = text.scrollLeft > 0 && time.getBoundingClientRect().left === left
        text.scrollLeft = 0
        return scrolled
      })()`),
      `${width}px: 长进程名无法独立横滚`,
    )
    await checkLogLevels(width)
  }
  await benchmark('日志', '.zd-log-row')
  await scroll(0.5)
  await until(`!(${following}) && ${jumpVisible}`)
  const anchor = () =>
    evaluate(`(() => {
      const page = document.querySelector('${scroller}')
      const top = page.getBoundingClientRect().top
      const rows = [...document.querySelectorAll('.zd-log-row')]
      const row = rows.find(el => el.getBoundingClientRect().bottom > top)
      return {
        seq: row.querySelector('.zd-log-seq').textContent,
        offset: row.getBoundingClientRect().top - top,
        scroll: page.scrollTop,
      }
    })()`)
  const before = await anchor()
  await sleep(1650)
  const after = await anchor()
  assert.ok(after.scroll > before.scroll, '没有观察到日志插入')
  assert.equal(after.seq, before.seq, '阅读的日志变了')
  assert.ok(Math.abs(after.offset - before.offset) <= 1, '日志锚点漂移')
  const checkLogTop = async (width, from, tap = true) => {
    const label = `${width}px ${from}`
    const before = await evaluate(logTop)
    assert.ok(before > 0, `${label}: 点击前已在页顶`)
    assert.ok(await evaluate(jumpVisible), `${label}: 离开顶部后未显示回到最新`)
    if (tap) {
      const point = await evaluate(`(() => {
        const button = document.querySelector('.zd-log-jump')
        button.addEventListener('touchstart', event => {
          if (event.cancelable && !event.defaultPrevented) throw Error('回到最新未取消触摸惯性')
        }, { once: true })
        const rect = button.getBoundingClientRect()
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
        return button.contains(document.elementFromPoint(x, y)) ? { x, y } : null
      })()`)
      assert.ok(point, `${width}px: 点按位置未命中跳转按钮`)
      await touch('touchStart', point)
      await touch('touchEnd')
    }
    const immediate = await evaluate(
      tap ? logTop : `(document.querySelector('.zd-log-jump').click(), ${logTop})`,
    )
    assert.equal(immediate, 0, `${label}: 从 ${before}px 点击后未立即回到页顶`)
    assert.equal(await evaluate(jumpVisible), false, `${label}: 回到顶部后按钮未隐藏`)
    // Simulate a late compositor write separately from the real touch gestures.
    if (!tap) await evaluate(`setTimeout(() => { ${logTop} = 80 }, 200)`)
    // Wait past the pin interval and through another log batch.
    await sleep(750)
    const result = await evaluate(`(() => {
      const rows = document.querySelectorAll('.zd-logs-list .zd-virtual-row')
      const seq = row => Number(row.querySelector('.zd-log-seq').textContent.slice(1))
      const controls = document.querySelector('.zd-logs-controls').getBoundingClientRect()
      const card = rows[0].querySelector('.zd-log-row')
      const rect = card.getBoundingClientRect()
      const payload = card.querySelector('.zd-log-payload')
      const navTop = document.querySelector('.zd-bottom-nav').getBoundingClientRect().top
      return {
        scrollTop: ${logTop},
        firstIndex: Number(rows[0].dataset.index),
        descending: seq(rows[0]) > seq(rows[1]),
        clear: controls.top >= 0 && rect.top >= controls.bottom && rect.bottom <= navTop,
        full: Boolean(payload.textContent.trim()) && payload.scrollHeight <= payload.clientHeight &&
          payload.scrollWidth <= payload.clientWidth && card.scrollHeight <= card.clientHeight,
        following: ${following},
        jumpVisible: ${jumpVisible}
      }
    })()`)
    assert.equal(result.scrollTop, 0, `${label}: 750ms 后偏离页顶`)
    assert.ok(
      result.firstIndex === 0 && result.descending && result.clear && result.full,
      `${label}: 筛选卡或最新日志显示异常 ${JSON.stringify(result)}`,
    )
    assert.ok(result.following && !result.jumpVisible, `${label}: 日志跟随状态错误`)
  }
  await checkLogTop(viewport.width, '页中点击', false)

  // 手动滚回页顶也应恢复跟随；等下一批日志，确认未继续锚定旧行。
  await scroll(0.5)
  await until(`!(${following}) && ${jumpVisible}`)
  await scroll(0)
  await until(`${following} && !(${jumpVisible})`)
  const latestSeq = `Number(document.querySelector('.zd-logs-list [data-index="0"] .zd-log-seq').textContent.slice(1))`
  const previousSeq = await evaluate(latestSeq)
  await until(`${latestSeq} > ${previousSeq}`)
  assert.ok(await evaluate(`document.querySelector('${scroller}').scrollTop <= 1 && ${following}`))

  await evaluate(`Array.from(document.querySelectorAll('.zd-logs-level [role="tab"]'))
    .find(tab => tab.textContent.trim() === 'DEBUG').click()`)
  await until(`document.querySelector('.zd-logs-list')?.textContent.includes('long-payload:')`)
  assert.ok(
    await evaluate(`(() => {
      const payload = [...document.querySelectorAll('.zd-log-payload')]
        .find(el => el.textContent.includes('long-payload:'))
      return payload.clientHeight > 17 && payload.scrollHeight <= payload.clientHeight &&
        payload.scrollWidth <= payload.clientWidth && payload.closest('.zd-log-row').clientHeight > 58 &&
        ${pageWidth} <= ${viewport.width + 1}
    })()`),
    '长日志应完整换行并撑高卡片',
  )
  const searchLogs = (query) =>
    evaluate(`(() => {
      const input = document.querySelector('.zd-logs-controls .zd-mobile-search-input')
      input.value = ${JSON.stringify(query)}
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
  // Isolate wrapping rows so the last page needs fresh size measurements.
  await searchLogs('long-payload:')
  await until(`Number(document.querySelector('.zd-logs-count').textContent.split('/')[0]) >= 40`)
  for (const [width, height] of sizes) {
    await setViewport(width, height)
    await scroll(0.5)
    await checkLogTop(width, '页中')

    // Reach the actual bottom after the virtualizer measures the wrapping rows.
    await scroll(1)
    await until(`(() => {
      const page = document.querySelector('${scroller}')
      const bottom = page.scrollHeight - page.clientHeight
      if (page.scrollTop !== bottom) {
        page.scrollTop = bottom
        return false
      }
      const last = document.querySelector('.zd-logs-list').lastElementChild
      const count = Number(document.querySelector('.zd-logs-count').textContent.split('/')[0])
      const navTop = document.querySelector('.zd-bottom-nav').getBoundingClientRect().top
      return Number(last.dataset.index) === count - 1 && last.getBoundingClientRect().bottom <= navTop
    })()`)
    await checkLogTop(width, '页底')

    // A tap during a fling may produce touchend without a synthetic click.
    await scroll(0.25)
    // Give Chrome a consistent swipe velocity independent of CDP round-trip times.
    const start = Date.now() / 1000 - 0.1
    for (let i = 0; i <= 6; i++) {
      await touch(
        i ? 'touchMove' : 'touchStart',
        { x: 100, y: height - 140 - i * 38 },
        start + i * 0.012,
      )
    }
    await touch('touchEnd', null, start + 0.075)
    const released = await evaluate(logTop)
    await sleep(60)
    const moving = await evaluate(logTop)
    assert.ok(moving > released, `${width}px: 松手后未产生惯性滚动 ${released} → ${moving}`)
    await checkLogTop(width, '惯性滚动')
  }

  const targetCases = [
    ['[DNS] resolve Resolve.Example. --> 192.0.2.1', 'resolve.example'],
    ['[DNS] cache hit cache.example --> 2001:db8::2', 'cache.example'],
    ['[DNS] plain.example --> [] A from rcode://name_error', 'plain.example'],
    ['[DNS] answer.example --> [192.0.2.9] A', 'answer.example'],
    ['[DNS] answer6.example --> [2001:db8::9] AAAA', 'answer6.example'],
    ['[HTTP] tunnel tunnel.example:443 --> proxy.example:8080', 'tunnel.example'],
    ['[Rule] evaluate rule.example --> proxy.example', 'rule.example'],
    ['Hopped to 192.0.2.3:443', '192.0.2.3'],
    ['[UDP] Hopped to [2001:db8::4]:8443', '2001:db8::4'],
    ['Hopped to 2001:db8::5', '2001:db8::5'],
    ['No destination available', '其他 / 无域名'],
  ]
  // The next subscription starts with fixed examples, then keeps updating one IP.
  const initialLogs = [
    ...targetCases.map(([payload]) => payload),
    '[TCP] 192.0.2.10:51000(com.whatsapp) --> chat.example:443',
    '[UDP] 192.0.2.10:51001(com.whatsapp) --> [2001:db8::6]:443',
  ]
  mock.logEntries.fill({ type: 'info', payload: '[TCP] mihomo --> 192.0.2.7:443' })
  initialLogs.forEach((payload, index) => {
    mock.logEntries[index] = { type: 'info', payload }
  })
  await searchLogs('')
  await click('.zd-logs-level [role="tab"]:nth-child(2)') // INFO
  await click('.zd-logs-actions button:nth-child(2)') // Clear and resubscribe
  await click('.zd-logs-view [role="tab"]:last-child')
  await until(
    `document.querySelectorAll('.zd-log-process-header[aria-expanded="false"]').length === 3`,
  )
  assert.equal(
    await evaluate(`document.querySelectorAll('.zd-log-target-header, .zd-log-row').length`),
    0,
  )
  const whatsapp = '.zd-log-process-name[title="com.whatsapp"]'
  await click(whatsapp)
  await until(`document.querySelector('.zd-log-target-header')`)
  assert.deepEqual(
    await evaluate(`Array.from(document.querySelectorAll('.zd-log-target-name, .zd-log-payload'),
      el => el.textContent.trim())`),
    ['2001:db8::6', '[2001:db8::6]:443', 'chat.example', 'chat.example:443'],
    '点开进程后应同时显示每个目标和对应的日志',
  )
  await click(whatsapp)
  await click('.zd-log-process-name[title="mihomo"]')
  await until(`document.querySelector('.zd-log-payload')?.textContent === '192.0.2.7:443'`)
  await click('.zd-log-target-header')
  const targetCount = `parseInt(document.querySelector('.zd-log-target-header .zd-log-group-stats span').textContent, 10)`
  const foldedCount = await evaluate(targetCount)
  await until(`${targetCount} > ${foldedCount}`)
  const folded = `document.querySelector('.zd-log-target-header[aria-expanded="false"]') &&
    !document.querySelector('.zd-log-row')`
  assert.ok(await evaluate(folded), '新日志不应展开已手动收起的目标')
  await searchLogs('mihomo')
  await until(`document.querySelector('.zd-log-row')`)
  await searchLogs('')
  await until(folded)
  await click('.zd-log-target-header')
  await until(`document.querySelector('.zd-log-row')`)

  for (const [payload, expected] of targetCases) {
    await searchLogs(payload)
    await until(
      `document.querySelector('.zd-log-payload')?.textContent === ${JSON.stringify(payload)}`,
    )
    assert.equal(
      await evaluate(`document.querySelector('.zd-log-target-name').textContent.trim()`),
      expected,
      payload,
    )
  }
  assert.deepEqual(await evaluate('window.errors'), [])
  console.log('移动滚动回归通过')
}

try {
  await run()
} finally {
  browser.close()
  await chrome.close()
  await app.close()
  await mock.close()
}
