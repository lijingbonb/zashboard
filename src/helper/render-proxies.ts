import { proxyMap, proxyProviederList } from '@/assembly/proxies'
import { prettyBytesHelper } from '@/helper/utils'
import type { SubscriptionInfo } from '@/types'
import dayjs from 'dayjs'

export type ProxiesProviderSection = {
  providerName: string
  proxies: string[]
}

export const groupProxiesByProviderName = (proxies: string[]): ProxiesProviderSection[] => {
  const proxiesOfProvider: Record<string, string[]> = Object.create(null)
  const providerKeys: string[] = []

  for (const proxy of proxies) {
    const proxyNode = proxyMap.value[proxy]
    const providerName =
      proxyNode?.['provider-name'] ||
      (proxyProviederList.value.find((group) => group.proxies.find((node) => node.name === proxy))
        ?.name ??
        '')

    if (proxiesOfProvider[providerName]) {
      proxiesOfProvider[providerName].push(proxy)
    } else {
      if (providerName === '') {
        providerKeys.unshift('')
      } else {
        providerKeys.push(providerName)
      }

      proxiesOfProvider[providerName] = [proxy]
    }
  }

  return providerKeys.map((providerName) => ({
    providerName,
    proxies: proxiesOfProvider[providerName],
  }))
}

export const formatProviderSubscription = (info?: SubscriptionInfo) => {
  if (!info) return null
  const { Download = 0, Upload = 0, Total = 0, Expire = 0 } = info
  if (!Download && !Upload && !Total && !Expire) return null

  const used = prettyBytesHelper(Download + Upload, { binary: true })
  const total = prettyBytesHelper(Total, { binary: true })
  const percentage = Total > 0 ? Number((((Download + Upload) / Total) * 100).toFixed(2)) : 0
  const usedStr = `${used} / ${total}`

  return {
    usageStr: Total === 0 ? usedStr : `${usedStr} ( ${percentage}% )`,
    percentage: Math.min(percentage, 100),
    expireDate: Expire ? dayjs(Expire * 1000).format('YYYY-MM-DD') : null,
  }
}
