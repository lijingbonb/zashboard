// Run after building dist: node test/mobile-proxy-providers.mjs
import assert from 'node:assert/strict'
import { connectBrowser, waitFor } from './lib/cdp.mjs'
import { launchChrome } from './lib/chrome.mjs'
import { findFreePort } from './lib/ports.mjs'
import { DIST_DIR, serveDirectory } from './lib/static-server.mjs'
import { createMockDaeServer } from './mock-dae-server.mjs'
import { createMockServer } from './mock-server.mjs'

const app = await serveDirectory(DIST_DIR)
const port = await findFreePort()
const chrome = await launchChrome({ port })
const browser = await connectBrowser(port)
const record = (server) => {
  const calls = []
  server.on('request', (req) => {
    if (req.method !== 'OPTIONS') calls.push(`${req.method} ${req.url.split('?')[0]}`)
  })
  return calls
}

const open = async (backend, type, width, style, scheme, showOverview = true) => {
  const { call, evaluate, goto, close } = await browser.newPage({
    width,
    height: width === 320 ? 640 : 844,
  })
  await call('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: scheme }],
  })
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.clear()
      localStorage.setItem('config/ui-style', '${style}')
      localStorage.setItem('config/show-overview-preview', '${showOverview}')
      localStorage.setItem('config/group-proxies-by-provider', 'true')
      localStorage.setItem('config/auto-connection-check', 'false')
      window.errors = []
      addEventListener('error', e => errors.push(e.message))
      addEventListener('unhandledrejection', e => errors.push(String(e.reason)))
      window.q = s => document.querySelector(s)`,
  })
  const until = async (condition) => {
    const time = await waitFor(() => evaluate(`Boolean(${condition})`), { timeout: 8000 })
    if (time === null) {
      const state = await evaluate(`({
        route: location.hash.split('?')[0],
        providers: Array.from(document.querySelectorAll('.zd-provider'), card => [
          card.dataset.providerKey, card.querySelector('.zd-provider-toggle')?.ariaExpanded,
          card.querySelector('.zd-proxy-node-latency')?.textContent,
          card.querySelector('.zd-provider-nodes')?.childElementCount,
        ]),
        errors: window.errors,
      })`)
      assert.fail(`${type} ${width}px ${style} ${scheme}: ${condition}\n${JSON.stringify(state)}`)
    }
  }
  const click = async (selector) => {
    const target = `q(${JSON.stringify(selector)})`
    await until(`(() => {
      const el = ${target}
      if (!el || el.disabled) return false
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })()`)
    await evaluate(`${target}.click()`)
  }
  const checkWidth = async (selector) => {
    const overflow = await evaluate(`Array.from(document.querySelectorAll('${selector}'))
      .filter(el => el.scrollWidth > el.clientWidth)
      .map(el => [el.className, el.scrollWidth, el.clientWidth])`)
    assert.deepEqual(overflow, [], `${width}px ${style} ${scheme}: ${JSON.stringify(overflow)}`)
  }
  await goto(
    `${app.url}/?hostname=127.0.0.1&port=${backend.server.address().port}&type=${type}&disableUpgradeCore=1#/mobile-dashboard`,
  )
  await until(`window.q && q('.zd-status-pill') && q('.zd-nav-item.is-active')`)
  await evaluate('document.fonts.ready.then(() => true)')
  assert.equal(
    await evaluate(
      `q('[aria-label="核心状态"], .zd-proxy-tabs, .zd-proxy-group, .zd-providers, [data-provider-key]')`,
    ),
    null,
  )
  const order = [
    '.zd-status-pill',
    '[aria-label="实时流量"]',
    '[aria-label="流量与连接统计"]',
    ...(showOverview ? ['.zd-dashboard-overview'] : []),
  ]
  assert.deepEqual(
    await evaluate(`Array.from(q('.zd-dashboard-stack').children, section =>
      ${JSON.stringify(order)}.find(selector => section.querySelector(selector)))`),
    order,
  )
  assert.equal(await evaluate(`q('#app-content').dataset.mobileScheme`), scheme)
  assert.equal(await evaluate('document.documentElement.dataset.uiStyle'), style)

  const tab = (key) => `.zd-mobile-page-title .zd-proxy-tabs [data-view="${key}"]`
  const checkView = async (key) => {
    await until(`location.hash === '#/mobile-proxies' && q('.zd-nav-item:nth-of-type(2).is-active') &&
      q('${tab(key)}[aria-pressed="true"]') && !q('.zd-proxies-refresh').disabled &&
      !q('.zd-mobile-page-enter-active, .zd-mobile-page-leave-active, .zd-proxy-track > [inert]') &&
      q('.zd-proxy-track').childElementCount === 1 && !q('.zd-proxy-track').getAnimations().length`)
    await checkWidth(
      '.zd-dashboard-scroll, .zd-mobile-page-header, .zd-mobile-page-title, .zd-proxy-tabs, .zd-proxy-tabs button',
    )
    assert.deepEqual(
      await evaluate(`Array.from(document.querySelectorAll('.zd-proxy-tabs button'), b =>
        [b.firstChild.textContent.trim(), b.ariaPressed])`),
      [
        ['代理', String(key === 'groups')],
        ['代理提供商', String(key === 'providers')],
      ],
    )
  }
  const checkGroups = async () => {
    await checkView('groups')
    await until(`q('.zd-proxy-group')`)
    assert.equal(await evaluate(`q('.zd-providers, .zd-provider-tools')`), null)
    assert.deepEqual(
      await evaluate(`[q('.zd-proxy-group').offsetWidth, q('.zd-proxy-group').offsetHeight]`),
      [width === 320 ? 143 : 174, 88],
    )
  }
  const openGroups = async () => {
    await click(tab('groups'))
    await checkGroups()
  }
  await click('.zd-nav-item:nth-of-type(2)')
  await checkGroups()
  await click(tab('providers'))
  await checkView('providers')
  await until(`q('.zd-providers .zd-provider')`)
  assert.equal(await evaluate(`q('.zd-proxy-summary, .zd-proxy-group')`), null)
  await checkWidth('.zd-provider-tools, .zd-provider, .zd-provider-toggle')
  assert.ok(
    await evaluate(`(() => {
      const input = q('.zd-provider-tools input[type="search"]')
      const style = getComputedStyle(input, '::placeholder')
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ')
      return ctx.measureText(input.placeholder).width <= input.clientWidth
    })()`),
    `${width}px: 提供商搜索提示被裁切`,
  )
  return { evaluate, close, click, until, checkWidth, openGroups }
}

