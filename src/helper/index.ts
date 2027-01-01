import { connectionAccessor, getVisibleChains } from '@/assembly/connections'
import { proxyMap } from '@/assembly/proxies'
import { NOT_CONNECTED, PROXY_TYPE } from '@/constant'
import { showNotification } from '@/helper/notification'
import {
  customCSS,
  customThemes,
  hiddenGroupMap,
  lowLatency,
  mediumLatency,
} from '@/store/settings'
import type { Connection } from '@/types'

const PROXY_GROUP_TYPES = new Set<string>(Object.values(PROXY_TYPE))

export const isProxyGroup = (name: string) => {
  const proxyNode = proxyMap.value[name]

  if (!proxyNode) {
    return false
  }

  if (proxyNode.all?.length) {
    return true
  }

  return PROXY_GROUP_TYPES.has(proxyNode.type.toLowerCase())
}

export const isHiddenGroup = (name: string) => {
  const override = hiddenGroupMap.value[name]
  return typeof override === 'boolean' ? override : Boolean(proxyMap.value[name]?.hidden)
}

export const getConnectionChains = (connection: Connection) =>
  connectionAccessor().chains(connection)

export const getConnectionRule = (connection: Connection) => connectionAccessor().rule(connection)

export const getConnectionRulePayload = (connection: Connection) =>
  connectionAccessor().rulePayload(connection)

export const getConnectionSourceIP = (connection: Connection) =>
  connectionAccessor().sourceIP(connection)

export const getHostFromConnection = (connection: Connection) =>
  connectionAccessor().host(connection)

export const getProcessFromConnection = (connection: Connection) =>
  connectionAccessor().process(connection)

export const getDestinationFromConnection = (connection: Connection) =>
  connectionAccessor().destination(connection)

export const getChainsStringFromConnection = (connection: Connection) =>
  getVisibleChains(connection).join('')

export const getColorForLatency = (latency: number) => {
  if (latency === NOT_CONNECTED) {
    return ''
  } else if (latency < lowLatency.value) {
    return 'text-low-latency'
  } else if (latency < mediumLatency.value) {
    return 'text-medium-latency'
  } else {
    return 'text-high-latency'
  }
}

export const applyCustomThemes = () => {
  document.querySelectorAll('.custom-theme').forEach((style) => {
    style.remove()
  })
  customThemes.value.forEach((theme) => {
    const style = document.createElement('style')
    const styleString = Object.entries(theme)
      .filter(([key]) => !['prefersdark', 'default', 'name', 'type', 'id'].includes(key))
      .map(([key, value]) => `${key}:${value}`)
      .join(';')

    style.innerHTML = `[data-theme="${theme.name}"] {
      ${styleString} 
    }`

    style.className = `custom-theme ${theme.name}`
    document.head.appendChild(style)
  })
}

export const applyCustomCSS = () => {
  const styleId = 'custom-css'
  const css = customCSS.value.trim()
  let style = document.getElementById(styleId)

  if (!css) {
    style?.remove()
    return
  }

  if (!style) {
    style = document.createElement('style')
    style.id = styleId
    document.head.appendChild(style)
  }

  style.textContent = css
}

export const applyKsuTheme = () => {
  if (window.ksu) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = 'https://mui.kernelsu.org/internal/colors.css'
    document.head.appendChild(link)
  }
}

export const handlerUpgradeSuccess = (key?: string) => {
  showNotification({
    key,
    content: 'upgradeSuccess',
    type: 'alert-success',
  })
}
