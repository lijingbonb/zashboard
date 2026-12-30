import { CONNECTION_FIELD, PROXY_CHAIN_DIRECTION } from '@/constant'
import { getIPLabelFromMap } from '@/helper/source-ip'
import { fromNow, prettyBytesHelper } from '@/helper/utils'
import {
  autoDisconnectIdleUDP,
  autoDisconnectIdleUDPTime,
  proxyChainDirection,
} from '@/store/settings'
import type { Connection } from '@/types'
import { watchOnce } from '@vueuse/core'
import dayjs from 'dayjs'
import { ref, shallowRef, watch } from 'vue'
import { driver, type ConnectionAccessor } from './driver'

export const activeConnections = shallowRef<Connection[]>([])
export const downloadTotal = ref(0)
export const uploadTotal = ref(0)

export const connectionAccessor = (): ConnectionAccessor => driver().connections.accessor

export const disconnectById = (id: string) => driver().connections.disconnect(id)

let cancel: (() => void) | undefined

export const initConnections = () => {
  stopConnections()

  const accessor = connectionAccessor()
  const source = driver().connections.subscribe()
  let previousMap = new Map<string, Connection>()

  const unwatch = watch(source.data, (payload) => {
    if (!payload) return

    if (payload.downloadTotal != null && payload.uploadTotal != null) {
      downloadTotal.value = payload.downloadTotal
      uploadTotal.value = payload.uploadTotal
    }

    const currentMap = new Map<string, Connection>()
    const active = payload.connections.map((raw) => {
      const connection = raw as Connection
      const previous = previousMap.get(connection.id)

      connection.downloadSpeed = previous
        ? accessor.download(connection) - accessor.download(previous)
        : 0
      connection.uploadSpeed = previous
        ? accessor.upload(connection) - accessor.upload(previous)
        : 0

      currentMap.set(connection.id, connection)
      return connection
    })

    previousMap = currentMap
    activeConnections.value = active
  })

  if (autoDisconnectIdleUDP.value) {
    watchOnce(activeConnections, () => {
      activeConnections.value
        .filter((conn) => accessor.network(conn) !== 'tcp')
        .forEach((conn) => {
          const now = dayjs()
          const start = dayjs(accessor.start(conn))

          if (now.diff(start, 'minute') > autoDisconnectIdleUDPTime.value) {
            disconnectById(conn.id).catch(() => {})
          }
        })
    })
  }

  cancel = () => {
    unwatch()
    source.close()
  }
}

export const stopConnections = () => {
  cancel?.()
  cancel = undefined
  activeConnections.value = []
  downloadTotal.value = 0
  uploadTotal.value = 0
}

export const getVisibleChains = (connection: Connection) => {
  const chains = connectionAccessor().chains(connection)
  return proxyChainDirection.value === PROXY_CHAIN_DIRECTION.REVERSE
    ? chains
    : [...chains].reverse()
}

export const getConnectionDisplayValue = (connection: Connection, key: CONNECTION_FIELD) => {
  const accessor = connectionAccessor()

  switch (key) {
    case CONNECTION_FIELD.Type:
      return accessor.networkType(connection)
    case CONNECTION_FIELD.Process:
      return accessor.process(connection)
    case CONNECTION_FIELD.Host:
      return accessor.host(connection)
    case CONNECTION_FIELD.Rule:
      return accessor.rule(connection)
    case CONNECTION_FIELD.Chains:
      return getVisibleChains(connection).join(' → ')
    case CONNECTION_FIELD.Outbound:
      return accessor.chains(connection)[0] || ''
    case CONNECTION_FIELD.DlSpeed:
      return `${prettyBytesHelper(connection.downloadSpeed)}/s`
    case CONNECTION_FIELD.UlSpeed:
      return `${prettyBytesHelper(connection.uploadSpeed)}/s`
    case CONNECTION_FIELD.Download:
      return prettyBytesHelper(accessor.download(connection))
    case CONNECTION_FIELD.Upload:
      return prettyBytesHelper(accessor.upload(connection))
    case CONNECTION_FIELD.ConnectTime:
      return fromNow(accessor.start(connection))
    case CONNECTION_FIELD.SourceIP:
      return getIPLabelFromMap(accessor.sourceIP(connection))
    case CONNECTION_FIELD.SourcePort:
      return accessor.sourcePort(connection)
    case CONNECTION_FIELD.Destination:
      return accessor.destination(connection)
    case CONNECTION_FIELD.RemoteAddress:
      return accessor.remoteAddress(connection) || '-'
    case CONNECTION_FIELD.InboundUser:
      return accessor.inboundUser(connection)
  }
}
