import { useStorage } from '@/composables/use-storage'
import {
  ALL_THEME,
  EMOJIS,
  FONTS,
  IP_INFO_API,
  IS_APPLE_DEVICE,
  LANG,
  PROXY_CARD_SIZE,
  PROXY_CHAIN_DIRECTION,
  PROXY_SORT_TYPE,
  SPEEDTEST_MODE,
  TEST_URL,
  type THEME,
} from '@/constant'
import { getMinCardWidth, isPreferredDark } from '@/helper/utils'
import type { SourceIPLabel } from '@/types'
import { computed } from 'vue'

const migrateLegacyStorageKey = (legacyKey: string, nextKey: string) => {
  if (typeof window === 'undefined') {
    return
  }

  const legacyValue = localStorage.getItem(legacyKey)
  const nextValue = localStorage.getItem(nextKey)

  if (legacyValue !== null && nextValue === null) {
    localStorage.setItem(nextKey, legacyValue)
  }
  localStorage.removeItem(legacyKey)
}

migrateLegacyStorageKey('config/show-seleted-for-now-node', 'config/show-selected-for-now-node')
migrateLegacyStorageKey('config/ipv6-map', 'cache/ipv6-map')

const migrateIPAPISettings = () => {
  if (typeof window === 'undefined') {
    return
  }

  const globalAPI = localStorage.getItem('config/geoip-info-api')
  const secondaryKey = 'config/ip-check-secondary-api'

  if (
    localStorage.getItem(secondaryKey) === null &&
    globalAPI !== IP_INFO_API.IPIP &&
    Object.values(IP_INFO_API).includes(globalAPI as IP_INFO_API)
  ) {
    localStorage.setItem(secondaryKey, globalAPI as string)
  }
}

migrateIPAPISettings()

export type UiStyle = 'standard' | 'miuix'
export const uiStyle = useStorage<UiStyle>('config/ui-style', 'standard')
export const defaultTheme = useStorage<string>('config/default-theme', 'light')
export const darkTheme = useStorage<string>('config/dark-theme', 'dark')
export const autoTheme = useStorage<boolean>('config/auto-theme', true)
export const theme = computed(() => {
  if (autoTheme.value && isPreferredDark.value) {
    return darkTheme.value
  }
  return defaultTheme.value
})
export const customThemes = useStorage<THEME[]>('config/custom-themes', [])

const replaceLegacyTheme = (theme: string, defaultTheme: string) => {
  const legacyThemeReplacements: Record<string, string> = {
    'dark-apple': 'dark',
    lofi: 'light',
    wireframe: 'light',
    black: 'dark-neutral',
    business: 'dark-neutral',
  }

  if (theme in legacyThemeReplacements) {
    return legacyThemeReplacements[theme]
  }
  if ([...ALL_THEME, ...customThemes.value.map((theme) => theme.name)].includes(theme)) {
    return theme
  }
  return defaultTheme
}

const migratedDefaultTheme = replaceLegacyTheme(defaultTheme.value, 'light')
if (migratedDefaultTheme !== defaultTheme.value) {
  defaultTheme.value = migratedDefaultTheme
}
const migratedDarkTheme = replaceLegacyTheme(darkTheme.value, 'dark')
if (migratedDarkTheme !== darkTheme.value) {
  darkTheme.value = migratedDarkTheme
}

export const language = useStorage<LANG>(
  'config/language',
  Object.values(LANG).includes(navigator.language as LANG)
    ? (navigator.language as LANG)
    : LANG.EN_US,
)
const fontConfig = useStorage<FONTS>('config/font', FONTS.MI_SANS)
export const font = computed({
  get: () => {
    const mode = import.meta.env.MODE
    if (Object.values(FONTS).includes(mode as FONTS)) {
      return mode as FONTS
    }
    return fontConfig.value
  },
  set: (val) => {
    fontConfig.value = val
  },
})
export const emoji = useStorage<EMOJIS>(
  'config/emoji',
  IS_APPLE_DEVICE ? EMOJIS.TWEMOJI : EMOJIS.NOTO_COLOR_EMOJI,
)
export const customBackgroundURL = useStorage('config/custom-background-image', '')
export const customCSS = useStorage('config/custom-css', '')
export const dashboardTransparent = useStorage('config/dashboard-transparent', 90)
export const autoUpgradeDashboard = useStorage('config/auto-upgrade', false)
export const checkUpgradeCore = useStorage('config/check-upgrade-core', true)
export const autoUpgradeCore = useStorage('config/auto-upgrade-core', false)
export const disablePullToRefresh = useStorage('config/disable-pull-to-refresh', true)
export const displayAllFeatures = useStorage('config/display-all-features', false)
export const blurIntensity = useStorage('config/blur-intensity', 10)
export const IPInfoAPI = useStorage<IP_INFO_API>('config/geoip-info-api', IP_INFO_API.IPSB)
if (IPInfoAPI.value === IP_INFO_API.IPIP) {
  IPInfoAPI.value = IP_INFO_API.IPSB
}
export const autoDisconnectIdleUDP = useStorage('config/auto-disconnect-idle-udp', false)
export const autoDisconnectIdleUDPTime = useStorage('config/auto-disconnect-idle-udp-time', 300)

