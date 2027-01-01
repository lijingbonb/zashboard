import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'
import * as ipaddr from 'ipaddr.js'

const LEVEL_PRIORITY: Record<string, number> = {
  [LOG_LEVEL.Trace]: 0,
  [LOG_LEVEL.Debug]: 1,
  [LOG_LEVEL.Info]: 2,
  [LOG_LEVEL.Warning]: 3,
  warn: 3,
  [LOG_LEVEL.Error]: 4,
  [LOG_LEVEL.Fatal]: 5,
  [LOG_LEVEL.Panic]: 6,
}

export const logPriority = (level: string) =>
  LEVEL_PRIORITY[level.toLowerCase()] ?? LEVEL_PRIORITY[LOG_LEVEL.Info]

type LogConnection = {
  network: string
  source: string
  isProcess: boolean
  port?: string
  details: string
}

const parseConnection = (payload: string): LogConnection | null => {
  const match = payload.match(
    /^\[(TCP|UDP)\]\s+((?:\d{1,3}\.){3}\d{1,3}|\[[^\]]+\])(?:\s+\([^)]+\)\s*)?:(\d{1,5})(?=[\s(]|$)/i,
  )
  if (!match) {
    // Internal connections can start with just a process, e.g. "[TCP] mihomo --> …".
    const direct = payload.match(/^\[(TCP|UDP)\]\s+([\w.-]+)\s+-->\s*(\S[\s\S]*)$/i)
    if (!direct) return null
    const [, network, source, details] = direct
    const isProcess = !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(source)
    return { network, source, isProcess, details }
  }
  const [prefix, network, ip, port] = match

  // Parentheses in the destination or rule belong to the original message.
  const process = payload.slice(prefix.length).match(/^\s*\(([^()]+)\)\s*-->\s*(\S[\s\S]*)$/)
  const name = process?.[1].replace(/(?:^|,)\s*uid\s*=\s*\d+\s*$/i, '').trim()
  if (process && name) return { network, source: name, isProcess: true, details: process[2] }
  return { network, source: ip, isProcess: false, port, details: payload }
}

// Batches reuse log objects. Cache misses too, without retaining evicted records or reusing seq
// numbers from a previous backend session.
const connections = new WeakMap<LogWithSeq, LogConnection | null>()

export const getLogConnection = (log: LogWithSeq) => {
  const cached = connections.get(log)
  if (cached !== undefined) return cached
  const connection = parseConnection(log.payload)
  connections.set(log, connection)
  return connection
}

const SYSTEM_PROCESS = '系统 / 其他'

const processName = (log: LogWithSeq) => {
  const connection = getLogConnection(log)
  return connection?.isProcess ? connection.source : ''
}

// Keep normalized host matches available to search without grouping by host.
const normalizeHost = (endpoint: string): string | undefined => {
  const bracketed = endpoint.match(/^\[([^\]]+)\](?::\d{1,5})?$/)
  // A bare IPv6 address can end in a decimal-looking hextet. Only strip a port
  // from IPv6 when the brackets explicitly delimit the address.
  if (bracketed || endpoint.indexOf(':') !== endpoint.lastIndexOf(':')) {
    const address = bracketed?.[1] ?? endpoint
    if (!ipaddr.IPv6.isValid(address)) return
    return ipaddr.IPv6.parse(address).toString()
  }

  const host = endpoint.replace(/:\d{1,5}$/, '').replace(/\.$/, '').toLowerCase()
  if (/^[\d.]+$/.test(host)) {
    if (ipaddr.IPv4.isValidFourPartDecimal(host)) return host
    return
  }
  // Require a host marker for single labels so rule text like "match" isn't a target.
  if (!/[.:]/.test(endpoint) && host !== 'localhost') return
  if (host.length > 253 || !/^[\p{L}\p{M}\p{N}_.-]+$/u.test(host)) return
  if (host.split('.').some((part) => !part || part.length > 63 || /^-|-$/.test(part))) return
  return host
}

// Match only destination fields. In "dial host --> node" the arrow points at
// the selected proxy; in a connection record it points at the destination.
const hostPatterns = [
  /^\[(?:TCP|UDP)\]\s+dial\s+(\S+)\s+-->/i,
  /-->\s*(\S+)/,
  /^\[(?:TCP|UDP)\]\s+(?:dial|connection to|close)\s+(\S+)/i,
  /^\[(?:TCP|UDP)\]\s+(\S+)\s+dial\b/i,
  /^\[DNS\]\s+(?:resolve|cache hit|(?:fallback )?query for)\s+(\S+)/i,
  /^\[HTTP\]\s+tunnel\s+(\S+)/i,
  /^\[Rule\]\s+evaluate\s+(\S+)/i,
]

