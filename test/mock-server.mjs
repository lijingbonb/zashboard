/*
 * 模拟 mihomo 的 Clash API,用来造出「代理组特别多」的现场(见 issue #784)。
 *
 * 单独跑:
 *   node test/mock-server.mjs --groups 150 --nodes 60 --conns 300 --port 9999
 * 然后把面板指到 http://127.0.0.1:9999 即可(密码留空)。
 *
 * 也供移动端滚动、接入和 fixture 测试使用。
 */
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { loadClashFixture, validateClashFixture } from './lib/fixture-loader.mjs'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
}

const padNumber = (value) => String(value).padStart(2, '0')

const buildNodes = ({ nodes, fixture }) => {
  const regionLabels = fixture?.nodeRegions?.map((region) => region.label) ?? []

  if (fixture?.nodeNames?.length) {
    return fixture.nodeNames.map((name) => ({
      name,
      region: regionLabels.find((label) => name.startsWith(label)) ?? name.split('·')[0],
    }))
  }

  if (fixture?.nodeRegions?.length) {
    return fixture.nodeRegions.flatMap((region) =>
      Array.from({ length: region.count }, (_, index) => ({
        name: `${region.label}·${padNumber(index + 1)} ${region.flag ?? ''}`.trim(),
        region: region.label,
      })),
    )
  }

  return Array.from({ length: nodes }, (_, index) => ({
    name: `Node-${String(index).padStart(3, '0')} 🇭🇰`,
    region: '香港',
  }))
}

const buildNodeGroupMembers = ({ nodeGroups, nodes, nodeGroupRegions }) => {
  const regions = [...new Set(nodes.map((node) => node.region))]

  return new Map(
    nodeGroups.map((name) => {
      const region = nodeGroupRegions[name] ?? regions.find((label) => name.includes(label))
      const members = region
        ? nodes.filter((node) => node.region === region).map((node) => node.name)
        : nodes.map((node) => node.name)

      return [name, { region, members }]
    }),
  )
}

