// Run after building dist: node test/mobile-proxy-settings.mjs
import assert from 'node:assert/strict'
import { connectBrowser, waitFor } from './lib/cdp.mjs'
import { launchChrome } from './lib/chrome.mjs'
import { findFreePort } from './lib/ports.mjs'
import { DIST_DIR, serveDirectory } from './lib/static-server.mjs'
import { createMockServer } from './mock-server.mjs'

const mock = await createMockServer({ groups: 2, nodes: 80, providers: 2, connections: 0 })
const [parent, child] = mock.groupNames
const leaf = mock.proxies[child].now
Object.assign(mock.proxies[child], { type: 'Selector', hidden: true })
mock.proxies[parent].all.unshift(child)
mock.proxies[parent].now = child
await fetch(`${mock.url}/__mock/control`, {
  method: 'POST',
  body: JSON.stringify({ stableLatency: true, latencyValue: 321 }),
})

const app = await serveDirectory(DIST_DIR)
const port = await findFreePort()
const chrome = await launchChrome({ port })
const browser = await connectBrowser(port)

try {
  const { call, evaluate, goto } = await browser.newPage()
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('config/language', 'en-US')
      window.errors = []
      addEventListener('error', e => errors.push(e.message))
      addEventListener('unhandledrejection', e => errors.push(String(e.reason)))`,
  })
  const el = (selector) => `document.querySelector(${JSON.stringify(selector)})`
  const until = async (condition) => {
    const time = await waitFor(() => evaluate(`Boolean(${condition})`), { timeout: 8000 })
    assert.notEqual(time, null, condition)
  }
  const click = async (selector) => {
    await until(`(() => {
      const button = ${el(selector)}
      if (!button || button.disabled) return false
      button.scrollIntoView({ block: 'nearest' })
      const r = button.getBoundingClientRect()
      const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return button.contains(target)
    })()`)
    await evaluate(`${el(selector)}.click()`)
  }
  const dragText = async (selector) => {
    const { x, y } = await evaluate(`(() => {
      getSelection().removeAllRanges()
      const rect = ${el(selector)}.getBoundingClientRect()
      return { x: rect.left + 2, y: rect.top + rect.height / 2 }
    })()`)
    const mouse = (type, offset, buttons) =>
      call('Input.dispatchMouseEvent', {
        type,
        x: x + offset,
        y,
        button: 'left',
        buttons,
        clickCount: 1,
      })
    await mouse('mousePressed', 0, 1)
    await mouse('mouseMoved', 40, 1)
    await mouse('mouseReleased', 40, 0)
    assert.ok(await evaluate('getSelection().toString().length > 0'), selector)
  }
  const sheet = el('.zd-mobile-sheet')
  const input = el('#mobile-proxy-card-width')
  const list = el('.zd-proxy-node-list')
  const summary = el('.zd-proxy-summary-stat strong')
  const current = el(`[data-group-name="${parent}"] .zd-proxy-group-current`)
  const visibility = '.zd-proxy-group-visibility'
  const toggle = (label) => click(`[role="switch"][aria-label="${label}"]`)
  const settings = async () => {
    await click('.zd-proxies-settings')
    await until(`${sheet} && !${sheet}.getAnimations().length`)
    assert.ok(await evaluate(`${sheet}.scrollWidth <= ${sheet}.clientWidth`))
  }
  const closeSettings = async () => {
    await click('.zd-mobile-sheet-header button')
    await until(`!${sheet}`)
  }
  const setWidth = (width) =>
    evaluate(`(() => {
      const input = ${input}
      input.focus()
      input.value = '${width}'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.blur()
    })()`)
  const expand = async (name, columns) => {
    await click(`[data-group-name="${name}"] .zd-proxy-group-toggle`)
    await until(el('.panel-reveal-panel:not(.panel-reveal-moving) .zd-proxy-node'))
    const batch = el('.zd-proxy-node-batch')
    assert.equal(
      await evaluate(`getComputedStyle(${batch}).gridTemplateColumns.split(' ').length`),
      columns,
    )
    assert.equal(await evaluate(`${el('.zd-proxy-node')}.offsetHeight`), 52)
    assert.ok(await evaluate(`${list}.scrollWidth <= ${list}.clientWidth`))
    assert.equal(
      await evaluate(`!!${el('.zd-proxy-node .lucide-eye, .zd-proxy-node-name-view')}`),
      false,
    )
  }
  const collapse = async () => {
    await click('.is-expanded .zd-proxy-group-toggle')
    await until(`!${el('.panel-reveal-panel')}`)
  }
  const selectByName = async (group, name) => {
    await click(`.zd-proxy-node-name[title="${name}"]`)
    await until(el(`.is-current .zd-proxy-node-main:enabled .zd-proxy-node-name[title="${name}"]`))
    assert.equal(mock.proxies[group].now, name)
    assert.equal(await evaluate(`!!${sheet}`), false)
  }
  const checkScroll = async () => {
    const height = await evaluate(`${list}.scrollHeight`)
    await evaluate(`${list}.scrollTop = ${list}.scrollHeight`)
    await until(`${el('.zd-proxy-node-name[title="REJECT"]')}`)
    assert.equal(await evaluate(`${list}.scrollHeight`), height)
    assert.ok(
      await evaluate(`Math.abs(${el('.zd-proxy-node-name[title="REJECT"]')}.closest('article')
      .getBoundingClientRect().bottom - ${list}.getBoundingClientRect().bottom) <= 1`),
    )
  }

  await goto(
    `${app.url}/?hostname=127.0.0.1&port=${mock.port}&disableUpgradeCore=1#/mobile-proxies`,
  )
  await until(`${summary}?.textContent === '1' && ${current}`)
  assert.equal(await evaluate(`${current}.textContent.trim()`), child)
  await expand(parent, 2)
  await selectByName(parent, mock.nodeNames[0])
  await selectByName(parent, child)
  assert.equal(await evaluate(`getComputedStyle(${el('.zd-proxy-node-main')}).userSelect`), 'none')
  assert.equal(await evaluate(`document.querySelectorAll('.zd-proxy-provider-heading').length`), 0)
  await checkScroll()
  await collapse()

  await settings()
  assert.equal(await evaluate(`${input}.value`), '145')
  await setWidth(100)
  await click('#mobile-proxy-card-width + button')
  assert.equal(await evaluate(`${input}.value`), '145')
  await toggle('Group proxies by provider')
  await toggle('Manage hidden groups')
  await toggle('Show final outbound node')
  await toggle('Disable text selection on proxies page')
  await setWidth(220)
  await setWidth('')
  assert.equal(await evaluate(`${input}.value`), '220')
  await closeSettings()
  assert.equal(await evaluate(`${summary}.textContent`), '2')
  assert.equal(await evaluate(`${current}.textContent.trim()`), `${child} → ${leaf}`)
  await dragText('.zd-proxy-group-name')
  assert.equal(await evaluate(`${el('.zd-proxy-group-toggle')}.ariaExpanded`), 'false')
  await click(`[data-group-name="${child}"] ${visibility}`)
  await expand(parent, 1)
  assert.equal(await evaluate(`getComputedStyle(${el('.zd-proxy-node-main')}).userSelect`), 'text')
  assert.equal(
    await evaluate(`${el('.is-expanded .zd-proxy-group-current')}.textContent.trim()`),
    `${child} → ${leaf}`,
  )
  assert.deepEqual(
    await evaluate(
      `Array.from(document.querySelectorAll('.zd-proxy-provider-heading strong'), e => e.textContent)`,
    ),
    ['策略组', 'provider-0', 'provider-1', '其他'],
  )
  await dragText('.zd-proxy-provider-section:nth-child(2) .zd-proxy-node-name')
  await click(`.is-expanded ${visibility}`)
  await checkScroll()
  await collapse()
  assert.equal(mock.proxies[parent].now, child)
  await settings()
  await toggle('Manage hidden groups')
  await closeSettings()
  await until(`!${current} && ${summary}.textContent === '1'`)
  assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem('config/hidden-group-map'))`), {
    [child]: false,
    [parent]: true,
  })
  assert.deepEqual(await evaluate('window.errors'), [])

  await call('Emulation.setDeviceMetricsOverride', {
    width: 320,
    height: 640,
    deviceScaleFactor: 2,
    mobile: true,
  })
  await evaluate(
    `localStorage.setItem('config/proxy-card-size', 'small'); window.beforeReload = true`,
  )
  await call('Page.reload')
  await until(
    `!window.beforeReload && ${summary}?.textContent === '1' && !${current} && ${el(`[data-group-name="${child}"]`)}`,
  )
  await settings()
  assert.equal(await evaluate(`${input}.value`), '220')
  await click('#mobile-proxy-card-width + button')
  assert.equal(await evaluate(`${input}.value`), '130')
  await closeSettings()
  await expand(child, 2)
  await until(el('.zd-proxy-provider-heading'))
  await click('.zd-proxy-node-latency')
  await until(`${el('.zd-proxy-node-latency')}.textContent.includes('321 ms')`)
  assert.equal(mock.proxies[child].now, leaf)
  await selectByName(child, mock.nodeNames[0])
  await until(
    `${el('.is-expanded .zd-proxy-group-current')}.textContent.trim() === ${JSON.stringify(mock.nodeNames[0])}`,
  )
  await click('.is-expanded .zd-proxy-group-latency')
  await until(`${el('.is-expanded .zd-proxy-group-latency')}.disabled === false`)
  assert.equal(mock.proxies[mock.nodeNames[3]].history[0].delay, 321)
  await collapse()
  await settings()
  await toggle('Manage hidden groups')
  await closeSettings()
  await click(`[data-group-name="${child}"] ${visibility}`)
  await settings()
  await toggle('Manage hidden groups')
  await closeSettings()
  await until(`${summary}.textContent === '0'`)
  await click('.zd-mobile-empty button')
  await until(`${summary}.textContent === '2'`)
  assert.deepEqual(await evaluate('window.errors'), [])
  console.log(
    '手机代理设置回归通过：390px / 320px，分组、显隐、出口、文字选中、宽度、滚动、切换与测速',
  )
} finally {
  browser.close()
  await chrome.close()
  await app.close()
  await mock.close()
}