// The former split-page option hid the preview in the mobile settings section.
export const showOverviewPreview = useStorage(
  'config/show-overview-preview',
  localStorage.getItem('config/split-overview-page') !== 'true',
)
export const autoIPCheck = useStorage('config/auto-ip-check', true)
export const ipCheckPrimaryAPI = useStorage<IP_INFO_API>(
  'config/ip-check-primary-api',
  IP_INFO_API.IPIP,
)
export const ipCheckSecondaryAPI = useStorage<IP_INFO_API>(
  'config/ip-check-secondary-api',
  IP_INFO_API.IPSB,
)
export const autoConnectionCheck = useStorage('config/auto-connection-check', true)

export const proxyGroupFilterMap = useStorage<Record<string, string>>(
  'cache/proxy-group-filter-map',
  {},
)
export const groupProxiesByProvider = useStorage('config/group-proxies-by-provider', false)
export const manageHiddenGroup = useStorage('config/manage-hidden-group-mode', false)
export const hiddenGroupMap = useStorage<Record<string, boolean>>('config/hidden-group-map', {})
export const displayFinalOutbound = useStorage('config/show-selected-for-now-node', false)
export const disableProxiesPageTextSelect = useStorage(
  'config/disable-proxies-page-text-select',
  true,
)
export const proxyCardSize = useStorage<PROXY_CARD_SIZE>(
  'config/proxy-card-size',
  PROXY_CARD_SIZE.LARGE,
)
export const minProxyCardWidth = useStorage<number>(
  'config/min-proxy-card-width',
  getMinCardWidth(proxyCardSize.value),
)
if (!Number.isFinite(minProxyCardWidth.value) || minProxyCardWidth.value <= 0) {
  minProxyCardWidth.value = getMinCardWidth(proxyCardSize.value)
}

export const speedtestUrl = useStorage<string>('config/speedtest-url', TEST_URL)
export const independentLatencyTest = useStorage('config/independent-latency-test', false)
export const speedtestTimeout = useStorage<number>('config/speedtest-timeout', 5000)
export const speedtestMode = useStorage<SPEEDTEST_MODE>(
  'config/speedtest-mode',
  SPEEDTEST_MODE.DASHBOARD,
)
export const proxySortType = useStorage<PROXY_SORT_TYPE>(
  'config/proxy-sort-type',
  PROXY_SORT_TYPE.DEFAULT,
)
export const automaticDisconnection = useStorage('config/automatic-disconnection', true)
export const hideUnavailableProxies = useStorage('config/hide-unavailable-proxies', false)
export const lowLatency = useStorage('config/low-latency', 400)
export const mediumLatency = useStorage('config/medium-latency', 800)
export const IPv6test = useStorage('config/ipv6-test', false)
export const iconReflectList = useStorage<
  {
    icon: string
    name: string
    uuid: string
  }[]
>('config/icon-reflect-list', [])
export const useSmartGroupSort = useStorage('config/use-smart-group-sort', false)
export const groupTestUrls = useStorage<
  {
    name: string
    url: string
    uuid: string
  }[]
>('config/group-test-urls', [])

export const proxyChainDirection = useStorage(
  'config/proxy-chain-direction',
  PROXY_CHAIN_DIRECTION.NORMAL,
)

export const sourceIPLabelList = useStorage<SourceIPLabel[]>('config/source-ip-label-list', [])
export const resolveClientHostname = useStorage('config/resolve-client-hostname', false)

export const disconnectOnRuleDisable = useStorage('config/disconnect-on-rule-disable', true)

export const logRetentionLimit = useStorage<number>('config/log-retention-limit', 1000)

export const hiddenSettingsItems = useStorage<Record<string, boolean>>(
  'config/hidden-settings-items',
  {},
)
