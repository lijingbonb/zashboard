// Run against a fresh build with the same headless Chrome as mobile-scroll.mjs.
import assert from 'node:assert/strict'
import { connectBrowser, sleep, waitFor } from './lib/cdp.mjs'
import { launchChrome } from './lib/chrome.mjs'
import { findFreePort } from './lib/ports.mjs'
import { DIST_DIR, serveDirectory } from './lib/static-server.mjs'
import { createMockServer } from './mock-server.mjs'

const routes = ['dashboard', 'proxies', 'connections', 'rules', 'logs', 'settings']
const types = ['URLTest', 'Selector', 'Smart', 'LoadBalance', 'Fallback', 'Relay', 'Custom']
// Eight rows per type leave room to scroll even on the taller viewport.
const groupsPerType = 16
const mock = await createMockServer({
  nodes: 8,
  connections: 8,
  fixture: {
    strategyGroups: Array.from({ length: types.length * groupsPerType }, (_, i) => `Group-${i}`),
    groupTypes: types,
  },
})
await fetch(`${mock.url}/__mock/control`, {
  method: 'POST',
  body: JSON.stringify({ stableLatency: true }),
})
const delays = [69, 71, 999]
delays.forEach((delay, i) => {
  mock.proxies[mock.nodeNames[i]].history[0].delay = delay
})
const app = await serveDirectory(DIST_DIR)
const port = await findFreePort()
const chrome = await launchChrome({ port })
const browser = await connectBrowser(port)

