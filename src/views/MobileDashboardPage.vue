<script setup lang="ts">
import { activeConnections } from '@/assembly/connections'
import {
  downloadSpeed,
  downloadSpeedHistory,
  uploadSpeed,
  uploadSpeedHistory,
} from '@/assembly/overview'
import { backendProbe } from '@/assembly/version'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileDashboardHeader from '@/components/mobile-dashboard/MobileDashboardHeader.vue'
import MobileMetricsCard from '@/components/mobile-dashboard/MobileMetricsCard.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileTrafficCard from '@/components/mobile-dashboard/MobileTrafficCard.vue'
import type { DashboardConnectionStatus } from '@/components/mobile-dashboard/types'
import MobileProxyProviders from '@/components/mobile-proxies/MobileProxyProviders.vue'
import ConnectionStatus from '@/components/overview/ConnectionStatus.vue'
import { useMobileDashboardTraffic } from '@/composables/use-mobile-dashboard-traffic'
import {
  elementReadingList,
  useMobileReadingPosition,
  useMobileReadingState,
} from '@/composables/use-mobile-reading'
import { useMobileTabNavigation } from '@/composables/use-mobile-tab-navigation'
import { showOverviewPreview } from '@/store/settings'
import { activeBackend, openBackendManager } from '@/store/setup'
import { computed, useTemplateRef } from 'vue'

const navigate = useMobileTabNavigation()
const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
useMobileReadingPosition(useMobileReadingState().dashboard.position, {
  root: () => readingPage.value?.scroller ?? null,
  lists: (root) => [elementReadingList(root, 'data-provider-key')],
})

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
</script>

<template>
  <MobileAppPage
    ref="readingPage"
    active="dashboard"
  >
    <MobileReveal :index="0">
      <MobileDashboardHeader
        :status="connectionStatus"
        :status-label="statusLabel"
        @open-backend="openBackendManager()"
      />
    </MobileReveal>

    <MobileReveal :index="1">
      <MobileTrafficCard
        :download-speed="downloadSpeed"
        :upload-speed="uploadSpeed"
        :download-history="downloadSpeedHistory"
        :upload-history="uploadSpeedHistory"
        :connected="connected"
      />
    </MobileReveal>

    <MobileReveal :index="2">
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
      :index="3"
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

    <MobileReveal :index="showOverviewPreview ? 4 : 3">
      <MobileProxyProviders />
    </MobileReveal>
  </MobileAppPage>
</template>
