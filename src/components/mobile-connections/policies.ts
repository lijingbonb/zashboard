import { connectionAccessor, getConnectionDisplayValue } from '@/assembly/connections'
import { CONNECTION_FIELD } from '@/constant'
import type { Connection } from '@/types'

export type ConnectionPolicyGroup = {
  key: string
  name: string
  latestStart: number | null
  connections: Connection[]
}

// Use the card's complete, direction-aware label, including its empty-chain fallback.
export const connectionPolicy = (connection: Connection) =>
  getConnectionDisplayValue(connection, CONNECTION_FIELD.Chains) || 'DIRECT'

export const groupConnectionsByPolicy = (connections: Connection[]) => {
  const groups = new Map<string, ConnectionPolicyGroup>()
  const accessor = connectionAccessor()

  // Preserve encounter order across all matches. Only expanded rows are paginated.
  for (const connection of connections) {
    const name = connectionPolicy(connection)
    let group = groups.get(name)
    if (!group) {
      group = { key: `policy:${name}`, name, latestStart: null, connections: [] }
      groups.set(name, group)
    }
    group.connections.push(connection)
    const start = accessor.start(connection)
    const time = typeof start === 'number' ? start : Date.parse(start)
    if (Number.isFinite(time) && (group.latestStart === null || time > group.latestStart)) {
      group.latestStart = time
    }
  }
  return [...groups.values()]
}
