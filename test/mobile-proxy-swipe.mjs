// Run after building dist: node test/mobile-proxy-swipe.mjs
import assert from 'node:assert/strict'
import { connectBrowser, sleep, waitFor } from './lib/cdp.mjs'
import { launchChrome } from './lib/chrome.mjs'
import { findFreePort } from './lib/ports.mjs'
import { DIST_DIR, serveDirectory } from './lib/static-server.mjs'
import { createMockServer } from './mock-server.mjs'

const mock = await createMockServer({
  nodes: 24,
  providers: 8,
  connections: 8,
  rules: Array.from({ length: 90 }, (_, i) => ({
    type: 'DomainSuffix',
    payload: `example-${i}.org`,
    proxy: 'DIRECT',
    size: 0,
  })),
  fixture: {
    strategyGroups: Array.from({ length: 140 }, (_, i) => `Group-${i}`),
    groupTypes: ['Selector', 'URLTest', 'Smart', 'Fallback', 'LoadBalance', 'Relay', 'Custom'],
  },
})
const app = await serveDirectory(DIST_DIR)
const port = await findFreePort()
const chrome = await launchChrome({ port })
const browser = await connectBrowser(port)

// Sample from the first paint, before a CDP round trip can miss the stagger.
const recordEntrance = () => {
  const sample = () => {
    const blocks = [...document.querySelectorAll('.zd-reveal')]
    const sections = blocks.map((el) => {
      const style = getComputedStyle(el)
      const y = style.transform === 'none' ? 0 : new DOMMatrix(style.transform).m42
      return { opacity: Number(style.opacity), y }
    })
    if (sections.length > 1) {
      const first = sections[0]
      const last = sections.at(-1)
      if (first.opacity > last.opacity && first.y < last.y && last.y > 0) {
        window.staggered = true
        // Let the dashboard finish normally. On the second load hold the
        // proxies entrance mid-frame until the first real touch reaches it.
        if (document.querySelector('.zd-proxy-summary')) {
          const animations = blocks.flatMap((el) => el.getAnimations())
          for (const animation of animations) animation.pause()
          window.firstBlock = blocks[0]
          addEventListener(
            'touchmove',
            () => {
              window.interruptedReveal = blocks.some(
                (el) => Number(getComputedStyle(el).opacity) < 1,
              )
              for (const animation of animations) animation.play()
            },
            { once: true, passive: true, capture: true },
          )
          return
        }
      }
      if (sections.every(({ opacity, y }) => opacity === 1 && y === 0)) {
        window.revealed = true
        return
      }
    }
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
}

// Run in the page so CDP round trips can't skip the middle of a short transition.
const recordSlides = () => {
  const nav = document.querySelector('.zd-bottom-nav')
  const viewport = document.querySelector('.zd-mobile-viewport')
  const origin = nav.getBoundingClientRect()
  const slides = (window.slides = [])
  const proxyFrames = (window.proxyFrames = [])
  const key = (page) =>
    page.querySelector('.zd-mobile-legacy-settings') ? 'section' : page.dataset.tab
  let previous, previousLeaving
  const frame = () => {
    const pages = [...document.querySelectorAll('.mobile-dashboard')]
    const bar = nav.getBoundingClientRect()
    if (
      !nav.isConnected ||
      document.querySelectorAll('.zd-bottom-nav').length !== 1 ||
      bar.x !== origin.x ||
      bar.y !== origin.y ||
      bar.width !== origin.width ||
      bar.height !== origin.height ||
      (pages.length === 2 &&
        !nav.contains(document.elementFromPoint(innerWidth / 2, bar.y + bar.height / 2)))
    ) {
      throw new Error('Bottom navigation moved, duplicated or covered')
    }
    if (
      pages.length < 1 ||
      pages.length > 2 ||
      viewport.scrollLeft !== 0 ||
      window.scrollX !== 0 ||
      document.documentElement.scrollWidth > innerWidth ||
      document.body.scrollWidth > innerWidth ||
      pages.some((page) => page.querySelector('.zd-dashboard-scroll').scrollWidth > innerWidth) ||
      document.querySelector('#app-content').scrollWidth > innerWidth
    ) {
      throw new Error(`Unexpected page count or horizontal overflow: ${pages.length}`)
    }
    // Keep checking after the transition classes disappear to catch a replay.
    if (previous || pages.length === 2) {
      for (const section of viewport.querySelectorAll('.zd-reveal')) {
        const style = getComputedStyle(section)
        if (style.opacity !== '1' || style.transform !== 'none') {
          const tab = section.closest('.mobile-dashboard').dataset.tab
          throw new Error(`Unexpected section reveal: ${tab}`)
        }
      }
    }
    const groups = viewport.querySelector('.zd-proxy-groups')
    const providers = viewport.querySelector('.zd-providers')
    if (groups && providers) {
      const a = groups.getBoundingClientRect()
      const b = providers.getBoundingClientRect()
      if (a.top !== b.top || groups.inert === providers.inert || pages.length !== 1) {
        throw new Error('Invalid proxy view transition')
      }
      proxyFrames.push([a.left, b.left])
    }
    if (pages.length === 2) {
      const leaving = document.querySelector('.zd-mobile-page-leave-active')
      const entering = document.querySelector('.zd-mobile-page-enter-active')
      const phase = viewport.dataset.settling || 'drag'
      const committed = phase === 'commit'
      if (leaving?.inert !== committed || entering?.inert !== !committed) {
        throw new Error(`Invalid slide layers: ${phase}`)
      }
      for (const page of pages) {
        const rect = page.getBoundingClientRect()
        if (
          rect.y !== 0 ||
          Math.abs(rect.width - innerWidth) > 0.01 ||
          rect.height !== innerHeight ||
          getComputedStyle(page).opacity !== '1'
        ) {
          throw new Error(`Page shifted, resized or faded: ${page.dataset.tab}`)
        }
      }
      if (previous !== entering) {
        previous = entering
        previousLeaving = leaving
        slides.push({ pair: [key(leaving), key(entering)], frames: [] })
      } else if (previousLeaving !== leaving) {
        throw new Error('Outgoing page was remounted during the slide')
      }
      slides
        .at(-1)
        .frames.push([leaving.getBoundingClientRect().x, entering.getBoundingClientRect().x, phase])
    } else if (
      Math.abs(pages[0].getBoundingClientRect().x) > 0.5 ||
      viewport.scrollWidth > innerWidth
    ) {
      throw new Error(`Single page is off center or overflowing: ${pages[0].dataset.tab}`)
    }
    requestAnimationFrame(frame)
  }
  frame()
}

const run = async (width, height) => {
  const { call, evaluate, goto, close } = await browser.newPage({ width, height })
  await call('Emulation.setTouchEmulationEnabled', { enabled: true })
  const motion = (value) =>
    call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  await motion('no-preference')
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('config/disable-proxies-page-text-select', 'false')
      localStorage.setItem('config/show-overview-preview', 'true')
      localStorage.setItem('config/auto-connection-check', 'false')
      window.q = selector => document.querySelector(selector)
      window.errors = []
      window.clicks = 0
      ;(${recordEntrance})()
      addEventListener('click', () => clicks++, true)
      addEventListener('error', e => errors.push(e.message))
      addEventListener('unhandledrejection', e => errors.push(String(e.reason)))`,
  })
  const until = async (condition, interval = 100) => {
    const time = await waitFor(() => evaluate(`Boolean(${condition})`), { timeout: 5000, interval })
    assert.notEqual(time, null, `${width}px: ${condition}`)
  }
  const touch = (type, ...touchPoints) => call('Input.dispatchTouchEvent', { type, touchPoints })
  const holdAt = async (x, y, dx) => {
    // Chrome can buffer the last move until the next input. Give the held
    // position two samples within half a CSS pixel, without lifting the finger.
    await touch('touchMove', { x: x + dx - Math.sign(dx) * 0.5, y })
    await touch('touchMove', { x: x + dx, y })
    await until(
      `slides.at(-1)?.frames.some(([x, , phase]) => phase === 'drag' && Math.abs(x - ${dx}) < 1)`,
      10,
    )
  }
  const duringSlide = async (type, phase, to, action) => {
    // Check the actual input event, not just the frame before sending it to Chrome.
    await evaluate(`window.interruption = null
      addEventListener('${type}', () => {
        window.interruption = [
          q('.zd-mobile-viewport').dataset.settling,
          q('.zd-mobile-page-enter-active')?.dataset.tab,
          q('.zd-mobile-track').getAnimations().some(a => a.playState === 'running')
        ]
      }, { capture: true, passive: true, once: true })`)
    await action()
    assert.deepEqual(await evaluate('interruption'), [phase, to, true], `${width}px ${type}`)
  }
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
  const order = [...tabs, 'section']
  const nav = (key) => `.zd-nav-item:nth-of-type(${tabs.indexOf(key) + 1})`
  const proxyTab = (key) => `.zd-mobile-page-title .zd-proxy-tabs [data-view="${key}"]`
  let proxyView = 'groups'
  const idle = `document.querySelectorAll('.mobile-dashboard').length === 1 &&
    !q('[data-slide], [data-settling], .zd-mobile-page-enter-active, .zd-mobile-page-leave-active, .mobile-dashboard[inert]') &&
    getComputedStyle(q('.zd-mobile-track')).transform === 'none' &&
    !q('.zd-mobile-track').getAnimations().length`
  const checkView = async (key) => {
    await until(`location.hash === '#/mobile-${key}' &&
      q('${nav(key)}.is-active[aria-current="page"]') &&
      q('.mobile-dashboard[data-tab="${key}"]') && ${idle}`)
    if (key === 'proxies') {
      const content = proxyView === 'groups' ? '.zd-proxy-group' : '.zd-providers .zd-provider'
      await until(`q('${proxyTab(proxyView)}[aria-pressed="true"]') && q('${content}') &&
        q('.zd-proxy-track').childElementCount === 1 &&
        !q('.zd-proxy-track > [inert]') && !q('.zd-proxy-track').getAnimations().length &&
        q('.zd-proxy-track > *').getBoundingClientRect().left === 0`)
    }
    if (key === 'dashboard') {
      assert.equal(await evaluate(`q('.zd-providers, .zd-proxy-group, .zd-proxy-tabs')`), null)
    }
    assert.equal(await evaluate(`document.querySelectorAll('.zd-nav-item').length`), tabs.length)
    assert.ok(
      await evaluate(`[...document.querySelectorAll('.zd-reveal')].every(el =>
        getComputedStyle(el).opacity === '1' && getComputedStyle(el).transform === 'none')`),
    )
  }
  const checkSlides = async (expected, rebound = false) => {
    assert.deepEqual(await evaluate('errors'), [])
    const slides = await evaluate('slides.splice(0)')
    assert.deepEqual(
      slides.map((slide) => slide.pair),
      expected,
    )
    for (const { pair, frames } of slides) {
      const [from, to] = pair
      const direction = Math.sign(order.indexOf(to) - order.indexOf(from))
      const label = `${width}px ${from} → ${to}`
      let progress = 0
      for (const [outgoing, incoming, phase] of frames) {
        const moved = -direction * outgoing
        if (phase === 'return') {
          assert.ok(rebound && moved <= progress + 0.5 && moved >= -0.5, `${label}: rebound`)
        } else {
          assert.ok(moved >= progress - 0.5 && moved <= width + 0.5, `${label}: reversed`)
        }
        assert.ok(Math.abs(incoming - outgoing - direction * width) < 1, `${label}: gap or overlap`)
        progress = moved
      }
      if (rebound) {
        assert.ok(frames.some(([x, , phase]) => phase === 'return' && Math.abs(x) > 1))
        assert.ok(progress < 5, `${label}: did not return`)
        continue
      }
      const middle = frames.find(([x]) => Math.abs(x) > width / 5 && Math.abs(x) < width * 0.9)
      assert.ok(middle, `${label}: no simultaneous movement: ${JSON.stringify(frames)}`)
      const held = frames.findLast(([, , phase]) => phase === 'drag')?.[0] ?? 0
      assert.ok(
        frames.some(
          ([x, , phase]) =>
            phase === 'commit' && Math.abs(x) > Math.abs(held) + 1 && Math.abs(x) < width - 1,
        ),
        `${label}: missing movement after release`,
      )
    }
  }

  const backend = `hostname=127.0.0.1&port=${mock.port}&disableUpgradeCore=1`
  await goto(`${app.url}/index.html?${backend}#/mobile-dashboard`)
  await until(`window.revealed`)
  assert.equal(await evaluate('window.staggered'), true, `${width}px: missing initial reveal`)
  await checkView('dashboard')
  assert.deepEqual(await evaluate('errors'), [])
  console.log(`${width}px: 首页首次进入逐块浮现通过`)

  // Start a fresh document and interrupt its entrance with the first short swipe.
  await goto(`${app.url}/?${backend}#/mobile-proxies`)
  await until(`window.firstBlock && q('.zd-proxy-summary')`, 10)
  await evaluate(`(${recordSlides})()`)
  const summary = '.zd-proxy-summary'
  const metrics = '[aria-label="流量与连接统计"]'
  const group = '.zd-proxy-group:nth-child(2) .zd-proxy-group-toggle'
  const provider = '.zd-provider-toggle'
  const connections = '.zd-connections-summary'
  const rule = '.zd-rule-strip-body'
  const logs = '.zd-logs-topline'
  const settings = '.zd-mobile-settings-backend-hero'
  const settingsRow = 'button.zd-mobile-settings-row.zd-mobile-settings-category-row'
  const scrollTo = (selector) =>
    evaluate(`q('${selector}').scrollIntoView({ block: 'center', behavior: 'instant' })`)
  const scrollTop = () => evaluate(`q('.zd-dashboard-scroll').scrollTop`)
  const checkScroll = (top) => until(`Math.abs(q('.zd-dashboard-scroll').scrollTop - ${top}) <= 1`)
  const scrollPageToTop = async () => {
    // A real input cancels any pending reading-position restore. A bare
    // scrollTop write can be overwritten on the next animation frame.
    await call('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: 6,
      y: height / 2,
      deltaX: 0,
      deltaY: -10000,
    })
    await checkScroll(0)
  }
  const step = async (selector, dx, destination) => {
    const from = await evaluate(
      `q('.zd-mobile-legacy-settings') ? 'section' : q('.mobile-dashboard').dataset.tab`,
    )
    await gesture(selector, dx)
    await checkView(destination)
    await checkSlides(from === destination ? [] : [[from, destination]])
  }
  const switchProxyView = async (to, reduced = false) => {
    const before = await evaluate(`[location.hash, history.length, history.state.position]`)
    await gesture(proxyTab(to))
    proxyView = to
    await checkView('proxies')
    await checkSlides([])
    assert.deepEqual(
      await evaluate(`[location.hash, history.length, history.state.position]`),
      before,
    )
    const frames = await evaluate('proxyFrames.splice(0)')
    if (reduced) {
      assert.deepEqual(frames, [], 'reduced motion should switch immediately')
      return
    }
    const leaving = to === 'providers' ? 0 : 1
    assert.ok(
      frames.some(([x]) => x < -width * 0.1 && x > -width * 0.9),
      `missing slide to ${to}`,
    )
    let progress = 0
    for (const frame of frames) {
      const [x, y] = frame
      assert.ok(Math.abs(y - x - width) < 1 && x <= 0 && y >= 0, `proxy view gap: ${frame}`)
      assert.ok(Math.abs(frame[leaving]) >= progress - 0.5, `reversed slide to ${to}`)
      progress = Math.abs(frame[leaving])
    }
    assert.ok(progress > width * 0.9, `unfinished slide to ${to}`)
  }

  // Hold the touch at two distances. The URL and tab stay put until release,
  // and either the original page or the very same preview survives settlement.
  const dragSummary = async (dx, end = 'touchEnd') => {
    const next = dx > 0 ? 'dashboard' : 'connections'
    const commit = Math.abs(dx) >= 50 && end === 'touchEnd'
    const { x, y } = await evaluate(`(() => {
      window.original = q('.mobile-dashboard')
      const r = q('${summary}').getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })()`)
    await touch('touchStart', { x, y })
    for (const delta of [Math.sign(dx) * 24, dx]) {
      await holdAt(x, y, delta)
      assert.ok(
        await evaluate(`location.hash === '#/mobile-proxies' && q('${nav('proxies')}.is-active')`),
      )
    }
    await evaluate(`window.preview = q('.zd-mobile-page-enter-active'); true`)
    await touch(end)
    await checkView(commit ? next : 'proxies')
    assert.ok(await evaluate(`q('.mobile-dashboard') === ${commit ? 'preview' : 'original'}`))
    await checkSlides([['proxies', next]], !commit)
    console.log(`${width}px drag ${dx}px: ${commit ? next : 'rebound'} OK`)
  }

  await dragSummary(-35)
  assert.ok(await evaluate(`window.interruptedReveal && q('.zd-reveal') === firstBlock`))
  await until(`q('.zd-proxy-group') && !q('.zd-proxies-refresh').disabled`)
  await dragSummary(110, 'touchCancel')

  // Reverse direction without lifting: replace the neighbor at the origin
  // and use the final displacement to decide whether to commit.
  const startX = width / 2
  const startY = await evaluate(`q('${summary}').getBoundingClientRect().y + 32`)
  await touch('touchStart', { x: startX, y: startY })
  await holdAt(startX, startY, -80)
  await holdAt(startX, startY, 35)
  assert.deepEqual(await evaluate('slides.shift().pair'), ['proxies', 'connections'])
  await touch('touchEnd')
  await checkView('proxies')
  await checkSlides([['proxies', 'dashboard']], true)

  await dragSummary(-110)
  await step(connections, 110, 'proxies')
  // Traverse every edge in both directions, including the two non-wrapping ends.
  await dragSummary(110)
  await step('.zd-status-pill', -100, 'dashboard')
  await gesture('.zd-status-pill')
  await until(`q('.modal-open .drag-handle') && !q('.modal-enter-active')`)
  await gesture('.modal-open [aria-label="close"]')
  await until(`!q('.modal-open')`)
  await step('.zd-traffic-chart', -110, 'dashboard')
  await step(metrics, 110, 'dashboard')
  await step(metrics, -110, 'proxies')
  await step(proxyTab('providers'), -85, 'proxies')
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
  const settingsScroll = await scrollTop()
  assert.ok(settingsScroll > 0)
  await step(settingsRow, 110, 'logs')
  await step(logs, -110, 'settings')
  await checkScroll(settingsScroll)

  // A settings detail has the same selected tab but does not accept tab swipes.
  const checkSection = () =>
    until(`location.hash.startsWith('#/mobile-settings/section/') && q('.zd-mobile-legacy-settings') &&
      q('${nav('settings')}.is-active') && ${idle}`)
  await gesture(settingsRow)
  await checkSection()
  await checkSlides([['settings', 'section']])
  const sectionHash = await evaluate('location.hash')

  // The header must pop the detail. A second Back should reach the tab
  // before Settings, and Forward should still reach both original entries.
  await step('.zd-mobile-back-button', 0, 'settings')
  await checkScroll(settingsScroll)
  await evaluate('history.back()')
  await checkView('logs')
  await checkSlides([['settings', 'logs']])
  await evaluate('history.forward()')
  await checkView('settings')
  await checkSlides([['logs', 'settings']])
  await checkScroll(settingsScroll)
  await evaluate('history.forward()')
  await checkSection()
  assert.equal(await evaluate('location.hash'), sectionHash)
  await checkSlides([['settings', 'section']])
  await evaluate('history.back()')
  await checkView('settings')
  await checkSlides([['section', 'settings']])
  await checkScroll(settingsScroll)
  await gesture(settingsRow)
  await checkSection()
  await checkSlides([['settings', 'section']])
  await step(nav('logs'), 0, 'logs')
  await evaluate('history.back()')
  await checkSection()
  await checkSlides([['logs', 'section']])
  await gesture('.zd-mobile-page-title', 95)
  await checkSection()
  await step(nav('logs'), 0, 'logs')
  await step(logs, 110, 'rules')
  await evaluate(`q('.zd-dashboard-scroll').scrollTop = 1250`)
  await until(`q('.zd-dashboard-scroll').scrollTop === 1250`)
  await step(nav('connections'), 0, 'connections')
  await step(connections, -110, 'rules')
  await checkScroll(1250)
  await evaluate(`q('.zd-dashboard-scroll').scrollTop = 0`)
  await step(rule, 110, 'connections')
  await step(connections, 110, 'proxies')
  await step(summary, 110, 'dashboard')

  await step(nav('proxies'), 0, 'proxies')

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
  await checkSlides([['proxies', 'connections']])
  await step(connections, 110, 'proxies')
  await switchProxyView('providers')
  await step(proxyTab('groups'), 85, 'proxies')
  await step('.zd-provider-actions button', -90, 'proxies')
  await step('.zd-mobile-search-input', -95, 'proxies')
  await gesture('.zd-mobile-search-input')
  const query = 'provider-[0-6]'
  await call('Input.insertText', { text: query })
  await until(`document.querySelectorAll('.zd-provider').length === 7`)
  await gesture(provider)
  await until(`q('.zd-provider-nodes .zd-proxy-node')`)
  assert.equal(await evaluate(`getComputedStyle(q('${provider}')).userSelect`), 'text')
  await step('.zd-proxy-node-latency', -90, 'proxies')
  await step('.zd-proxy-node-main', -75, 'connections')
  await step(connections, 110, 'proxies')
  const middle = '[data-provider-key="provider-2"] .zd-provider-toggle'
  await scrollTo(middle)
  const providerScroll = await scrollTop()
  assert.ok(providerScroll > 0)
  await step(middle, 110, 'dashboard')
  await checkScroll(0)
  const dashboardScroll = await evaluate(`(() => {
    const page = q('.zd-dashboard-scroll')
    page.scrollTop = 32
    return page.scrollTop
  })()`)
  if (width === 320) assert.ok(dashboardScroll > 0)
  await step(metrics, -115, 'proxies')
  await checkScroll(providerScroll)
  assert.equal(await evaluate(`q('.zd-mobile-search-input').value`), query)
  assert.equal(await evaluate(`q('${provider}').ariaExpanded`), 'true')
  await scrollPageToTop()
  await switchProxyView('groups')
  assert.equal(await evaluate(`q('${group}').ariaExpanded`), 'false')
  await switchProxyView('providers')
  assert.equal(await evaluate(`q('.zd-mobile-search-input').value`), query)
  assert.equal(await evaluate(`q('${provider}').ariaExpanded`), 'true')
  await switchProxyView('groups')
  // Reverse before the first slide finishes. The same two panels must
  // stay adjacent and the final selection must be the only mounted panel.
  await gesture(proxyTab('providers'))
  await until(`proxyFrames.some(([x]) => x < -innerWidth / 5)`, 10)
  await gesture(proxyTab('groups'))
  await checkView('proxies')
  await checkSlides([])
  const reversal = await evaluate('proxyFrames.splice(0)')
  const turningPoint = Math.min(...reversal.map(([x]) => x))
  assert.ok(turningPoint > -width && turningPoint < -width / 5)
  assert.ok(reversal.at(-1)[0] > turningPoint + 1)
  assert.ok(reversal.every(([x, y]) => Math.abs(y - x - width) < 1))
  console.log(`${width}px: 标题点击双向过渡、提供商滑动直达首页/连接、搜索与展开及滚动恢复通过`)
  await evaluate(`q('.zd-dashboard-scroll').addEventListener('scrollend',
    () => window.scrollFinished = true, { once: true })`)
  await gesture(group, -65, -150)
  await until(`window.scrollFinished && q('.zd-dashboard-scroll').scrollTop > 0`)
  await checkView('proxies')
  const proxyScroll = await scrollTop()

  // Dispatch the two follow-up clicks inside Chrome as soon as the first route
  // resolves, so CDP round trips cannot put the final click after the slide.
  await gesture(nav('settings'))
  await until(`q('.zd-mobile-page-enter-active[data-tab="settings"]')`, 10)
  assert.deepEqual(
    await evaluate(`(async () => {
      q('${nav('dashboard')}').click()
      for (let i = 0; i < 8 && !q('${nav('dashboard')}.is-active'); i++) {
        await new Promise(requestAnimationFrame)
      }
      const queued = [location.hash.split('?')[0], q('.zd-mobile-page-enter-active')?.dataset.tab]
      q('${nav('rules')}').click()
      return queued
    })()`),
    ['#/mobile-dashboard', 'settings'],
  )
  await checkView('rules')
  await checkSlides([
    ['proxies', 'settings'],
    ['settings', 'rules'],
  ])
  await until(`Math.abs(q('.zd-nav-indicator').getBoundingClientRect().x -
    q('.zd-nav-item.is-active').getBoundingClientRect().x) < 1`)

  // Grab the original page during a rebound, then cancel the opposite drag.
  // Neither preview should navigate or enable a silent backend's logging.
  const logLevel = async () => (await (await fetch(`${mock.url}/configs`)).json())['log-level']
  await fetch(`${mock.url}/configs`, {
    method: 'PATCH',
    body: JSON.stringify({ 'log-level': 'silent' }),
  })
  await touch('touchStart', { x: startX, y: 42 })
  await holdAt(startX, 42, -35)
  await touch('touchEnd')
  await duringSlide('touchmove', 'return', 'logs', async () => {
    await touch('touchStart', { x: startX, y: 42 })
    await holdAt(startX, 42, 90)
  })
  await touch('touchCancel')
  await checkView('rules')
  await checkSlides(
    [
      ['rules', 'logs'],
      ['rules', 'connections'],
    ],
    true,
  )
  assert.equal(await logLevel(), 'silent')

  // Reversing back to the outgoing tab must not leave a duplicate or inert page.
  await gesture(nav('logs'))
  await until(`q('.zd-mobile-page-enter-active[data-tab="logs"]')`, 10)
  await duringSlide('click', 'commit', 'logs', () => gesture(nav('rules')))
  await checkView('rules')
  await checkSlides([
    ['rules', 'logs'],
    ['logs', 'rules'],
  ])

  // Start the next drag on the incoming header during a tap, then tap again
  // before the following swipe finishes. Neither route may grow a third layer.
  await gesture(nav('logs'))
  await until(
    `q('.zd-mobile-page-enter-active[data-tab="logs"]')?.getBoundingClientRect().x < innerWidth / 2`,
    10,
  )
  const x = width * 0.65
  await duringSlide('touchmove', 'commit', 'logs', async () => {
    await touch('touchStart', { x, y: 42 })
    await holdAt(x, 42, -105)
  })
  assert.equal(await logLevel(), 'info')
  await evaluate(`window.preview = q('.zd-mobile-page-enter-active'); true`)
  await touch('touchEnd')
  await checkView('settings')
  assert.ok(await evaluate(`q('.mobile-dashboard') === preview`))
  await checkSlides([
    ['rules', 'logs'],
    ['logs', 'settings'],
  ])
  await checkScroll(settingsScroll)
  await gesture(settingsRow, 110)
  await until(`q('[data-settling="commit"] .zd-mobile-page-enter-active[data-tab="logs"]')`, 10)
  await duringSlide('click', 'commit', 'logs', () => gesture(nav('rules')))
  await checkView('rules')
  await checkSlides([
    ['settings', 'logs'],
    ['logs', 'rules'],
  ])

  // Switch the system preference mid-slide, then check both taps and swipes.
  await gesture(nav('proxies'))
  await until(`slides[0]?.frames.some(([x]) => x > innerWidth / 5)`, 10)
  await motion('reduce')
  await until(`matchMedia('(prefers-reduced-motion: reduce)').matches`)
  await checkView('proxies')
  await checkScroll(proxyScroll)
  await checkSlides([['rules', 'proxies']])
  await gesture(nav('dashboard'))
  await checkView('dashboard')
  await checkScroll(dashboardScroll)
  await gesture(metrics, -110)
  await checkView('proxies')
  await checkScroll(proxyScroll)
  await checkSlides([])
  await scrollPageToTop()
  await switchProxyView('providers', true)
  await switchProxyView('groups', true)
  await motion('no-preference')
  await until(`matchMedia('(prefers-reduced-motion: no-preference)').matches`)
  await step(nav('dashboard'), 0, 'dashboard')
  await checkScroll(dashboardScroll)
  assert.deepEqual(await evaluate('errors'), [])

  // A fresh deep link has no Settings entry to pop. Replace the detail
  // in place and check that the parent still enters from the left.
  await goto(`${app.url}/index.html?${backend}${sectionHash}`)
  await until(`window.revealed && q('.zd-mobile-legacy-settings')`)
  await checkSection()
  assert.equal(await evaluate('history.state.back'), null)
  const historySlot = () => evaluate('[history.length, history.state.position]')
  const before = await historySlot()
  await evaluate(`(${recordSlides})()`)
  await step('.zd-mobile-back-button', 0, 'settings')
  assert.deepEqual(await historySlot(), before)
  console.log(`${width}px: 设置子页顶部返回、连续后退与前进、直达子页替换及过渡方向通过`)
  await close()
  console.log(`${width}px: 六页双向滑动、动画中接手势与点底栏、回弹、历史、滚动和减少动态效果通过`)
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
