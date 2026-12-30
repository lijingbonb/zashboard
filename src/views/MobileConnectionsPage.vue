<script setup lang="ts">
import { can } from '@/assembly/backend'
import {
  activeConnections,
  connectionAccessor,
  disconnectById,
  downloadTotal,
  uploadTotal,
} from '@/assembly/connections'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileFilterChips, {
  type MobileFilterOption,
} from '@/components/mobile-app/MobileFilterChips.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileSearchField from '@/components/mobile-app/MobileSearchField.vue'
import MobileVirtualList from '@/components/mobile-app/MobileVirtualList.vue'
import MobileConnectionCard from '@/components/mobile-connections/MobileConnectionCard.vue'
import MobileConnectionDetailsSheet from '@/components/mobile-connections/MobileConnectionDetailsSheet.vue'
import MobileConnectionsSummary from '@/components/mobile-connections/MobileConnectionsSummary.vue'
import {
  getChainsStringFromConnection,
  getConnectionRule,
  getConnectionRulePayload,
  getConnectionSourceIP,
  getDestinationFromConnection,
  getHostFromConnection,
  getProcessFromConnection,
} from '@/helper'
import { notifyRequestError } from '@/helper/request-error'
import type { Connection } from '@/types'
import { Cable, SearchX } from '@lucide/vue'
import { computed, ref, watch } from 'vue'

type NetworkFilter = 'all' | 'tcp' | 'udp' | 'quic'

const query = ref('')
const networkFilter = ref<NetworkFilter>('all')
const selectedId = ref('')
const detailOpen = ref(false)
const closingIds = ref(new Set<string>())
const visibleLimit = ref(24)
const canClose = computed(() => can('connectionsClose'))

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
const connectionKey = (connection: Connection) => connection.id

const searchableValues = (connection: Connection) => [
  getHostFromConnection(connection),
  getDestinationFromConnection(connection),
  getConnectionRule(connection),
  getConnectionRulePayload(connection),
  getChainsStringFromConnection(connection),
  getConnectionSourceIP(connection),
  getProcessFromConnection(connection),
]

const filteredConnections = computed(() => {
  const keyword = normalizedQuery.value
  const network = networkFilter.value
  if (!keyword && network === 'all') return activeConnections.value
  const accessor = connectionAccessor()
  return activeConnections.value.filter((connection) => {
    if (network !== 'all' && accessor.network(connection).toLowerCase() !== network) return false
    if (!keyword) return true
    return searchableValues(connection).some((value) => value.toLowerCase().includes(keyword))
  })
})

const visibleConnections = computed(() => filteredConnections.value.slice(0, visibleLimit.value))

const summary = computed(() => {
  const accessor = connectionAccessor()
  let tcp = 0
  let udp = 0
  let quic = 0
  let downloadSpeed = 0
  let uploadSpeed = 0
  for (const connection of activeConnections.value) {
    const network = accessor.network(connection).toLowerCase()
    if (network === 'tcp') tcp++
    if (network === 'udp') udp++
    if (network === 'quic') quic++
    downloadSpeed += Math.max(0, connection.downloadSpeed)
    uploadSpeed += Math.max(0, connection.uploadSpeed)
  }
  return { tcp, udp, quic, downloadSpeed, uploadSpeed }
})

const filterOptions = computed<MobileFilterOption<NetworkFilter>[]>(() => [
  { value: 'all', label: '全部', count: activeConnections.value.length },
  { value: 'tcp', label: 'TCP', count: summary.value.tcp },
  { value: 'udp', label: 'UDP', count: summary.value.udp },
  { value: 'quic', label: 'QUIC', count: summary.value.quic },
])

const selectedConnection = computed(() => {
  if (!selectedId.value) return null
  return activeConnections.value.find((connection) => connection.id === selectedId.value) ?? null
})

const openDetails = (connection: Connection) => {
  selectedId.value = connection.id
  detailOpen.value = true
}

const closeConnection = async (connection: Connection) => {
  if (!canClose.value || closingIds.value.has(connection.id)) return
  closingIds.value = new Set(closingIds.value).add(connection.id)

  try {
    await disconnectById(connection.id)
    if (selectedId.value === connection.id) {
      detailOpen.value = false
      selectedId.value = ''
    }
  } catch (error) {
    notifyRequestError(error)
  } finally {
    const next = new Set(closingIds.value)
    next.delete(connection.id)
    closingIds.value = next
  }
}

watch(selectedConnection, (connection) => {
  if (!connection) {
    detailOpen.value = false
    selectedId.value = ''
  }
})

watch([query, networkFilter], () => {
  visibleLimit.value = 24
})
</script>

<template>
  <MobileAppPage active="connections">
    <MobilePageHeader
      title="连接"
      subtitle="查看实时会话、流量与策略链路"
      :icon="Cable"
    >
      <template #actions>
        <span
          class="zd-mobile-pill"
          data-tone="info"
        >
          <span class="zd-live-dot is-live size-1.5 rounded-full" />
          LIVE
        </span>
      </template>
    </MobilePageHeader>

    <MobileConnectionsSummary
      :count="activeConnections.length"
      :download-speed="summary.downloadSpeed"
      :upload-speed="summary.uploadSpeed"
      :download-total="downloadTotal"
      :upload-total="uploadTotal"
    />

    <section class="zd-connection-controls">
      <MobileSearchField
        v-model="query"
        placeholder="搜索域名、规则、来源或进程"
        aria-label="搜索连接"
      />
      <MobileFilterChips
        v-model="networkFilter"
        :options="filterOptions"
        ariaLabel="连接类型筛选"
      />
    </section>

    <MobileVirtualList
      v-if="visibleConnections.length"
      v-slot="{ item: connection }"
      class="zd-connection-list"
      :items="visibleConnections"
      :item-key="connectionKey"
      :estimate-size="80"
      :gap="8"
      recycle
    >
      <MobileConnectionCard
        :connection="connection"
        :pending="closingIds.has(connection.id)"
        :can-close="canClose"
        @open="openDetails(connection)"
        @close="closeConnection(connection)"
      />
    </MobileVirtualList>

    <button
      v-if="visibleConnections.length < filteredConnections.length"
      type="button"
      class="zd-connection-load-more zd-mobile-button-soft"
      @click="visibleLimit += 24"
    >
      加载更多连接
      <span> 还有 {{ filteredConnections.length - visibleConnections.length }} 条 </span>
    </button>

    <section
      v-if="!visibleConnections.length"
      class="zd-mobile-card"
    >
      <MobileEmptyState
        :icon="activeConnections.length ? SearchX : Cable"
        :title="activeConnections.length ? '没有匹配的连接' : '当前没有活跃连接'"
        :description="
          activeConnections.length
            ? '换个关键词或筛选条件再试试。'
            : '后端有新连接后，这里会实时出现。'
        "
      />
    </section>

    <MobileConnectionDetailsSheet
      v-model:open="detailOpen"
      :connection="selectedConnection"
      :can-close="canClose"
      :closing="selectedConnection ? closingIds.has(selectedConnection.id) : false"
      @close-connection="selectedConnection && closeConnection(selectedConnection)"
    />
  </MobileAppPage>
</template>

<style scoped>
.zd-connection-controls {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-block: -6px;
}

.zd-connection-load-more {
  display: flex;
  min-height: 46px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  font-size: 12px;
  font-weight: 560;
}

.zd-connection-load-more span {
  color: var(--zd-text-3);
  font-size: 10.5px;
  font-weight: 500;
}
</style>
