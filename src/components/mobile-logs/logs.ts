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

type LogTarget = {
  kind: 'domain' | 'ip' | 'other'
  name: string
}

const SYSTEM_PROCESS = '系统 / 其他'
const OTHER_TARGET: LogTarget = { kind: 'other', name: '其他 / 无域名' }

const normalizeTarget = (value: string): LogTarget | undefined => {
  const endpoint = value.match(/^[a-z][\w+.-]*:\/\/([^/?#]+)/i)?.[1] ?? value
  const bracketed = endpoint.match(/^\[([^\]]+)\](?::\d{1,5})?$/)
  // A bare IPv6 address can end in a decimal-looking hextet. Only strip a port
  // from IPv6 when the brackets explicitly delimit the address.
  if (bracketed || endpoint.indexOf(':') !== endpoint.lastIndexOf(':')) {
    const address = bracketed?.[1] ?? endpoint
    if (!ipaddr.IPv6.isValid(address)) return
    return { kind: 'ip', name: ipaddr.IPv6.parse(address).toString() }
  }

  const host = endpoint.replace(/:\d{1,5}$/, '').replace(/\.$/, '').toLowerCase()
  if (/^[\d.]+$/.test(host)) {
    if (ipaddr.IPv4.isValidFourPartDecimal(host)) return { kind: 'ip', name: host }
    return
  }
  // Require a host marker for single labels so rule text like "match" isn't a target.
  if (!/[.:]/.test(endpoint) && host !== 'localhost') return
  if (host.length > 253 || !/^[\p{L}\p{M}\p{N}_.-]+$/u.test(host)) return
  if (host.split('.').some((part) => !part || part.length > 63 || /^-|-$/.test(part))) return
  return { kind: 'domain', name: host }
}

// DNS answers and selected proxies can also look like hosts. Prefer the
// requested host in these records before trying the connection arrow.
const targetPatterns = [
  /^\[(?:TCP|UDP)\]\s+dial\s+(\S+)\s+-->/i,
  /^\[DNS\]\s+(?:resolve|cache hit|(?:fallback )?query for)\s+(\S+)/i,
  /^\[DNS\]\s+(\S+)\s+-->/i,
  /^\[HTTP\]\s+tunnel\s+(\S+)/i,
  /^\[Rule\]\s+evaluate\s+(\S+)/i,
  /\bHopped\s+to\s+([^\s,;]+)/i,
  /-->\s*(\S+)/,
  /^\[(?:TCP|UDP)\]\s+(?:dial|connection to|close)\s+(\S+)/i,
  /^\[(?:TCP|UDP)\]\s+(\S+)\s+dial\b/i,
]

const parseTarget = (payload: string): LogTarget => {
  for (const pattern of targetPatterns) {
    const value = payload.match(pattern)?.[1]
    if (!value) continue
    const target = normalizeTarget(value)
    if (target) return target
  }
  return OTHER_TARGET
}

// Only the grouped view needs destination parsing. Reuse it across filters and batches.
const groupingCache = new WeakMap<
  LogWithSeq,
  { process: string; target: LogTarget; targetKey: string }
>()

const getGrouping = (log: LogWithSeq) => {
  const cached = groupingCache.get(log)
  if (cached) return cached
  const connection = getLogConnection(log)
  const process = connection?.isProcess ? connection.source : ''
  const target = parseTarget(log.payload)
  // Tuple encoding keeps process names and IPv6 colons unambiguous.
  const targetKey = `target:${JSON.stringify([process, target.kind, target.name])}`
  const grouping = { process, target, targetKey }
  groupingCache.set(log, grouping)
  return grouping
}

export const matchesLogGroup = (log: LogWithSeq, keyword: string) => {
  const { process, target } = getGrouping(log)
  return (
    (process || SYSTEM_PROCESS).toLowerCase().includes(keyword) ||
    target.name.toLowerCase().includes(keyword)
  )
}

type LogSummary = {
  key: string
  latestTime: string
  count: number
  warningCount: number
  errorCount: number
}

type LogTargetGroup = LogSummary & LogTarget & {
  logs: LogWithSeq[]
}

type LogProcessGroup = LogSummary & {
  kind: 'process'
  name: string
  targets: LogTargetGroup[]
}

export type LogGroup = LogProcessGroup | LogTargetGroup

const createSummary = (key: string, latestTime: string): LogSummary => ({
  key,
  latestTime,
  count: 0,
  warningCount: 0,
  errorCount: 0,
})

const addToSummary = (summary: LogSummary, severity: number) => {
  summary.count++
  if (severity === LEVEL_PRIORITY[LOG_LEVEL.Warning]) summary.warningCount++
  if (severity >= LEVEL_PRIORITY[LOG_LEVEL.Error]) summary.errorCount++
}

export const groupLogsByProcess = (logs: LogWithSeq[]) => {
  // Filtered logs retain descending global seq. First occurrence orders both
  // levels by activity, including ties in HH:mm:ss and batches spanning midnight.
  const groups = new Map<string, LogProcessGroup>()
  const targets = new Map<string, LogTargetGroup>()
  for (const log of logs) {
    const { process: name, target, targetKey } = getGrouping(log)
    let group = groups.get(name)
    if (!group) {
      group = {
        ...createSummary(`process:${name}`, log.time),
        kind: 'process',
        name: name || SYSTEM_PROCESS,
        targets: [],
      }
      groups.set(name, group)
    }
    let destination = targets.get(targetKey)
    if (!destination) {
      destination = { ...createSummary(targetKey, log.time), ...target, logs: [] }
      targets.set(targetKey, destination)
      group.targets.push(destination)
    }
    destination.logs.push(log)
    const severity = logPriority(log.type)
    addToSummary(group, severity)
    addToSummary(destination, severity)
  }
  return [...groups.values()]
}
