const PROXY_TYPE_LABELS: Record<string, string> = {
  selector: 'Selector',
  urltest: 'URLTest',
  fallback: 'Fallback',
  loadbalance: 'LoadBalance',
  smart: 'Smart',
  relay: 'Relay',
  direct: 'Direct',
  reject: 'Reject',
  rejectdrop: 'RejectDrop',
  block: 'Block',
  pass: 'Pass',
  passrule: 'PassRule',
  rematch: 'Rematch',
  dns: 'DNS',
  shadowsocks: 'SS',
  hysteria: 'HY',
  hysteria2: 'HY2',
  wireguard: 'WG',
  vless: 'VLESS',
  vmess: 'VMess',
  trojan: 'Trojan',
  tuic: 'TUIC',
}

export type GroupTypeFilter =
  'all' | 'selector' | 'urltest' | 'smart' | 'fallback' | 'loadbalance' | 'relay' | 'other'

export const GROUP_TYPE_FILTER_ORDER: Exclude<GroupTypeFilter, 'all' | 'other'>[] = [
  'selector',
  'urltest',
  'smart',
  'fallback',
  'loadbalance',
  'relay',
]

export const normalizeProxyType = (type?: string | null) =>
  (type ?? '').trim().toLowerCase() || 'other'

export const proxyTypeLabel = (type?: string | null) => {
  const key = normalizeProxyType(type)
  return PROXY_TYPE_LABELS[key] ?? (type?.trim() || 'Unknown')
}

export const groupTypeFilterKey = (type?: string | null): Exclude<GroupTypeFilter, 'all'> => {
  const key = normalizeProxyType(type)
  if (GROUP_TYPE_FILTER_ORDER.includes(key as Exclude<GroupTypeFilter, 'all' | 'other'>)) {
    return key as Exclude<GroupTypeFilter, 'all' | 'other'>
  }
  return 'other'
}

export const groupTypeFilterLabel = (filter: GroupTypeFilter) => {
  if (filter === 'all') return '全部'
  if (filter === 'other') return '其他'
  return PROXY_TYPE_LABELS[filter] ?? filter
}

export type LatencyTone = 'none' | 'good' | 'medium' | 'high'

export const latencyTone = (latency: number, low: number, medium: number): LatencyTone => {
  if (!Number.isFinite(latency) || latency <= 0) return 'none'
  if (latency < low) return 'good'
  if (latency < medium) return 'medium'
  return 'high'
}

export const proxyGroupTestKey = (name: string) => `group:${name}`

export const proxyNodeTestKey = (groupName: string, nodeName: string) =>
  `node:${groupName}::${nodeName}`

export const proxyNodeSelectKey = (groupName: string, nodeName: string) =>
  `select:${groupName}::${nodeName}`