const buildFixture = ({
  groups = 150,
  nodes = 60,
  connections = 300,
  providers: providerCount = 4,
  logs,
  fixture,
}) => {
  const now = new Date().toISOString()
  const nodeRecords = buildNodes({ nodes, fixture })
  const nodeNames = nodeRecords.map((node) => node.name)
  const fixtureStrategyGroups = fixture?.strategyGroups ?? []
  const fixtureNodeGroups = fixture?.nodeGroups ?? []
  const usesFixtureGroups = fixtureStrategyGroups.length > 0 || fixtureNodeGroups.length > 0
  const strategyGroupNames = usesFixtureGroups
    ? fixtureStrategyGroups
    : Array.from({ length: groups }, (_, index) => `Group-${String(index).padStart(3, '0')}`)
  const nodeGroupNames = usesFixtureGroups ? fixtureNodeGroups : []
  const groupNames = [...strategyGroupNames, ...nodeGroupNames]
  const strategyGroupSet = new Set(strategyGroupNames)
  const nodeGroupSet = new Set(nodeGroupNames)
  const groupTypes = fixture?.groupTypes ?? []
  const nodeGroupMembers = buildNodeGroupMembers({
    nodeGroups: nodeGroupNames,
    nodes: nodeRecords,
    nodeGroupRegions: fixture?.nodeGroupRegions ?? {},
  })
  const proxies = {}

  nodeNames.forEach((name, i) => {
    proxies[name] = {
      name,
      type: 'Vmess',
      udp: true,
      xudp: false,
      alive: i % 7 !== 0,
      // 每 7 个留一个不可用的,好覆盖「隐藏不可用节点」这类分支
      history: [{ time: now, delay: i % 7 === 0 ? 0 : 50 + (i % 400) }],
      'provider-name': `provider-${i % providerCount}`,
    }
  })
  proxies.DIRECT = { name: 'DIRECT', type: 'Direct', udp: true, history: [], alive: true }
  proxies.REJECT = { name: 'REJECT', type: 'Reject', udp: false, history: [], alive: true }

  groupNames.forEach((name, i) => {
    let all
    let groupNow

    if (usesFixtureGroups) {
      if (strategyGroupSet.has(name)) {
        const nestedGroups = nodeGroupNames.length ? [...nodeGroupNames] : nodeNames
        all = [...new Set([...nestedGroups, 'DIRECT', 'REJECT'])]
        groupNow = nestedGroups[i % nestedGroups.length]
      } else {
        const members = nodeGroupMembers.get(name)?.members ?? nodeNames
        all = [...members, 'DIRECT', 'REJECT']
        groupNow = members[i % members.length]
      }
    } else {
      all = [...nodeNames, 'DIRECT', 'REJECT']
      groupNow = nodeNames[i % nodeNames.length]
    }

    proxies[name] = {
      name,
      type:
        usesFixtureGroups && groupTypes.length
          ? groupTypes[i % groupTypes.length]
          : i % 3 === 0
            ? 'Selector'
            : 'URLTest',
      now: groupNow,
      all,
      history: [
        {
          time: now,
          delay: usesFixtureGroups ? 60 + ((i * 37) % 280) : 80 + (i % 200),
        },
      ],
      alive: true,
      udp: true,
      hidden: false,
    }
  })
  proxies.GLOBAL = {
    name: 'GLOBAL',
    type: 'Selector',
    now: groupNames[0],
    all: [...groupNames, ...nodeNames, 'DIRECT', 'REJECT'],
    history: [],
    alive: true,
  }

  const providers = {}

  for (let i = 0; i < providerCount; i++) {
    const name = `provider-${i}`

    providers[name] = {
      name,
      type: 'Proxy',
      vehicleType: 'HTTP',
      updatedAt: now,
      proxies: nodeNames.filter((_, index) => index % providerCount === i).map((n) => proxies[n]),
      subscriptionInfo: { Upload: 1e9, Download: 5e10, Total: 1e12, Expire: 1893456000 },
    }
  }

  const connectionProfiles = fixture?.connectionProfiles ?? []
  const buildConnectionContext = (index) => {
    const profile = connectionProfiles[index % Math.max(connectionProfiles.length, 1)] ?? {}
    const strategyGroup = strategyGroupSet.has(profile.strategyGroup)
      ? profile.strategyGroup
      : (strategyGroupNames[index % Math.max(strategyGroupNames.length, 1)] ??
        nodeGroupNames[index % Math.max(nodeGroupNames.length, 1)] ??
        groupNames[0])
    const strategyMembers =
      proxies[strategyGroup]?.all.filter((name) => nodeGroupSet.has(name)) ?? []
    const explicitNodeGroup = nodeGroupSet.has(profile.nodeGroup) ? profile.nodeGroup : null
    const regionNodeGroup = profile.nodeRegion
      ? nodeGroupNames.find((name) => nodeGroupMembers.get(name)?.region === profile.nodeRegion)
      : null
    const nodeGroup =
      (strategyMembers.includes(explicitNodeGroup) && explicitNodeGroup) ||
      (strategyMembers.includes(regionNodeGroup) && regionNodeGroup) ||
      strategyMembers[index % Math.max(strategyMembers.length, 1)] ||
      explicitNodeGroup ||
      regionNodeGroup ||
      nodeGroupNames[index % Math.max(nodeGroupNames.length, 1)] ||
      strategyGroup
    const members = nodeGroupMembers.get(nodeGroup)?.members ?? nodeNames
    const node = members[index % Math.max(members.length, 1)] ?? 'DIRECT'

    return {
      profile,
      node,
      nodeGroup: nodeGroupSet.has(nodeGroup) ? nodeGroup : undefined,
      strategyGroup,
    }
  }
  const activeConnections = connectionProfiles.length
    ? Array.from({ length: connections }, (_, index) => {
        const { profile, node, nodeGroup, strategyGroup } = buildConnectionContext(index)
        const host = profile.host ?? `example-${index}.com`

        return {
          id: `conn-${index}`,
          metadata: {
            network: profile.network ?? 'tcp',
            type: profile.type ?? 'HTTP',
            sourceIP: profile.sourceIP ?? '192.168.1.2',
            destinationIP: profile.destinationIP ?? '1.1.1.1',
            sourcePort: String(profile.sourcePort ?? 10000 + index),
            destinationPort: String(profile.destinationPort ?? 443),
            host,
            sniffHost: profile.sniffHost ?? host,
            process: profile.process ?? 'chrome',
            processPath: profile.processPath ?? '',
            inboundUser: profile.inboundUser ?? '',
            inboundName: profile.inboundName ?? '',
            inboundPort: String(profile.inboundPort ?? ''),
            remoteDestination: profile.remoteDestination ?? '',
            destinationGeoIP: profile.destinationGeoIP ?? '',
            destinationIPASN: profile.destinationIPASN ?? '',
            dnsMode: profile.dnsMode ?? 'normal',
            smartBlock: profile.smartBlock ?? '',
          },
          upload: (profile.upload ?? 12_000) * (index + 1),
          download: (profile.download ?? 86_000) * (index + 1),
          start: new Date(Date.now() - (index % 90) * 60_000).toISOString(),
          chains: [node, nodeGroup, strategyGroup].filter(Boolean),
          rule: profile.rule ?? 'DomainSuffix',
          rulePayload: profile.rulePayload ?? 'example.com',
        }
      })
    : Array.from({ length: connections }, (_, i) => ({
        id: `conn-${i}`,
        metadata: {
          network: 'tcp',
          type: 'HTTP',
          sourceIP: '192.168.1.2',
          destinationIP: '1.1.1.1',
          sourcePort: `${10000 + i}`,
          destinationPort: '443',
          host: `example-${i}.com`,
          process: 'chrome',
        },
        upload: 1000 * i,
        download: 5000 * i,
        start: now,
        chains: [
          nodeNames[i % nodeNames.length],
          groupNames[i % groupNames.length],
          groupNames[(i + 1) % groupNames.length],
        ],
        rule: 'DomainSuffix',
        rulePayload: 'example.com',
      }))

  const logTemplates = fixture?.logTemplates ?? []
  const logCount = logs ?? fixture?.counts?.logs ?? 0
  const logEntries = Array.from({ length: logCount }, (_, index) => {
    const template = logTemplates[index % Math.max(logTemplates.length, 1)]
    const context = connectionProfiles.length
      ? buildConnectionContext(index)
      : {
          profile: {},
          node: nodeNames[index % Math.max(nodeNames.length, 1)] ?? 'DIRECT',
          nodeGroup: nodeGroupNames[index % Math.max(nodeGroupNames.length, 1)],
          strategyGroup:
            strategyGroupNames[index % Math.max(strategyGroupNames.length, 1)] ??
            nodeGroupNames[index % Math.max(nodeGroupNames.length, 1)],
        }
    const { profile, node, nodeGroup, strategyGroup } = context
    const replacements = {
      '{host}': profile.host ?? `example-${index}.com`,
      '{destIP}': profile.destinationIP ?? '1.1.1.1',
      '{sourceIP}': profile.sourceIP ?? '192.168.1.2',
      '{sourcePort}': String(10_000 + index),
      '{node}': node,
      '{chain}': [node, nodeGroup, strategyGroup].filter(Boolean).join(' → '),
      '{rule}': profile.rulePayload ?? 'example',
      '{index}': String(index + 1),
    }

    let payload = template?.payload ?? '[TCP] dial example.com --> DIRECT'
    for (const [token, value] of Object.entries(replacements)) {
      payload = payload.replaceAll(token, value)
    }

    return { type: template?.type ?? 'info', payload }
  })

  return {
    proxies,
    providers,
    nodeNames,
    groupNames,
    nodeGroupMembers,
    activeConnections,
    logEntries,
    logSettings: {
      burst: Math.min(Number(fixture?.logs?.burst) || 80, logEntries.length),
      intervalMs: Number(fixture?.logs?.intervalMs) || 500,
    },
  }
}