const parseLogTarget = (payload: string) => {
  for (const pattern of hostPatterns) {
    const match = payload.match(pattern)
    if (!match) continue
    const value = match[1]
    const endpoint = value.match(/^[a-z][\w+.-]*:\/\/([^/?#]+)/i)?.[1] ?? value
    const host = normalizeHost(endpoint)
    if (!host) continue
    return {
      host: host.toLowerCase(),
      endpoint,
      start: (match.index ?? 0) + match[0].indexOf(endpoint),
    }
  }
  return null
}

const logTargets = new WeakMap<LogWithSeq, ReturnType<typeof parseLogTarget>>()

const getLogTarget = (log: LogWithSeq) => {
  const cached = logTargets.get(log)
  if (cached !== undefined) return cached
  const target = parseLogTarget(log.payload)
  logTargets.set(log, target)
  return target
}

// Search uses the normalized host; only the nested card includes the original port.
export const getLogHost = (log: LogWithSeq) => getLogTarget(log)?.host ?? ''

export const getNestedLogDetails = (log: LogWithSeq) => {
  const { payload } = log
  const connection = getLogConnection(log)
  const target = getLogTarget(log)
  const protocol = payload.match(/^\[(TCP|UDP|DNS|HTTP|Rule)\]\s+/i)
  // Skip the source prefix only when the arrow belongs to a recognized connection.
  const arrow = connection ? payload.indexOf('-->') : -1
  const start = arrow < 0 ? (protocol?.[0].length ?? 0) : arrow + 3
  let detail = payload.slice(start).trim()
  let title = '其他日志'
  if (target) {
    const { endpoint, host } = target
    title = host.includes(':') && !endpoint.startsWith('[') ? `[${endpoint}]` : endpoint
    // Keep action text on either side of the target, including the node in "dial host --> node".
    const before = payload.slice(start, target.start).trim()
    const after = payload.slice(target.start + endpoint.length).trim()
    detail = [before, after].filter(Boolean).join(' ')
  }

  const using = detail.match(/(?:^|\s)using\s+(.+)$/i)
  const policy = using?.[1].replace(/^(.+?)\s*\[(.+)\]$/, '$1 · $2') ?? ''
  if (using) detail = detail.slice(0, using.index).trimEnd()
  if (policy) {
    detail = detail.replace(/\b(RuleSet)\s*\((?:[^()]|\([^()]*\))*\)/gi, '$1')
    if (/^match\s+RuleSet$/i.test(detail)) detail = ''
  }
  return { title, detail, policy, network: connection?.network ?? protocol?.[1] }
}

export const matchesLogGroup = (log: LogWithSeq, keyword: string) =>
  (processName(log) || SYSTEM_PROCESS).toLowerCase().includes(keyword) ||
  (getLogHost(log) || '其他 / 无域名').includes(keyword)

export type LogProcessGroup = {
  key: string
  name: string
  logs: LogWithSeq[]
  warningCount: number
  errorCount: number
}

const processNameOrder = new Intl.Collator('zh-CN', { numeric: true })

export const groupLogsByProcess = (logs: LogWithSeq[]) => {
  // The feed is newest first. Sort only the groups, preserving global seq order inside each.
  const groups = new Map<string, LogProcessGroup>()
  for (const log of logs) {
    const name = processName(log)
    let group = groups.get(name)
    if (!group) {
      group = {
        key: `process:${name}`,
        name: name || SYSTEM_PROCESS,
        logs: [],
        warningCount: 0,
        errorCount: 0,
      }
      groups.set(name, group)
    }
    group.logs.push(log)
    const severity = logPriority(log.type)
    if (severity === LEVEL_PRIORITY[LOG_LEVEL.Warning]) group.warningCount++
    if (severity >= LEVEL_PRIORITY[LOG_LEVEL.Error]) group.errorCount++
  }
  return [...groups.values()].sort((a, b) => {
    const order = processNameOrder.compare(a.name, b.name)
    if (order) return order
    // Collation can tie distinct names (e.g. app2 and app02). Activity must not break ties.
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  })
}
