<script setup lang="ts">
import { can } from '@/assembly/backend'
import { configs, fetchConfigs } from '@/assembly/config'
import { activeConnections } from '@/assembly/connections'
import {
  downloadSpeed,
  downloadSpeedHistory,
  uploadSpeed,
  uploadSpeedHistory,
} from '@/assembly/overview'
import {
  allProxiesLatencyTest,
  fetchProxies,
  getLatencyByName,
  getNowProxyNodeName,
  getProxyGroupChains,
  proxyGroupList,
  proxyMap,
} from '@/assembly/proxies'
import { fetchRules } from '@/assembly/rules'
import { backendProbe, coreBrand, version } from '@/assembly/version'
import MobileBackendStatusCard from '@/components/mobile-dashboard/MobileBackendStatusCard.vue'
import MobileBottomNav from '@/components/mobile-dashboard/MobileBottomNav.vue'
import MobileDashboardHeader from '@/components/mobile-dashboard/MobileDashboardHeader.vue'
import MobileMetricsCard from '@/components/mobile-dashboard/MobileMetricsCard.vue'
import MobileProxySummaryCard from '@/components/mobile-dashboard/MobileProxySummaryCard.vue'
import MobileQuickActions from '@/components/mobile-dashboard/MobileQuickActions.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileTrafficCard from '@/components/mobile-dashboard/MobileTrafficCard.vue'
import type { DashboardConnectionStatus } from '@/components/mobile-dashboard/types'
import { useMobileDashboardTraffic } from '@/composables/use-mobile-dashboard-traffic'
import { useMobileTabNavigation } from '@/composables/use-mobile-tab-navigation'
import { GLOBAL } from '@/constant'
import { notifyRequestError } from '@/helper/request-error'
import { getLabelFromBackend } from '@/helper/utils'
import { activeBackend, openBackendManager } from '@/store/setup'
import { computed, ref } from 'vue'

const navigate = useMobileTabNavigation()
const testingLatency = ref(false)
const refreshing = ref(false)

const { todayReady, todayDownload, todayUpload, todayTotal, totalTraffic } =
  useMobileDashboardTraffic()

const connectionStatus = computed<DashboardConnectionStatus>(() => {
  const backend = activeBackend.value
  if (!backend) return 'unconfigured'

  const probe = backendProbe.value
  if (!probe || probe.uuid !== backend.uuid) return 'probing'
  if (probe.status === 'connected') return 'connected'
  if (probe.status === 'failed') return 'failed'
  return 'probing'
})

const connected = computed(() => connectionStatus.value === 'connected')

const statusLabel = computed(() => {
  switch (connectionStatus.value) {
    case 'connected':
      return '已连接'
    case 'probing':
      return '连接中'
    case 'failed':
      return '离线'
    default:
      return '未连接'
  }
})

const backendName = computed(() =>
  activeBackend.value ? getLabelFromBackend(activeBackend.value) : '尚未配置后端',
)

const rawVersion = computed(() => (typeof version.value === 'string' ? version.value.trim() : ''))

const coreName = computed(() => {
  if (!connected.value)
    return connectionStatus.value === 'probing' ? '正在识别核心' : '等待后端响应'

  if (activeBackend.value?.type === 'dae') return 'DAE'
  if (/\bhonk\b/i.test(rawVersion.value)) return 'Honk'
  if (rawVersion.value) return 'Mihomo'
  return 'Core'
})

const coreLogo = computed(() => {
  if (!connected.value || !rawVersion.value) return ''
  return coreBrand.value.logo
})

const versionText = computed(() => (connected.value ? rawVersion.value : ''))

const modeLabel = computed(() => {
  const mode = configs.value.mode.trim().toLowerCase()
  if (!mode) return ''
  if (mode === 'rule') return '规则'
  if (mode === 'global') return '全局'
  if (mode === 'direct') return '直连'
  return mode
})

const backendTypeLabel = computed(() => {
  if (!activeBackend.value) return ''
  return activeBackend.value.type === 'dae' ? 'DAE' : 'Clash API'
})

const latency = computed(() => {
  if (!connected.value || !backendProbe.value) return null
  return Math.max(0, Math.round(backendProbe.value.latency))
})

