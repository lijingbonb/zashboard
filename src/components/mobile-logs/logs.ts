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
  const policy = using?.[1].replace(/^.+?\s*\[(.+)\]$/, '$1') ?? ''
  if (using) detail = detail.slice(0, using.index).trimEnd()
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

export type LogDetailField = { label: string; value: string }

const LOG_PROTOCOL_RE = /^\[([A-Za-z][A-Za-z0-9-]*)\]\s*/
// Source socket, optionally followed by the process parenthesis:
// 192.168.1.2:54321(app) or [2001:db8::1]:5353 (app, uid=1000).
const SOURCE_SOCKET_RE =
  /^(\[[^\]]+\]|\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})\s*(?:\(([^)]*)\))?\s*$/
const SOURCE_NAME_RE = /^([\w.-]+)\s*(?:\(([^)]*)\))?\s*$/
// A host/IP endpoint, optionally with a port. Bare single-label words are not
// accepted so action verbs such as "evaluate"/"resolve" are not read as hosts.
const ENDPOINT_RE =
  /(\[[^\]]+\](?::\d{1,5})?|(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?|[\w.-]+:\d{1,5})/i
// "match RuleSet(x)", "matched GeoIP(CN)", "matching DomainSuffix(x)".
const RULE_RE = /\bmatch(?:ed|ing)?\s+([A-Za-z][\w-]*(?:\([^)]*\))?)/i
// Outbound node introduced by the common keywords; the node is the trailing text.
const NODE_KEYWORD_RE = /\s+(?:using|via|through)\s+(.+?)\s*$/i
const ACTION_PREFIX_RE =
  /^(?:evaluate|resolve|query for|lookup|tunnel|dial|connection to|connect to|to)\s+/i
// Last-resort host token after an action verb (covers single-label placeholder hosts).
const ACTION_HOST_RE =
  /\b(?:dial|resolve|query for|lookup|tunnel|evaluate|connect(?:ion)? to|to)\s+(\[[^\]]+\](?::\d{1,5})?|[\w.-]+(?::\d{1,5})?)/i

const cleanProcessParenthesis = (text?: string) =>
  (text ?? '')
    .replace(/(?:^|,)\s*uid\s*=\s*\d+\s*$/i, '')
    .trim()

const stripEndpointPort = (endpoint: string) =>
  endpoint.replace(/:(\d{1,5})$/, '').replace(/^\[|\]$/g, '')

// Logs use "-->", a single "->" (DNS) or a unicode arrow between source and target.
const splitLogArrow = (text: string): [string, string] => {
  const match = text.match(/\s*(?:-->|->|→)\s*/)
  if (!match || match.index === undefined) return ['', text]
  return [text.slice(0, match.index).trim(), text.slice(match.index + match[0].length).trim()]
}

// Best-effort extraction for the full-detail sheet. Host recognition reuses the
// compact card helpers (getLogHost/getNestedLogDetails); the raw payload is
// always shown separately, so unknown formats simply leave fewer rows.
export const getLogDetailFields = (log: LogWithSeq): LogDetailField[] => {
  const payload = log.payload || ''
  const fields: LogDetailField[] = []
  const push = (label: string, value: string | undefined | null) => {
    const normalized = String(value ?? '').trim()
    if (normalized) fields.push({ label, value: normalized })
  }

  const nested = getNestedLogDetails(log)
  const connection = getLogConnection(log)

  let body = payload.trim()
  let protocol = ''
  const protocolMatch = body.match(LOG_PROTOCOL_RE)
  if (protocolMatch) {
    protocol = protocolMatch[1].toUpperCase()
    body = body.slice(protocolMatch[0].length)
  }
  protocol = protocol || connection?.network || nested.network || ''

  const [sourcePart, targetPart] = splitLogArrow(body)

  // ---- Source / process (TCP/UDP socket forms) ----
  let process = connection?.isProcess ? connection.source : ''
  let sourceAddress =
    connection && !connection.isProcess
      ? `${connection.source}${connection.port ? `:${connection.port}` : ''}`
      : ''
  if (sourcePart) {
    const sourceSocket = sourcePart.match(SOURCE_SOCKET_RE)
    if (sourceSocket) {
      // The connection helper prefers the process name; keep the raw socket too.
      if (!sourceAddress) sourceAddress = `${sourceSocket[1]}:${sourceSocket[2]}`
      if (!process) process = cleanProcessParenthesis(sourceSocket[3])
    } else if (!process) {
      const sourceName = sourcePart.match(SOURCE_NAME_RE)
      // Reject action prefixes ("dial host") and unresolved "{ip}:{port}(app)".
      if (sourceName && !/[{}]/.test(sourcePart) && !ACTION_PREFIX_RE.test(sourcePart)) {
        process = cleanProcessParenthesis(sourceName[2]) || sourceName[1]
      } else if (!ACTION_PREFIX_RE.test(sourcePart) && sourcePart.includes(':')) {
        sourceAddress = sourcePart
      }
    }
  }

  // ---- Rule: "match X(...)", "matched X(...)", "matching ..." ----
  const rule = payload.match(RULE_RE)?.[1]?.trim() ?? ''

  // ---- Outbound node: using / via / through, or the dial arrow prefix ----
  let node = ''
  const keywordNode = targetPart.match(NODE_KEYWORD_RE)
  if (keywordNode) {
    node = keywordNode[1]
      .replace(/\s+match(?:ed|ing)?\s+.*$/i, '')
      .trim()
  } else if (/^dial\s+/i.test(sourcePart)) {
    // "dial host --> NODE match Rule(...)" — the arrow prefix is the outbound.
    node = targetPart.split(/\s+match(?:ed|ing)?\s+/i)[0].trim()
  }

  // ---- Destination endpoint (scan before the rule phrase and node keyword) ----
  const ruleKeywordIndex = targetPart.search(/\bmatch(?:ed|ing)?\s+/i)
  const beforeRule = ruleKeywordIndex >= 0 ? targetPart.slice(0, ruleKeywordIndex) : targetPart
  const endpointSource = beforeRule.replace(NODE_KEYWORD_RE, '')
  const endpoint = endpointSource.match(ENDPOINT_RE)?.[1] ?? ''

  // Reuse the compact card's host recognition (dial/arrow/DNS/HTTP/Rule patterns).
  let host = getLogHost(log)
  if (!host && endpoint) host = stripEndpointPort(endpoint)
  if (!host) {
    const actionHost = body.match(ACTION_HOST_RE)?.[1]
    if (actionHost) host = stripEndpointPort(actionHost)
  }

  // ---- Free-form remainder (e.g. "long-payload: ..."), skipping action-only text ----
  let message = ''
  if (!rule && !node && !endpoint) {
    const remainder = targetPart.replace(NODE_KEYWORD_RE, '').trim()
    const remainderHost = remainder.replace(ACTION_PREFIX_RE, '').trim()
    if (remainder && remainderHost !== host) message = remainder
  }

  const endpointHost = endpoint ? stripEndpointPort(endpoint) : ''
  const showEndpoint =
    !!endpoint && (/:\d{1,5}$/.test(endpoint) || (!!endpointHost && endpointHost !== host))

  push('协议', protocol)
  push('进程', process)
  push('来源地址', sourceAddress)
  push('域名 / IP', host)
  push('目标地址', showEndpoint ? endpoint : '')
  push('匹配规则', rule)
  push('出站节点', node)
  push('详细信息', message)
  return fields
}
