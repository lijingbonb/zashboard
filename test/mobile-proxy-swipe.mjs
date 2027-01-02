// Run after building dist: node test/mobile-proxy-swipe.mjs
import assert from 'node:assert/strict'
import { connectBrowser, sleep, waitFor } from './lib/cdp.mjs'
import { launchChrome } from './lib/chrome.mjs'
import { findFreePort } from './lib/ports.mjs'
import { DIST_DIR, serveDirectory } from './lib/static-server.mjs'
import { createMockServer } from './mock-server.mjs'

const mock = await createMockServer({
  nodes: 24,
  providers: 2,
  connections: 8,
  rules: [{ type: 'DomainSuffix', payload: 'example.org', proxy: 'DIRECT', size: 0 }],
  fixture: {
    strategyGroups: Array.from({ length: 140 }, (_, i) => `Group-${i}`),
    groupTypes: ['Selector', 'URLTest', 'Smart', 'Fallback', 'LoadBalance', 'Relay', 'Custom'],
  },
})
const app = await serveDirectory(DIST_DIR)
const port = await findFreePort()
const chrome = await launchChrome({ port })
const browser = await connectBrowser(port)

const run = async (width, height) => {
  const { call, evaluate, goto, close } = await browser.newPage({ width, height })
  await call('Emulation.setTouchEmulationEnabled', { enabled: true })
  await call('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-motion', value: width === 320 ? 'reduce' : 'no-preference' },
    ],
  })
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('config/disable-proxies-page-text-select', 'false')
      localStorage.setItem('config/auto-connection-check', 'false')
      window.q = selector => document.querySelector(selector)
      window.errors = []
      window.clicks = 0
      addEventListener('click', () => clicks++, true)
      addEventListener('error', e => errors.push(e.message))
      addEventListener('unhandledrejection', e => errors.push(String(e.reason)))`,
  })
  const until = async (condition) => {
    const time = await waitFor(() => evaluate(`Boolean(${condition})`), { timeout: 5000 })
    assert.notEqual(time, null, `${width}px: ${condition}`)
  }
  const touch = (type, ...touchPoints) => call('Input.dispatchTouchEvent', { type, touchPoints })
  const gesture = async (selector, dx = 0, dy = 0, end = 'touchEnd') => {
    const point = `(() => {
      const el = q('${selector}')
      if (!el) return null
      const rect = el.getBoundingClientRect()
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null
    })()`
    await until(point)
    const { x, y } = await evaluate(point)
    const before = await evaluate('clicks')
    await touch('touchStart', { x, y })
    if (dx || dy) {
      for (let i = 1; i <= 6; i++) {
        await sleep(16)
        await touch('touchMove', { x: x + (dx * i) / 6, y: y + (dy * i) / 6 })
      }
    }
    await touch(end)
    if (dx || dy) assert.equal(await evaluate('clicks'), before, `swipe clicked ${selector}`)
  }
  const tabs = ['dashboard', 'proxies', 'connections', 'rules', 'logs', 'settings']
  const nav = (key) => `.zd-nav-item:nth-of-type(${tabs.indexOf(key) + 1})`
  const checkView = async (key) => {
    await until(`location.hash === '#/mobile-${key}' &&
      q('${nav(key)}.is-active[aria-current="page"]') &&
      !q('.zd-mobile-page-enter-active, .zd-mobile-page-leave-active')`)
    if (key === 'proxies') {
      await until(`q('.zd-proxy-group') && !q('.zd-providers, .zd-proxy-tabs')`)
    }
    if (key === 'dashboard') {
      await until(`q('.zd-providers .zd-provider') && !q('.zd-proxy-group, .zd-proxy-tabs')`)
    }
    assert.equal(await evaluate(`document.querySelectorAll('.zd-nav-item').length`), tabs.length)
  }

  await goto(
    `${app.url}/?hostname=127.0.0.1&port=${mock.port}&disableUpgradeCore=1#/mobile-proxies`,
  )
  await until(`window.q && q('.zd-proxy-group') && !q('.zd-proxies-refresh').disabled`)
  const summary = '.zd-proxy-summary'
  const group = '.zd-proxy-group:nth-child(2) .zd-proxy-group-toggle'
  const provider = '.zd-provider-toggle'
  const connections = '.zd-connections-summary'
  const rule = '.zd-rule-strip-body'
  const logs = '.zd-logs-topline'
  const settings = '.zd-mobile-settings-backend-hero'
  const settingsRow = 'button.zd-mobile-settings-row.zd-mobile-settings-category-row'
  const scrollTo = (selector) =>
    evaluate(`q('${selector}').scrollIntoView({ block: 'center', behavior: 'instant' })`)
  const step = async (selector, dx, destination) => {
    await gesture(selector, dx)
    await checkView(destination)
  }

  // Traverse every edge in both directions, including the two non-wrapping ends.
  await step(summary, 110, 'dashboard')
  await gesture('.zd-status-pill')
  await until(`q('.modal-open .drag-handle') && !q('.modal-enter-active')`)
  await gesture('.modal-open [aria-label="close"]')
  await until(`!q('.modal-open')`)
  await step('.zd-traffic-chart', -110, 'dashboard')
  await scrollTo(provider)
  await step(provider, 110, 'dashboard')
  await step('.zd-providers-header', -85, 'dashboard')
  await step('.zd-provider-actions button', -90, 'dashboard')
  await step(provider, -110, 'proxies')
  await step(summary, -110, 'connections')
  await step('.zd-mobile-search-input', -110, 'connections')
  await step('.zd-mobile-chip-scroll', -110, 'connections')
  await step('.zd-connection-policy-header', -110, 'rules')
  await step('.zd-rules-refresh', -110, 'rules')
  await step(rule, -110, 'logs')
  await step('.zd-log-action', 90, 'logs')
  await step(logs, -110, 'settings')
  await step(settings, -110, 'settings')
  await step('.zd-mobile-settings-backend-actions button', 100, 'settings')
  await step(settings, 110, 'logs')
  await step(logs, -110, 'settings')
  await scrollTo(settingsRow)
  await step(settingsRow, 110, 'logs')
  await step(logs, 110, 'rules')
  await step(rule, 110, 'connections')
  await step(connections, 110, 'proxies')
  await step(summary, 110, 'dashboard')

  await gesture(nav('proxies'))
  await checkView('proxies')

  await gesture(summary, -35)
  await gesture(summary, -110, 0, 'touchCancel')
  await gesture('.zd-bottom-nav', -110)
  await gesture('.zd-proxy-group-latency', -90)
  await checkView('proxies')

  await gesture('.zd-proxies-settings')
  await until(`q('.zd-mobile-sheet') && !q('.zd-mobile-sheet').getAnimations().length`)
  await step('.zd-mobile-sheet-header', -100, 'proxies')
  await gesture('.zd-mobile-sheet-header button')
  await until(`!q('.zd-mobile-sheet')`)

  await gesture('.zd-mobile-chip-scroll', -130)
  await until(`q('.zd-mobile-chip-scroll').scrollLeft > 0`)
  await checkView('proxies')
  // Native horizontal scrolling also wins outside the known filter strip.
  await evaluate(`Object.assign(q('.zd-proxy-summary-stats').style, {
    overflowX: 'auto', gridTemplateColumns: 'repeat(3, 220px)'
  })`)
  await gesture('.zd-proxy-summary-stats', -120)
  await until(`q('.zd-proxy-summary-stats').scrollLeft > 0`)
  await checkView('proxies')
  await evaluate(`q('.zd-proxy-summary-stats').removeAttribute('style')`)

  await evaluate(`getSelection().selectAllChildren(q('.zd-proxy-group-name'))`)
  await until('!getSelection().isCollapsed')
  await gesture(summary, -110)
  await checkView('proxies')
  await evaluate('getSelection().removeAllRanges()')

  await gesture(group)
  await until(`q('.panel-reveal-panel:not(.panel-reveal-moving) .zd-proxy-node')`)
  await gesture('.is-expanded .zd-proxy-group-current', -95)
  await checkView('proxies')
  await gesture('.is-expanded .zd-proxy-group-toggle')
  await until(`!q('.panel-reveal-panel')`)

  await gesture(group, -120, 8)
  await checkView('connections')
  await gesture(nav('dashboard'))
  await checkView('dashboard')
  await scrollTo('.zd-mobile-search-input')
  await step('.zd-mobile-search-input', -95, 'dashboard')
  await gesture('.zd-mobile-search-input')
  await call('Input.insertText', { text: 'provider-0' })
  await until(`document.querySelectorAll('.zd-provider').length === 1`)
  await gesture(provider)
  await until(`q('.zd-provider-nodes .zd-proxy-node')`)
  assert.equal(await evaluate(`getComputedStyle(q('${provider}')).userSelect`), 'text')
  await scrollTo('.zd-proxy-node-latency')
  await step('.zd-proxy-node-latency', -90, 'dashboard')
  await scrollTo(provider)
  const providerScroll = await evaluate(`q('.zd-dashboard-scroll').scrollTop`)
  assert.ok(providerScroll > 0)
  await step(provider, -115, 'proxies')
  assert.equal(await evaluate(`q('.zd-dashboard-scroll').scrollTop`), 0)
  assert.equal(await evaluate(`q('${group}').ariaExpanded`), 'false')

  await step(summary, 110, 'dashboard')
  await until(`Math.abs(q('.zd-dashboard-scroll').scrollTop - ${providerScroll}) <= 1`)
  assert.equal(await evaluate(`q('.zd-mobile-search-input').value`), 'provider-0')
  assert.equal(await evaluate(`q('${provider}').ariaExpanded`), 'true')
  await gesture(nav('proxies'))
  await checkView('proxies')
  await gesture(group, -65, -150)
  await until(`q('.zd-dashboard-scroll').scrollTop > 0`)
  await checkView('proxies')
  assert.deepEqual(await evaluate('errors'), [])
  await close()
  console.log(`${width}px: 六页双向滑动、首页提供商、主导航、卡片、搜索、选择与滚动通过`)
}

try {
  await run(390, 844)
  await run(320, 640)
} finally {
  browser.close()
  await chrome.close()
  await app.close()
  await mock.close()
}
