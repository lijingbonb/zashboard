import { SETTINGS_MENU_KEY } from '@/constant'

export const SETTINGS_CATEGORIES = [
  {
    key: SETTINGS_MENU_KEY.backend,
    label: 'backendSettings',
    description: 'settingsDescriptionBackend',
  },
  {
    key: SETTINGS_MENU_KEY.general,
    label: 'zashboardSettings',
    description: 'settingsDescriptionGeneral',
  },
  {
    key: SETTINGS_MENU_KEY.overview,
    label: 'overviewSettings',
    description: 'settingsDescriptionOverview',
  },
  {
    key: SETTINGS_MENU_KEY.proxies,
    label: 'proxySettings',
    description: 'settingsDescriptionProxies',
  },
  {
    key: SETTINGS_MENU_KEY.connections,
    label: 'connectionSettings',
    description: 'settingsDescriptionConnections',
  },
]

// These IDs are shared by saved visibility settings, actions and section deep links.
const backend = SETTINGS_MENU_KEY.backend
export const BACKEND_ITEM_KEYS = {
  backend: `${backend}.backendSwitch`,
  upgradeCore: `${backend}.upgradeCore`,
  restartCore: `${backend}.restartCore`,
  reloadConfigs: `${backend}.reloadConfigs`,
  updateConfigs: `${backend}.updateConfigs`,
  updateGeoDatabase: `${backend}.updateGeoDatabase`,
  flushDNSCache: `${backend}.flushDNSCache`,
  flushFakeIP: `${backend}.flushFakeIP`,
  flushSmartWeights: `${backend}.flushSmartWeights`,
  daeConfigSources: `${backend}.daeConfigSources`,
  daeRuntime: `${backend}.daeRuntime`,
  daeGeoData: `${backend}.daeGeoData`,
  dnsQuery: `${backend}.dnsQuery`,
  ports: `${backend}.ports`,
  tunMode: `${backend}.tunMode`,
  tunStack: `${backend}.tunStack`,
  allowLan: `${backend}.allowLan`,
  checkCoreUpgrade: `${backend}.checkCoreUpgrade`,
  autoUpgradeCore: `${backend}.autoUpgradeCore`,
}

const general = SETTINGS_MENU_KEY.general
const dashboard = `${general}.zashboardSettings`
export const GENERAL_ITEM_KEYS = {
  actions: `${dashboard}.actions`,
  autoSwitchTheme: `${dashboard}.autoSwitchTheme`,
  defaultTheme: `${dashboard}.defaultTheme`,
  darkTheme: `${dashboard}.darkTheme`,
  customBackgroundURL: `${dashboard}.customBackgroundURL`,
  transparent: `${dashboard}.transparent`,
  blurIntensity: `${dashboard}.blurIntensity`,
  fonts: `${dashboard}.fonts`,
  emoji: `${dashboard}.emoji`,
  customCSS: `${dashboard}.customCSS`,
  language: `${dashboard}.language`,
  autoUpgradeDashboard: `${dashboard}.autoUpgradeDashboard`,
  autoDisconnectIdleUDP: `${general}.autoDisconnectIdleUDP`,
  autoDisconnectIdleUDPTime: `${general}.autoDisconnectIdleUDPTime`,
  IPInfoAPI: `${general}.IPInfoAPI`,
  disablePullToRefresh: `${general}.disablePullToRefresh`,
  displayAllFeatures: `${general}.displayAllFeatures`,
}

export const OVERVIEW_ITEM_KEYS = {
  showOverviewPreview: `${SETTINGS_MENU_KEY.overview}.showOverviewPreview`,
  autoIPCheckWhenStart: `${SETTINGS_MENU_KEY.overview}.autoIPCheckWhenStart`,
  autoConnectionCheckWhenStart: `${SETTINGS_MENU_KEY.overview}.autoConnectionCheckWhenStart`,
}

const proxies = SETTINGS_MENU_KEY.proxies
export const PROXIES_ITEM_KEYS = {
  speedtestMode: `${proxies}.speedtestMode`,
  speedtestUrl: `${proxies}.speedtestUrl`,
  speedtestTimeout: `${proxies}.speedtestTimeout`,
  lowLatencyDesc: `${proxies}.lowLatency`,
  mediumLatencyDesc: `${proxies}.mediumLatency`,
  ipv6Test: `${proxies}.ipv6Test`,
  independentLatencyTest: `${proxies}.independentLatencyTest`,
  groupTestUrls: `${proxies}.groupTestUrls`,
  icon: `${proxies}.iconSettings`,
}

export const CONNECTIONS_ITEM_KEYS = {
  proxyChainDirection: `${SETTINGS_MENU_KEY.connections}.proxyChainDirection`,
  resolveClientHostname: `${SETTINGS_MENU_KEY.connections}.resolveClientHostname`,
  sourceIPLabels: `${SETTINGS_MENU_KEY.connections}.sourceIPLabels`,
}
