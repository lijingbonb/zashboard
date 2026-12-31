<script setup lang="ts">
import { can } from '@/assembly/backend'
import {
  activeConnections,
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
import MobileConnectionPolicyHeader from '@/components/mobile-connections/MobileConnectionPolicyHeader.vue'
import MobileConnectionsSummary from '@/components/mobile-connections/MobileConnectionsSummary.vue'
import {
  connectionPolicy,
  groupConnectionsByPolicy,
  type ConnectionPolicyGroup,
} from '@/components/mobile-connections/policies'
import { Button } from '@/components/ui/button'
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
import { computed, reactive, ref, watch } from 'vue'

type ConnectionView = 'raw' | 'policy'
type ConnectionItem = Connection | ConnectionPolicyGroup

const viewOptions: MobileFilterOption<ConnectionView>[] = [
  { value: 'raw', label: '原始' },
  { value: 'policy', label: '按策略' },
]
const view = ref<ConnectionView>('policy')
const byPolicy = computed(() => view.value === 'policy')
const query = ref('')
const selectedId = ref('')
const detailOpen = ref(false)
const closingIds = ref(new Set<string>())
const visibleLimit = ref(24)
const canClose = computed(() => can('connectionsClose'))

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
const connectionKey = (item: ConnectionItem) => ('id' in item ? `connection:${item.id}` : item.key)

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
  if (!keyword) return activeConnections.value
  return activeConnections.value.filter(
    (connection) =>
      searchableValues(connection).some((value) => value.toLowerCase().includes(keyword)) ||
      (byPolicy.value && connectionPolicy(connection).toLowerCase().includes(keyword)),
  )
})

const visibleConnections = computed(() => filteredConnections.value.slice(0, visibleLimit.value))

const policyGroups = computed(() =>
  groupConnectionsByPolicy(filteredConnections.value, visibleLimit.value),
)
const expandedPolicies = reactive(new Set<string>())
const collapsedMatches = reactive(new Set<string>())
const isExpanded = (key: string) =>
  normalizedQuery.value ? !collapsedMatches.has(key) : expandedPolicies.has(key)

const togglePolicy = (key: string) => {
  const toggled = normalizedQuery.value ? collapsedMatches : expandedPolicies
  if (toggled.has(key)) toggled.delete(key)
  else toggled.add(key)
}

// Each header and connection is independently measured, even in very large groups.
const groupedRows = computed(() => {
  const items: ConnectionItem[] = []
  const ends = new Set<string>()
  for (const group of policyGroups.value) {
    items.push(group)
    if (!isExpanded(group.key)) continue
    for (const connection of group.connections) items.push(connection)
    ends.add(group.connections[group.connections.length - 1].id)
  }
  return { items, ends }
})
const listItems = computed<ConnectionItem[]>(() =>
  byPolicy.value ? groupedRows.value.items : visibleConnections.value,
)

const summary = computed(() => {
  let downloadSpeed = 0
  let uploadSpeed = 0
  for (const connection of activeConnections.value) {
    downloadSpeed += Math.max(0, connection.downloadSpeed)
    uploadSpeed += Math.max(0, connection.uploadSpeed)
  }
  return { downloadSpeed, uploadSpeed }
})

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

watch(query, () => {
  visibleLimit.value = 24
})
watch(normalizedQuery, () => collapsedMatches.clear())
</script>

<template>
  <MobileAppPage active="connections">
    <MobilePageHeader
      title="连接"
      subtitle="查看实时会话、流量与策略链路"
      :icon="Cable"
    >
      <template #pill>
        <span class="zd-live-dot is-live size-1.5 rounded-full" />
        LIVE
      </template>
    </MobilePageHeader>

    <MobileFilterChips
      v-model="view"
      :options="viewOptions"
      ariaLabel="连接视图"
    />

    <MobileConnectionsSummary
      :count="activeConnections.length"
      :download-speed="summary.downloadSpeed"
      :upload-speed="summary.uploadSpeed"
      :download-total="downloadTotal"
      :upload-total="uploadTotal"
    />

    <MobileSearchField
      v-model="query"
      class="zd-connection-search"
      placeholder="搜索域名、规则、来源或进程"
      aria-label="搜索连接"
    />

    <MobileVirtualList
      v-if="visibleConnections.length"
      v-slot="{ item }"
      class="zd-connection-list"
      :items="listItems"
      :item-key="connectionKey"
      :estimate-size="80"
      :gap="8"
      :recycle="!byPolicy"
      :aria-label="byPolicy ? '按完整策略链分组的连接' : '活跃连接列表'"
    >
      <MobileConnectionPolicyHeader
        v-if="!('id' in item)"
        :group="item"
        :expanded="isExpanded(item.key)"
        @toggle="togglePolicy(item.key)"
      />
      <div
        v-else
        :class="{
          'zd-connection-branch': byPolicy,
          'is-last': byPolicy && groupedRows.ends.has(item.id),
        }"
      >
        <MobileConnectionCard
          :connection="item"
          :pending="closingIds.has(item.id)"
          :can-close="canClose"
          @open="openDetails(item)"
          @close="closeConnection(item)"
        />
      </div>
    </MobileVirtualList>

    <Button
      v-if="visibleConnections.length < filteredConnections.length"
      type="button"
      variant="outline"
      class="zd-connection-load-more"
      @click="visibleLimit += 24"
    >
      加载更多连接
      <span> 还有 {{ filteredConnections.length - visibleConnections.length }} 条 </span>
    </Button>

    <section
      v-if="!visibleConnections.length"
      class="zd-mobile-card"
    >
      <MobileEmptyState
        :icon="activeConnections.length ? SearchX : Cable"
        :title="activeConnections.length ? '没有匹配的连接' : '当前没有活跃连接'"
        :description="
          activeConnections.length ? '换个关键词再试试。' : '后端有新连接后，这里会实时出现。'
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
.zd-connection-search {
  margin-block: -6px;
}

.zd-connection-branch {
  position: relative;
  min-width: 0;
  padding-inline-start: 22px;
}

.zd-connection-branch::before,
.zd-connection-branch::after {
  position: absolute;
  inset-inline-start: 10px;
  background: var(--zd-border);
  content: '';
  pointer-events: none;
}

.zd-connection-branch::before {
  inset-block: -8px 0;
  width: 1px;
}

.zd-connection-branch.is-last::before {
  inset-block-end: calc(100% - 20px);
}

.zd-connection-branch::after {
  top: 20px;
  width: 12px;
  height: 1px;
}
</style>