const run = async (width, height) => {
  const page = await browser.newPage({ width, height })
  const { call, evaluate } = page
  await call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    mobile: true,
    deviceScaleFactor: 2,
  })
  await call('Emulation.setTouchEmulationEnabled', { enabled: true })
  const until = async (expression) => {
    const time = await waitFor(() => evaluate(`Boolean(${expression})`), { timeout: 8000 })
    if (time === null) {
      const state = await evaluate(`({
        route: location.hash.split('?')[0],
        active: document.querySelector('.zd-nav-item.is-active')?.textContent,
        shell: document.querySelector('.mobile-dashboard')?.className
      })`)
      assert.fail(`${width}px: ${expression}\n${JSON.stringify(state)}`)
    }
  }
  const click = (selector) => evaluate(`document.querySelector('${selector}').click()`)
  const onTab = async (i) => {
    await until(`location.hash === '#/mobile-${routes[i]}' &&
      document.querySelectorAll('.zd-nav-item[aria-current="page"]').length === 1 &&
      document.querySelectorAll('.zd-nav-item')[${i}]?.matches('.is-active[aria-current="page"]') &&
      !document.querySelector('.zd-mobile-page-enter-active, .zd-mobile-page-leave-active') &&
      getComputedStyle(document.querySelector('.mobile-dashboard')).transform === 'none' &&
      Math.abs(document.querySelector('.zd-nav-indicator').getBoundingClientRect().left -
        document.querySelector('.zd-nav-item.is-active').getBoundingClientRect().left) < 1`)
  }
  const tapTab = async (i) => {
    const point = await evaluate(`(() => {
      const box = document.querySelectorAll('.zd-nav-item')[${i}].getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    })()`)
    await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await onTab(i)
  }
  const swipe = async (dx, y = 44, dy = 0) => {
    // The backend connection toast can temporarily cover the page header.
    const x = (width - dx) / 2
    await until(`document.elementFromPoint(${x}, ${y})?.closest('.zd-dashboard-scroll')`)
    for (let i = 0; i <= 8; i++) {
      await call('Input.dispatchTouchEvent', {
        type: i === 0 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }],
      })
      await sleep(16)
    }
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const strip = '.zd-proxies-section .zd-mobile-chip-scroll'
  const checkFilter = async (label) => {
    await until(`document.querySelector('${strip} [aria-selected="true"] span')?.textContent === '${label}' &&
      document.querySelectorAll('.zd-proxies-list article').length === ${groupsPerType}`)
    assert.ok(
      await evaluate(`(() => {
        const row = document.querySelector('${strip}')
        const active = row.querySelector('.is-active').getBoundingClientRect()
        const bounds = row.getBoundingClientRect()
        return !row.textContent.includes('全部') && row.querySelectorAll('.is-active').length === 1 &&
          active.left >= bounds.left - 1 && active.right <= bounds.right + 1
      })()`),
      `${width}px: ${label} 应当选中且可见`,
    )
    const type = label === '其他' ? 'Custom' : label
    assert.deepEqual(
      await evaluate(
        `Array.from(document.querySelectorAll('.zd-proxies-list article'), card => card.dataset.groupName)`,
      ),
      mock.groupNames.filter((name) => mock.proxies[name].type === type),
    )
  }

  await page.goto(
    `${app.url}/?hostname=127.0.0.1&port=${mock.port}&disableUpgradeCore=1#/mobile-proxies`,
  )
  await onTab(1)
  await checkFilter('Selector')
  await evaluate('document.fonts.ready.then(() => true)')
  const checkLatency = async (selector, scheme) => {
    const colors = await evaluate(`Object.fromEntries(
      Array.from(document.querySelectorAll('${selector}'), el =>
        [el.textContent.trim(), getComputedStyle(el).color])
    )`)
    const text = await evaluate(
      `getComputedStyle(document.querySelector('.mobile-dashboard')).color`,
    )
    const red = scheme === 'light' ? 'rgb(181, 30, 64)' : 'rgb(255, 116, 137)'
    assert.deepEqual(
      delays.map((delay) => colors[delay + ' ms']),
      [text, text, red],
      `${width}px ${scheme} ${selector}: 69 / 71 / 999 ms`,
    )
  }
  for (const scheme of ['light', 'dark']) {
    await call('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: scheme }],
    })
    await until(`document.querySelector('#app-content').dataset.mobileScheme === '${scheme}'`)
    const layout = await evaluate(`(() => {
      const nav = document.querySelector('.zd-bottom-nav')
      const r = nav.getBoundingClientRect()
      const card = document.querySelector('.zd-proxy-summary').getBoundingClientRect()
      const css = getComputedStyle(nav)
      return {
        bar: [r.left, r.width, r.height, innerHeight - r.bottom],
        card: [card.left, card.width],
        pageWidth: document.querySelector('.zd-dashboard-scroll').scrollWidth,
        glass: css.backgroundColor.startsWith('rgba(') && css.backdropFilter.includes('blur(') &&
          css.borderTopWidth === '1px' && parseFloat(css.borderRadius) >= 24 && css.boxShadow !== 'none',
        hits: [...nav.querySelectorAll('button')].filter(b => {
          const box = b.getBoundingClientRect()
          const label = b.querySelector('.zd-nav-label')
          const icon = b.querySelector('svg').getBoundingClientRect()
          const hit = (x, y) => document.elementFromPoint(x, y)?.closest('button') === b
          return box.height === 54 && Math.abs(box.width - (r.width - 10) / 6) < 0.1 &&
            icon.top >= box.top && label.getBoundingClientRect().top > icon.bottom &&
            label.getBoundingClientRect().bottom <= box.bottom && label.scrollWidth <= label.clientWidth &&
            [box.top + 1, box.bottom - 1].every(y => hit(box.left + box.width / 2, y)) &&
            [box.left + 1, box.right - 1].every(x => hit(x, box.top + box.height / 2))
        }).length
      }
    })()`)
    const inset = width === 320 ? 12 : 16
    assert.deepEqual(layout, {
      bar: [inset, width - 2 * inset, 56, 10],
      card: [inset, width - 2 * inset],
      pageWidth: width,
      glass: true,
      hits: 6,
    })
    await checkLatency('.zd-proxy-group-latency > span', scheme)
    await click('.zd-proxy-group-toggle')
    await until(
      `document.querySelector('.panel-reveal-panel:not(.panel-reveal-moving) .zd-proxy-node')`,
    )
    await checkLatency('.zd-proxy-node-latency > span', scheme)
    await click('.is-expanded .zd-proxy-group-toggle')
    await until(`!document.querySelector('.panel-reveal-panel')`)
  }

  const scrollInside = async (selector, dx, dy = 0) => {
    // Let native momentum and snapping finish before the next tap.
    const y = await evaluate(`(() => {
      const row = document.querySelector('${selector}')
      row.addEventListener('scrollend', () => row.dataset.scrolled = 'true', { once: true })
      const r = row.getBoundingClientRect()
      return r.top + r.height * ${dy ? 0.65 : 0.5}
    })()`)
    await swipe(dx, y, dy)
    const offset = dy ? 'scrollTop' : 'scrollLeft'
    await until(`document.querySelector('${selector}[data-scrolled]')?.${offset} > 0`)
    await onTab(1)
  }
  // Also exercise a native overflow container without any filter-related classes.
  await evaluate(`(() => {
    const stats = document.querySelector('.zd-proxy-summary-stats')
    stats.style.overflowX = 'auto'
    stats.style.gridTemplateColumns = 'repeat(3, 220px)'
  })()`)
  await scrollInside('.zd-proxy-summary-stats', -180)
  await scrollInside(strip, -180)
  const labels = ['Selector', 'URLTest', 'Smart', 'Fallback', 'LoadBalance', 'Relay', '其他']
  assert.deepEqual(
    await evaluate(`Array.from(document.querySelectorAll('${strip} button'), b =>
      [b.firstElementChild.textContent, Number(b.lastElementChild.textContent)])`),
    labels.map((label) => [label, groupsPerType]),
  )
  for (let i = 1; i < labels.length; i++) {
    await click(`${strip} button:nth-child(${i + 1})`)
    await checkFilter(labels[i])
  }
  await click('.zd-proxies-refresh')
  await until(`!document.querySelector('.zd-proxies-refresh').disabled`)
  await checkFilter('其他')

  await swipe(-24)
  await onTab(1)
  await swipe(140)
  await onTab(0)
  await swipe(140)
  await onTab(0)
  for (let i = 1; i < routes.length; i++) {
    await swipe(-140)
    await onTab(i)
    if (i === 1) await checkFilter('其他')
  }
  await swipe(-140)
  await onTab(5)
  for (let i = 4; i >= 1; i--) {
    await swipe(140)
    await onTab(i)
  }
  await checkFilter('其他')
  await scrollInside('.zd-dashboard-scroll', 55, -180)
  await tapTab(5)
  await tapTab(1)
  await checkFilter('其他')
  await call('Page.reload')
  await until(`performance.getEntriesByType('navigation')[0]?.type === 'reload'`)
  await onTab(1)
  await checkFilter('其他')
  await until(`!document.querySelector('.zd-proxies-refresh').disabled`)

  const custom = mock.groupNames.filter((name) => mock.proxies[name].type === 'Custom')
  const selectors = mock.groupNames.filter((name) => mock.proxies[name].type === 'Selector')
  for (const name of custom) mock.proxies[name].type = 'Smart'
  await click('.zd-proxies-refresh')
  await checkFilter('Selector')
  for (const name of selectors) mock.proxies[name].type = 'Smart'
  await click('.zd-proxies-refresh')
  await checkFilter('URLTest')
  for (const name of selectors) mock.proxies[name].type = 'Selector'
  for (const name of custom) mock.proxies[name].type = 'Custom'
  await click('.zd-proxies-refresh')
  await checkFilter('其他')
  await page.close()
  console.log(`${width}×${height}: 筛选、滑动、路由、底栏回归通过`)
}

try {
  await run(320, 568)
  await run(390, 844)
} finally {
  browser.close()
  await chrome.close()
  await app.close()
  await mock.close()
}