// 手写 WebSocket 文本帧,省掉一个 ws 依赖
const websocketFrame = (text) => {
  const payload = Buffer.from(text)
  let header

  if (payload.length < 126) {
    header = Buffer.from([0x81, payload.length])
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x81
    header[1] = 126
    header.writeUInt16BE(payload.length, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x81
    header[1] = 127
    header.writeBigUInt64BE(BigInt(payload.length), 2)
  }

  return Buffer.concat([header, payload])
}

export const createMockServer = async ({
  port = 0,
  groups,
  nodes,
  connections,
  rules = [],
  ruleProviders = {},
  providers: providerCount,
  logs,
  fixture,
  fixturePath,
  logIntervalMs,
} = {}) => {
  const loadedFixture = fixturePath
    ? loadClashFixture(fixturePath)
    : fixture
      ? validateClashFixture(fixture)
      : undefined
  const hasFixtureGroups =
    loadedFixture?.strategyGroups?.length > 0 || loadedFixture?.nodeGroups?.length > 0
  const hasFixtureNodes =
    loadedFixture?.nodeNames?.length > 0 || loadedFixture?.nodeRegions?.length > 0

  if (hasFixtureGroups && groups !== undefined) {
    throw new Error('fixture 已定义策略组或节点组，不能用 groups 参数覆盖')
  }
  if (hasFixtureNodes && nodes !== undefined) {
    throw new Error('fixture 已定义节点名或节点地区，不能用 nodes 参数覆盖')
  }

  const effectiveGroups = groups ?? 150
  const effectiveNodes = nodes ?? 60
  const effectiveConnections = connections ?? loadedFixture?.counts?.connections ?? 300
  const effectiveProviders = providerCount ?? loadedFixture?.counts?.providers ?? 4
  const effectiveLogs = logs ?? loadedFixture?.counts?.logs ?? 0
  const fixtureData = buildFixture({
    groups: effectiveGroups,
    nodes: effectiveNodes,
    connections: effectiveConnections,
    providers: effectiveProviders,
    logs: effectiveLogs,
    fixture: loadedFixture,
  })
  const { proxies, providers, nodeNames, activeConnections, logEntries, logSettings } = fixtureData
  const effectiveLogIntervalMs = logIntervalMs ?? logSettings.intervalMs

  /*
   * 测试移动端节点测速时，可以在运行时调整延迟：
   * - stableLatency:关掉「每次拉 /proxies 都换一批延迟」,这样测速时新写进去的值才好辨认;
   * - latencyDelayMs:让单节点测速慢一点,才采得到「乐观写入」的中间态。
   */
  const control = { stableLatency: false, latencyDelayMs: 0, latencyValue: 999 }
  let fetchCount = 0

  const configs = {
    port: 7890,
    'socks-port': 7891,
    'mixed-port': 7890,
    mode: 'rule',
    'log-level': 'info',
    'allow-lan': false,
    tun: { enable: false, stack: 'gVisor' },
    'mode-list': ['rule', 'global', 'direct'],
  }

  const rollLatencies = () => {
    if (control.stableLatency) return

    fetchCount++
    for (const name of nodeNames) {
      const node = proxies[name]

      if (node.history.length) {
        node.history = [{ time: new Date().toISOString(), delay: 100 + ((fetchCount * 7) % 300) }]
      }
    }
  }

  const json = (res, data) => {
    res.writeHead(200, { 'content-type': 'application/json', ...CORS })
    res.end(JSON.stringify(data))
  }

  const readBody = (req) =>
    new Promise((resolve) => {
      let body = ''

      req.on('data', (chunk) => (body += chunk))
      req.on('end', () => {
        try {
          resolve(JSON.parse(body))
        } catch {
          resolve({})
        }
      })
    })

  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')

    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS)
      return res.end()
    }

    // 测试脚本用来切换上面那两个开关
    if (pathname === '/__mock/control') {
      Object.assign(control, await readBody(req))
      return json(res, control)
    }

    if (pathname === '/version') return json(res, { version: 'v1.19.0', meta: true })
    if (pathname === '/configs') {
      // 跟 mihomo 的 PATCH 一样:没送到的字段保持原样,tun 里的子字段也是
      if (req.method === 'PATCH') {
        const patch = await readBody(req)

        Object.assign(configs, patch, patch.tun ? { tun: { ...configs.tun, ...patch.tun } } : {})
      }

      return json(res, configs)
    }
    if (pathname === '/proxies') {
      rollLatencies()
      return json(res, { proxies })
    }
    if (pathname === '/providers/proxies') {
      if (control.providersFailed) {
        res.writeHead(503, CORS)
        return res.end()
      }
      return json(res, { providers })
    }
    const providerRequest = pathname.match(
      /^\/providers\/proxies\/([^/]+)(?:\/(?:([^/]+)\/)?healthcheck)?$/,
    )
    if (providerRequest) {
      const provider = providers[decodeURIComponent(providerRequest[1])]
      if (provider && req.method === 'PUT') {
        provider.updatedAt = new Date().toISOString()
        return json(res, {})
      }
      if (provider && req.method === 'GET' && pathname.endsWith('/healthcheck')) {
        const nodeName = providerRequest[2] && decodeURIComponent(providerRequest[2])
        for (const node of provider.proxies) {
          if (!nodeName || node.name === nodeName) {
            node.history = [{ time: new Date().toISOString(), delay: control.latencyValue }]
          }
        }
        return setTimeout(() => json(res, { delay: control.latencyValue }), control.latencyDelayMs)
      }
    }
    if (pathname === '/providers/rules') return json(res, { providers: ruleProviders })
    if (pathname === '/rules') return json(res, { rules })

    // 单节点测速会更新内核里的 history,随后页面重新 GET /proxies 才能看到排序变化。
    // mock 也保留这个语义,否则只能测到请求成功,覆盖不到「测速后重排」这条真实链路。
    const proxyMatch = pathname.match(/^\/proxies\/([^/]+)\/delay$/)
    const testedProxyName = proxyMatch && decodeURIComponent(proxyMatch[1])

    if (testedProxyName && proxies[testedProxyName]) {
      proxies[testedProxyName].history = [
        { time: new Date().toISOString(), delay: control.latencyValue },
      ]
    }

    // 测速类端点(节点 / 组 / provider healthcheck)
    if (pathname.endsWith('/delay') || pathname.includes('/healthcheck')) {
      return setTimeout(() => json(res, { delay: control.latencyValue }), control.latencyDelayMs)
    }

    if (pathname.startsWith('/proxies/') && req.method === 'PUT') {
      const groupName = decodeURIComponent(pathname.slice('/proxies/'.length))
      const { name } = await readBody(req)

      if (proxies[groupName] && name) {
        proxies[groupName].now = name
      }

      return json(res, {})
    }

    if (pathname === '/connections' && req.method === 'DELETE') {
      activeConnections.splice(0, activeConnections.length)
      return json(res, {})
    }

    if (pathname.startsWith('/connections/') && req.method === 'DELETE') {
      let connectionId = decodeURIComponent(pathname.slice('/connections/'.length))

      if (connectionId.startsWith('smart/')) {
        connectionId = connectionId.slice('smart/'.length)
      }

      const index = activeConnections.findIndex((connection) => connection.id === connectionId)
      if (index >= 0) activeConnections.splice(index, 1)

      return json(res, {})
    }

    return json(res, {})
  })

  // 关服务时要主动断掉这些长连接,否则 server.close() 会一直等着它们
  const liveSockets = new Set()

  server.on('upgrade', (req, socket) => {
    liveSockets.add(socket)
    socket.on('close', () => liveSockets.delete(socket))
    const accept = createHash('sha1')
      .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64')

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    )

    const parsedUrl = new URL(req.url, 'http://localhost')
    const { pathname } = parsedUrl
    let tick = 0
    const intervals = new Set()
    const timeouts = new Set()

    const cleanup = () => {
      for (const timer of intervals) clearInterval(timer)
      for (const timer of timeouts) clearTimeout(timer)
      intervals.clear()
      timeouts.clear()
    }

    const send = (data) => {
      try {
        socket.write(websocketFrame(JSON.stringify(data)))
      } catch {
        cleanup()
      }
    }

    const repeat = (callback, interval) => {
      const timer = setInterval(callback, interval)
      intervals.add(timer)
    }

    const later = (callback, delay) => {
      const timer = setTimeout(() => {
        timeouts.delete(timer)
        callback()
      }, delay)
      timeouts.add(timer)
    }

    if (pathname.startsWith('/connections')) {
      const sendConnections = () => {
        tick++
        send({
          downloadTotal: 1e9 + tick * 1e6,
          uploadTotal: 1e8,
          memory: 1e8,
          connections: activeConnections.map((connection) => ({
            ...connection,
            download: connection.download + tick * 1000,
            upload: connection.upload + tick * 100,
          })),
        })
      }

      sendConnections()
      repeat(sendConnections, 1000)
    } else if (pathname.startsWith('/traffic')) {
      send({ up: 1e6, down: 5e6 })
      repeat(() => send({ up: 1e6, down: 5e6 }), 1000)
    } else if (pathname.startsWith('/memory')) {
      send({ inuse: 1e8, oslimit: 0 })
      repeat(() => send({ inuse: 1e8, oslimit: 0 }), 1000)
    } else if (pathname.startsWith('/logs')) {
      const levelOrder = {
        trace: 0,
        debug: 1,
        info: 2,
        warning: 3,
        error: 4,
        fatal: 5,
        panic: 6,
        silent: 99,
      }
      const requestedLevel = parsedUrl.searchParams.get('level') || 'info'
      const threshold = levelOrder[requestedLevel] ?? levelOrder.info
      const entries =
        threshold >= levelOrder.silent
          ? []
          : logEntries.filter((entry) => (levelOrder[entry.type] ?? levelOrder.info) >= threshold)

      if (entries.length) {
        let cursor = 0
        const sendNextLog = () => {
          send(entries[cursor % entries.length])
          cursor++
        }
        const burst = Math.min(logSettings.burst, entries.length)

        for (let index = 0; index < burst; index++) {
          later(sendNextLog, index * 12)
        }
        repeat(sendNextLog, effectiveLogIntervalMs)
      }
    }

    socket.on('close', cleanup)
    socket.on('error', cleanup)
  })

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))

  const actualPort = server.address().port

  return {
    ...fixtureData,
    server,
    url: `http://127.0.0.1:${actualPort}`,
    port: actualPort,
    close: () =>
      new Promise((resolve) => {
        for (const socket of liveSockets) socket.destroy()
        liveSockets.clear()
        server.closeAllConnections?.()
        server.close(resolve)
      }),
  }
}

const isDirectRun =
  process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])

if (isDirectRun) {
  const { values } = parseArgs({
    options: {
      port: { type: 'string', default: '9999' },
      groups: { type: 'string' },
      nodes: { type: 'string' },
      conns: { type: 'string' },
      logs: { type: 'string' },
      fixture: { type: 'string' },
      'log-interval': { type: 'string' },
    },
  })
  const mock = await createMockServer({
    port: Number(values.port),
    groups: values.groups ? Number(values.groups) : undefined,
    nodes: values.nodes ? Number(values.nodes) : undefined,
    connections: values.conns ? Number(values.conns) : undefined,
    logs: values.logs ? Number(values.logs) : undefined,
    fixturePath: values.fixture,
    logIntervalMs: values['log-interval'] ? Number(values['log-interval']) : undefined,
  })

  console.log(
    `mock clash api → ${mock.url}  (groups=${mock.groupNames.length} nodes=${mock.nodeNames.length} conns=${mock.activeConnections.length} logs=${mock.logEntries.length}${values.fixture ? ` fixture=${values.fixture}` : ''})`,
  )
}
