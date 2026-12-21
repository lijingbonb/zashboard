import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { validateClashFixture } from './lib/fixture-loader.mjs'
import { createMockServer } from './mock-server.mjs'

const fixturePath = fileURLToPath(new URL('./fixtures/clash-demo.json', import.meta.url))
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'))
const mock = await createMockServer({ port: 0, fixturePath })

try {
  assert.equal(mock.groupNames.length, 36, '策略组 + 节点组数量')
  assert.equal(mock.nodeNames.length, 72, '节点数量')
  assert.equal(mock.activeConnections.length, 80, '连接数量')
  assert.equal(mock.logEntries.length, 180, '日志数量')

  for (const name of mock.groupNames) {
    const group = mock.proxies[name]
    assert.ok(group, `缺少组 ${name}`)
    assert.ok(group.all.includes(group.now), `${name} 当前节点不在成员里`)
  }

  const regionExpectations = [
    ['ALL·香港地区', '香港'],
    ['香港·优选', '香港'],
    ['ALL·狮城地区', '新加坡'],
    ['日本·移联01', '日本'],
    ['美国·洛杉矶', '美国'],
  ]

  for (const [groupName, region] of regionExpectations) {
    const members = mock.proxies[groupName].all.filter(
      (name) => name !== 'DIRECT' && name !== 'REJECT',
    )
    assert.ok(members.length > 0, `${groupName} 没有节点`)
    assert.ok(
      members.every((name) => name.startsWith(region)),
      `${groupName} 混入了其他地区节点`,
    )
  }

  const profilesByHost = new Map(
    fixture.connectionProfiles.map((profile) => [profile.host, profile]),
  )

  for (const connection of mock.activeConnections) {
    const [node, nodeGroup, strategyGroup] = connection.chains
    const profile = profilesByHost.get(connection.metadata.host)

    assert.ok(profile, `${connection.id} 的域名没有对应 profile`)
    assert.equal(nodeGroup, profile.nodeGroup, `${connection.id} 节点组不一致`)
    assert.equal(strategyGroup, profile.strategyGroup, `${connection.id} 策略组不一致`)
    assert.ok(mock.proxies[nodeGroup].all.includes(node), `${connection.id} 节点不属于节点组`)
    assert.ok(
      mock.proxies[strategyGroup].all.includes(nodeGroup),
      `${connection.id} 节点组不属于策略组`,
    )
  }

  for (const entry of mock.logEntries) {
    assert.equal(typeof entry.payload, 'string')
    assert.ok(entry.payload.length > 0)
    assert.ok(!/\{[^}]+\}/.test(entry.payload), `日志模板还有未替换变量：${entry.payload}`)
  }

  assert.throws(() => validateClashFixture({ nodeRegions: [null] }), /nodeRegions/)
  assert.throws(() => validateClashFixture({ connectionProfiles: [null] }), /connectionProfiles/)
  assert.throws(() => validateClashFixture({ counts: { connections: -1 } }), /counts\.connections/)
  assert.throws(() => validateClashFixture({ logs: { intervalMs: 0 } }), /logs\.intervalMs/)
  assert.throws(() => validateClashFixture({ logTemplates: [{ payload: 123 }] }), /logTemplates/)
  await assert.rejects(createMockServer({ fixturePath, groups: 1 }), /不能用 groups/)

  await fetch(`${mock.url}/connections/conn-1`, { method: 'DELETE' })
  assert.equal(mock.activeConnections.length, 79, '删除单条连接')
  await fetch(`${mock.url}/connections`, { method: 'DELETE' })
  assert.equal(mock.activeConnections.length, 0, '清空连接')

  const defaultMock = await createMockServer({ port: 0 })
  try {
    assert.equal(defaultMock.groupNames.length, 150)
    assert.equal(defaultMock.nodeNames.length, 60)
    assert.equal(defaultMock.activeConnections.length, 300)
    assert.equal(defaultMock.logEntries.length, 0)
  } finally {
    await defaultMock.close()
  }

  console.log('fixture 回归通过：36 组 / 72 节点 / 80 连接 / 180 日志')
} finally {
  await mock.close()
}
