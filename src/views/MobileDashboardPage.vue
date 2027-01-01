<script setup lang="ts">
import { configs } from '@/assembly/config'
import { activeConnections } from '@/assembly/connections'
import {
  downloadSpeed,
  downloadSpeedHistory,
  uploadSpeed,
  uploadSpeedHistory,
} from '@/assembly/overview'
import { backendProbe, coreBrand, version } from '@/assembly/version'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileBackendStatusCard from '@/components/mobile-dashboard/MobileBackendStatusCard.vue'
import MobileDashboardHeader from '@/components/mobile-dashboard/MobileDashboardHeader.vue'
import MobileMetricsCard from '@/components/mobile-dashboard/MobileMetricsCard.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileTrafficCard from '@/components/mobile-dashboard/MobileTrafficCard.vue'
import type { DashboardConnectionStatus } from '@/components/mobile-dashboard/types'
import ConnectionStatus from '@/components/overview/ConnectionStatus.vue'
import { useMobileDashboardTraffic } from '@/composables/use-mobile-dashboard-traffic'
import { useMobileTabNavigation } from '@/composables/use-mobile-tab-navigation'
import { getLabelFromBackend } from '@/helper/utils'
import { showOverviewPreview } from '@/store/settings'
import { activeBackend, openBackendManager } from '@/store/setup'
import { computed } from 'vue'

const navigate = useMobileTabNavigation()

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

const openBackend = () => {
  openBackendManager()
}
</script>

<template>
  <MobileAppPage active="dashboard">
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

    <MobileReveal
      v-if="showOverviewPreview"
      :index="4"
    >
      <div
        class="zd-dashboard-overview zd-glass zd-card wrap-anywhere"
        role="region"
        :aria-label="$t('overview')"
      >
        <div class="base-container w-full p-4">
          <div class="grid grid-cols-1 gap-3">
            <ConnectionStatus />
          </div>
        </div>
      </div>
    </MobileReveal>
  </MobileAppPage>
</template>
