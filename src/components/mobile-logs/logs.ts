import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'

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

export type LogProcessGroup = {
  name: string
  logs: LogWithSeq[]
  hasWarning: boolean
  hasError: boolean
}

export const groupLogsByProcess = (logs: LogWithSeq[]) => {
  // Filtering preserves descending global seq. First occurrence orders the groups by
  // activity even across midnight and when multiple records share the same HH:mm:ss.
  const groups = new Map<string, LogProcessGroup>()
  for (const log of logs) {
    const connection = getLogConnection(log)
    const name = connection?.isProcess ? connection.source : ''
    let group = groups.get(name)
    if (!group) {
      group = { name, logs: [], hasWarning: false, hasError: false }
      groups.set(name, group)
    }
    group.logs.push(log)
    const severity = logPriority(log.type)
    if (severity === LEVEL_PRIORITY[LOG_LEVEL.Warning]) group.hasWarning = true
    if (severity >= LEVEL_PRIORITY[LOG_LEVEL.Error]) group.hasError = true
  }
  return [...groups.values()]
}