const runClash = async (width, style, scheme) => {
  const mock = await createMockServer({ groups: 57, nodes: 277, providers: 2, connections: 0 })
  const calls = record(mock.server)
  const control = (options) =>
    fetch(`${mock.url}/__mock/control`, { method: 'POST', body: JSON.stringify(options) })
  try {
    await control({ stableLatency: true, latencyValue: 321, latencyDelayMs: 120 })
    const [first, second] = Object.values(mock.providers)
    first.proxies = mock.nodeNames.slice(0, 2).map((key) => mock.proxies[key])
    delete first.subscriptionInfo
    second.proxies = mock.nodeNames.slice(2).map((key) => mock.proxies[key])
    second.updatedAt = '2020-01-01T00:00:00Z'
    second.subscriptionInfo = { Upload: 0, Download: 2 ** 30, Total: 2 ** 32, Expire: 1893456000 }
    delete mock.providers[second.name]
    second.name = '订阅 / B'
    mock.providers[second.name] = second
    for (const [i, node] of second.proxies.entries()) {
      node.history = [{ delay: i < 45 ? 95 : i < 62 ? 920 : 0 }]
    }
    // An identically named node with different latency must not borrow data from the first card.
    const sameName = '共享 / 节点'
    first.proxies[0] = { ...first.proxies[0], name: sameName, history: [{ delay: 43 }] }
    // A blocked entry can share a name with a testable node in the other subscription.
    first.proxies[1] = { name: second.proxies[1].name, type: 'Reject', history: [] }
    second.proxies[0] = { ...second.proxies[0], name: sameName }
    const { click, until, evaluate, checkWidth, close, openGroups } = await open(
      mock,
      'clash',
      width,
      style,
      scheme,
    )
    const a = `[data-provider-key="${first.name}"]`
    const b = `[data-provider-key="${second.name}"]`
    const path = `/providers/proxies/${encodeURIComponent(second.name)}`
    const perform = async (selector, ...requests) => {
      const start = calls.length
      await click(selector)
      await until(`!q('.zd-proxies-refresh').disabled`)
      const activity = calls.slice(start).filter((req) => req.includes(' /providers/proxies'))
      assert.equal(activity.pop(), 'GET /providers/proxies', `reload after ${selector}`)
      assert.deepEqual(activity.sort(), requests.sort(), selector)
    }
    const search = (text) =>
      evaluate(`(() => {
      const input = q('.zd-mobile-search-input')
      input.value = ${JSON.stringify(text)}
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
    await until(`q('${a} .is-dots') && q('.zd-provider-mode')?.innerText.includes('规则')`)
    await checkWidth('.zd-provider-mode span, .zd-provider-title, .zd-provider-usage')
    assert.equal(
      await evaluate(`q('.zd-proxy-tabs [data-view="providers"] small').textContent`),
      '2',
    )
    await click('.zd-mobile-page-actions .zd-proxies-settings')
    await until(`q('.zd-mobile-proxy-settings #mobile-proxy-card-width')`)
    await click('.zd-mobile-sheet-header button')
    await until(`!q('.zd-mobile-sheet')`)
    assert.equal(await evaluate(`q('${a} .zd-provider-usage')`), null)
    assert.equal(await evaluate(`q('${a} .is-dots').childElementCount`), 2)
    assert.match(await evaluate(`q('${b} .zd-provider-meta').innerText`), /HTTP · 62\/275/)
    assert.match(await evaluate(`q('${b} .zd-provider-usage').innerText`), /25%/)
    assert.match(
      await evaluate(`q('${b} .zd-provider-usage').innerText`),
      /到期时间：\d{4}-\d{2}-\d{2}/,
    )
    assert.equal(await evaluate(`q('${b} .zd-provider-quota span').style.width`), '25%')
    assert.deepEqual(
      await evaluate(
        `Array.from(q('${b} .zd-provider-health').children, e => getComputedStyle(e).flexGrow)`,
      ),
      ['45', '0', '17', '213'],
    )
    await search('[')
    await until(`q('.zd-providers .zd-mobile-empty') && !q('.zd-provider')`)
    await search('^订阅')
    await until(`!q('${a}') && q('${b}')`)
    await search('^共享')
    await click('[aria-label="展开全部提供商"]')
    await until(`q('${a} .zd-proxy-node') && q('${b} .zd-proxy-node')`)
    assert.equal(await evaluate(`document.querySelectorAll('${b} .zd-proxy-node').length`), 1)
    assert.equal(await evaluate(`q('.zd-proxy-provider-section')`), null)
    assert.match(await evaluate(`q('${a} .zd-proxy-node-latency').innerText`), /43 ms/)
    assert.match(await evaluate(`q('${b} .zd-proxy-node-latency').innerText`), /95 ms/)
    await checkWidth('.zd-mobile-search, .zd-proxy-node-list, .zd-proxy-node-batch, .zd-proxy-node')
    await click(`${b} .zd-proxy-node-main`)
    await until(`q('.zd-node-name-full')?.textContent === '${sameName}'`)
    await click('.zd-mobile-sheet-header button')
    await until(`!q('.zd-mobile-sheet')`)
    await perform(
      `${b} .zd-proxy-node-latency`,
      `GET ${path}/${encodeURIComponent(sameName)}/healthcheck`,
    )
    await until(`q('${b} .zd-proxy-node-latency')?.innerText.includes('321 ms')`)
    assert.match(await evaluate(`q('${a} .zd-proxy-node-latency').innerText`), /43 ms/)
    assert.equal(first.proxies[0].history[0].delay, 43)
    await search('')
    await until(
      `q('${b} .zd-proxy-node-list').scrollHeight > q('${b} .zd-proxy-node-list').clientHeight`,
    )
    const duplicate = `.zd-proxy-node:has([title="${first.proxies[1].name}"]) .zd-proxy-node-latency`
    assert.equal(await evaluate(`q('${a} ${duplicate}').disabled`), true, 'Reject is not testable')
    assert.equal(await evaluate(`q('${b} ${duplicate}').disabled`), false)
    await checkWidth('.zd-provider, .zd-proxy-node-list, .zd-proxy-node-batch, .zd-proxy-node')
    await evaluate(
      `q('${b} .zd-proxy-node-list').scrollTop = q('${b} .zd-proxy-node-list').scrollHeight`,
    )
    await until(`q('${b} .zd-proxy-node-name[title="${mock.nodeNames.at(-1)}"]')`)
    await click('[aria-label="收起全部提供商"]')
    await perform(`${b} .zd-provider-actions button:first-child`, `GET ${path}/healthcheck`)
    assert.match(await evaluate(`q('${b} .zd-provider-meta').innerText`), /275\/275/)
    const before = await evaluate(`q('${b} .zd-provider-updated').innerText`)
    await perform(`${b} .zd-provider-actions button:last-child`, `PUT ${path}`)
    assert.notEqual(await evaluate(`q('${b} .zd-provider-updated').innerText`), before)
    assert.equal(await evaluate(`q('${b} .zd-provider-toggle').ariaExpanded`), 'false')
    await click('.zd-provider-mode')
    await click('[role="option"]:nth-child(2)')
    await until(`q('.zd-provider-mode').innerText.includes('全局')`)
    const patch = calls.indexOf('PATCH /configs')
    assert.ok(patch >= 0 && calls.lastIndexOf('GET /configs') > patch)
    first.vehicleType = 'Inline'
    await click('.zd-proxies-refresh')
    await until(`q('${a} .zd-provider-actions').childElementCount === 1`)
    await perform('[aria-label="更新全部代理提供商"]', `PUT ${path}`)
    await perform(
      '[aria-label="全部提供商健康检查"]',
      `GET /providers/proxies/${first.name}/healthcheck`,
      `GET ${path}/healthcheck`,
    )
    if (style === 'standard' && scheme === 'light') {
      // Let the panel unmount and remount while a real request is in flight.
      await control({ latencyDelayMs: 1800 })
      const start = calls.length
      const check = `${b} .zd-provider-actions button:first-child`
      await click(check)
      await until(`q('${check}').ariaBusy === 'true'`)
      await click('.zd-proxy-tabs [data-view="groups"]')
      await until(`!q('.zd-providers') && q('.zd-proxy-group')`)
      assert.equal(await evaluate(`q('.zd-proxies-refresh').disabled`), true)
      await click('.zd-proxy-tabs [data-view="providers"]')
      await until(`!q('.zd-proxy-groups') && q('${check}')`)
      assert.equal(
        await evaluate(`q('${check}').disabled && q('${check}').ariaBusy === 'true'`),
        true,
      )
      await until(`!q('.zd-proxies-refresh').disabled`)
      assert.deepEqual(
        calls.slice(start).filter((req) => req.includes(' /providers/proxies')),
        [`GET ${path}/healthcheck`, 'GET /providers/proxies'],
      )
    }
    await control({ providersFailed: true })
    await click('.zd-proxies-refresh')
    await until(`q('.zd-mobile-alert') && q('${b}')`)
    await control({ providersFailed: false })
    await click('.zd-mobile-alert button')
    await until(`!q('.zd-mobile-alert')`)
    assert.deepEqual(
      calls.filter((req) => /^(PUT|DELETE) \/proxies\//.test(req)),
      [],
    )
    await openGroups()
    assert.equal(await evaluate(`q('.zd-proxy-tabs [data-view="groups"] small').textContent`), '57')
    await click('.zd-proxy-group-toggle')
    await until(
      `q('.panel-reveal-panel:not(.panel-reveal-moving) .zd-proxy-node:not(.is-current)')`,
    )
    await click('.panel-reveal-panel .zd-proxy-node:not(.is-current) .zd-proxy-node-main')
    await until(`q('.zd-proxy-node.is-current') && !q('.zd-proxy-node-spinner')`)
    assert.ok(calls.some((req) => req.startsWith('PUT /proxies/')))
    assert.deepEqual(await evaluate('errors'), [])
    await close()

    const hidden = await open(mock, 'clash', width, style, scheme, false)
    for (const name of Object.keys(mock.providers)) delete mock.providers[name]
    await hidden.click('.zd-proxies-refresh')
    await hidden.until(
      `q('.zd-providers .zd-mobile-empty')?.textContent.includes('暂无代理提供商')`,
    )
    assert.equal(
      await hidden.evaluate(
        `q('.zd-proxy-tabs [data-view="providers"][aria-pressed="true"] small').textContent`,
      ),
      '0',
    )
    await hidden.openGroups()
    assert.deepEqual(await hidden.evaluate('errors'), [])
    await hidden.close()
    console.log(`Clash ${width}px ${style} ${scheme}: overview on/off OK`)
  } finally {
    await mock.close()
  }
}

const runDae = async (width, style, scheme, canRefreshProviders) => {
  const dae = await createMockDaeServer({ port: 0, canRefreshProviders })
  const calls = record(dae.server)
  try {
    const [provider] = dae.fixture.providerList
    const [first, second] = dae.fixture.nodeList
    provider.name = '显示名称'
    provider.updated_at = '2020-01-01T00:00:00Z'
    second.name = first.name
    const { click, evaluate, until, close, checkWidth, openGroups } = await open(
      dae,
      'dae',
      width,
      style,
      scheme,
    )
    assert.equal(await evaluate(`q('.zd-provider-mode')`), null)
    assert.equal(await evaluate(`q('button[aria-label*="健康检查"]')`), null)
    assert.equal(await evaluate(`!!q('.zd-provider-actions button')`), canRefreshProviders)
    assert.equal(await evaluate(`!!q('[aria-label="更新全部代理提供商"]')`), canRefreshProviders)
    if (canRefreshProviders) {
      const before = await evaluate(`q('.zd-provider-updated').innerText`)
      await click('.zd-provider-actions button')
      await until(`!q('.zd-proxies-refresh').disabled`)
      const refresh = calls.indexOf(`POST /api/v1/providers/${provider.id}/refresh`)
      const operation = calls.findIndex((req) => req.startsWith('GET /api/v1/operations/'))
      assert.ok(
        refresh >= 0 &&
          operation > refresh &&
          calls.lastIndexOf('GET /api/v1/providers') > operation,
      )
      assert.notEqual(await evaluate(`q('.zd-provider-updated').innerText`), before)
    }
    const card = `[data-provider-key="${second.provider_id}"]`
    await click(`${card} .zd-provider-toggle`)
    await click(`${card} .zd-proxy-node-main`)
    await until(`q('.zd-node-name-full')?.textContent === '${second.name} (2)'`)
    await click('.zd-mobile-sheet-header button')
    await until(`!q('.zd-mobile-sheet')`)
    await checkWidth('.zd-provider, .zd-proxy-node-list, .zd-proxy-node-batch, .zd-proxy-node')
    await click(`${card} .zd-proxy-node-latency`)
    await until(`!q('.zd-proxies-refresh').disabled`)
    const probe = calls.indexOf('POST /api/v1/probes')
    assert.ok(probe >= 0 && calls.lastIndexOf('GET /api/v1/nodes') > probe)
    assert.deepEqual(dae.getLastProbe().target, { type: 'node', node_id: second.id })
    assert.equal(
      calls.filter((req) => req.endsWith('/refresh')).length,
      Number(canRefreshProviders),
    )
    assert.equal(
      calls.some((req) => req.includes('/selection')),
      false,
    )
    await openGroups()
    assert.deepEqual(await evaluate('errors'), [])
    await close()
    console.log(`dae ${width}px ${style} ${scheme} can_refresh=${canRefreshProviders}: OK`)
  } finally {
    dae.server.closeAllConnections()
    dae.server.close()
  }
}

try {
  for (const width of [390, 320]) {
    for (const style of ['standard', 'miuix']) {
      for (const scheme of ['light', 'dark']) {
        await runClash(width, style, scheme)
        await runDae(width, style, scheme, true)
        await runDae(width, style, scheme, false)
      }
    }
  }
} finally {
  browser.close()
  await chrome.close()
  await app.close()
}
