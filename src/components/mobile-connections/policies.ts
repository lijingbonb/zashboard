import { connectionAccessor, getConnectionDisplayValue } from '@/assembly/connections'
import { CONNECTION_FIELD } from '@/constant'
import type { Connection } from '@/types'

export type ConnectionPolicyGroup = {
  key: string
  name: string
  count: number
  latestStart: number | null
  connections: Connection[]
}

// Use the card's complete, direction-aware label, including its empty-chain fallback.
export const connectionPolicy = (connection: Connection) =>
  getConnectionDisplayValue(connection, CONNECTION_FIELD.Chains) || 'DIRECT'

export const groupConnectionsByPolicy = (connections: Connection[], limit: number) => {
  const groups = new Map<string, ConnectionPolicyGroup>()
  const accessor = connectionAccessor()

  // Keep the same page boundary and encounter order as the raw list. Later matches
  // contribute to a visible group's count and latest time without creating empty rows.
  for (const [index, connection] of connections.entries()) {
    const name = connectionPolicy(connection)
    let group = groups.get(name)
    if (!group) {
      if (index >= limit) continue
      group = { key: `policy:${name}`, name, count: 0, latestStart: null, connections: [] }
      groups.set(name, group)
    }
    if (index < limit) group.connections.push(connection)
    group.count++
    const start = accessor.start(connection)
    const time = typeof start === 'number' ? start : Date.parse(start)
    if (Number.isFinite(time) && (group.latestStart === null || time > group.latestStart)) {
      group.latestStart = time
    }
  }
  return [...groups.values()]
}