const primaryGroupName = computed(() => {
  const groups = proxyGroupList.value
  const activeGroup = groups.find((name) => Boolean(proxyMap.value[name]?.now))
  if (activeGroup) return activeGroup
  if (groups[0]) return groups[0]
  if (proxyMap.value[GLOBAL]?.all?.length) return GLOBAL
  return ''
})

const primaryGroup = computed(() =>
  primaryGroupName.value ? proxyMap.value[primaryGroupName.value] : undefined,
)

const nodeName = computed(() => {
  const groupName = primaryGroupName.value
  if (!groupName || !primaryGroup.value?.now) return ''
  return getNowProxyNodeName(groupName)
})

const groupType = computed(() => primaryGroup.value?.type ?? '')

const proxyLatency = computed(() =>
  primaryGroupName.value ? getLatencyByName(primaryGroupName.value) : 0,
)

const proxyChain = computed(() =>
  primaryGroupName.value ? getProxyGroupChains(primaryGroupName.value) : [],
)

const proxyIcon = computed(() => {
  const nodeIcon = nodeName.value ? proxyMap.value[nodeName.value]?.icon : ''
  return nodeIcon || primaryGroup.value?.icon || ''
})

const latencyTestEnabled = computed(() => can('latencyTest'))

const openBackend = () => {
  openBackendManager()
}

const runLatencyTest = async () => {
  if (testingLatency.value || !latencyTestEnabled.value) return

  testingLatency.value = true
  try {
    await allProxiesLatencyTest()
  } finally {
    testingLatency.value = false
  }
}

const refreshReadonlyData = async () => {
  if (refreshing.value) return

  refreshing.value = true
  try {
    const results = await Promise.allSettled([fetchConfigs(), fetchProxies(), fetchRules()])
    const failed = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    )

    if (failed) notifyRequestError(failed.reason)
  } finally {
    refreshing.value = false
  }
}
</script>

<template>
  <div class="mobile-dashboard">
    <div
      class="zd-dashboard-scroll"
      data-page-swipe-ignore
    >
      <div class="zd-dashboard-shell">
        <div class="zd-dashboard-stack">
          <MobileReveal :index="0">
            <MobileDashboardHeader
              :status="connectionStatus"
              :status-label="statusLabel"
              @open-backend="openBackend"
            />
          </MobileReveal>

          <MobileReveal :index="1">
            <MobileBackendStatusCard
              :backend-name="backendName"
              :core-name="coreName"
              :core-logo="coreLogo"
              :version="versionText"
              :mode-label="modeLabel"
              :backend-type-label="backendTypeLabel"
              :status="connectionStatus"
              :latency="latency"
            />
          </MobileReveal>

          <MobileReveal :index="2">
            <MobileTrafficCard
              :download-speed="downloadSpeed"
              :upload-speed="uploadSpeed"
              :download-history="downloadSpeedHistory"
              :upload-history="uploadSpeedHistory"
              :connected="connected"
            />
          </MobileReveal>

          <MobileReveal :index="3">
            <MobileMetricsCard
              :today-ready="todayReady"
              :today-download="todayDownload"
              :today-upload="todayUpload"
              :today-total="todayTotal"
              :total-traffic="totalTraffic"
              :active-connections="activeConnections.length"
              @open-connections="navigate('connections')"
            />
          </MobileReveal>

          <MobileReveal :index="4">
            <MobileProxySummaryCard
              :group-name="primaryGroupName"
              :node-name="nodeName"
              :group-type="groupType"
              :latency="proxyLatency"
              :chain="proxyChain"
              :icon="proxyIcon"
              @open-proxies="navigate('proxies')"
            />
          </MobileReveal>

          <MobileReveal :index="5">
            <MobileQuickActions
              :latency-test-enabled="latencyTestEnabled"
              :testing="testingLatency"
              :refreshing="refreshing"
              @latency-test="runLatencyTest"
              @open-logs="navigate('logs')"
              @open-backend="openBackend"
              @refresh="refreshReadonlyData"
            />
          </MobileReveal>
        </div>
      </div>
    </div>

    <MobileBottomNav
      active="dashboard"
      @navigate="navigate"
    />
  </div>
</template>
