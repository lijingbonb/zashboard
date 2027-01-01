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
  CONNECTION_PAGE_SIZE as PAGE_SIZE,
  useMobileReadingPosition,
  useMobileReadingState,
  type ReadingList,
} from '@/composables/use-mobile-reading'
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
import { computed, ref, useTemplateRef, watch } from 'vue'

type ConnectionView = 'raw' | 'policy'
type PolicyLoadMore = { key: string; group: ConnectionPolicyGroup; remaining: number }
type ConnectionItem = Connection | ConnectionPolicyGroup | PolicyLoadMore

const viewOptions: MobileFilterOption<ConnectionView>[] = [
  { value: 'raw', label: '原始' },
  { value: 'policy', label: '按策略' },
]
const { view, query, rawLimit, policyLimits, expandedPolicies, collapsedMatches, position } =
  useMobileReadingState().connections
const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
const connectionList = useTemplateRef<ReadingList>('connectionList')
const byPolicy = computed(() => view.value === 'policy')
const selectedId = ref('')
const detailOpen = ref(false)
const closingIds = ref(new Set<string>())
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

const visibleRawConnections = computed(() => filteredConnections.value.slice(0, rawLimit.value))

const policyGroups = computed(() =>
  byPolicy.value ? groupConnectionsByPolicy(filteredConnections.value) : [],
)
const isExpanded = (key: string) =>
  normalizedQuery.value ? !collapsedMatches.has(key) : expandedPolicies.has(key)

const togglePolicy = (key: string) => {
  const toggled = normalizedQuery.value ? collapsedMatches : expandedPolicies
  if (toggled.has(key)) toggled.delete(key)
  else toggled.add(key)
}

const policyLimit = (key: string) => policyLimits.get(key) ?? PAGE_SIZE
const loadMorePolicy = (key: string) => {
  policyLimits.set(key, policyLimit(key) + PAGE_SIZE)
}

// Measure each header, connection and load-more button as its own virtual row.
const groupedRows = computed(() => {
  const items: ConnectionItem[] = []
  const ends = new Set<string>()
  for (const group of policyGroups.value) {
    items.push(group)
    if (!isExpanded(group.key)) continue
    const { connections, key } = group
    const visible = Math.min(policyLimit(key), connections.length)
    for (let i = 0; i < visible; i++) items.push(connections[i])
    if (visible < connections.length) {
      items.push({ key: `more:${key}`, group, remaining: connections.length - visible })
    } else if (visible) {
      ends.add(connections[visible - 1].id)
    }
  }
  return { items, ends }
})
const listItems = computed<ConnectionItem[]>(() =>
  byPolicy.value ? groupedRows.value.items : visibleRawConnections.value,
)
useMobileReadingPosition(position, {
  root: () => readingPage.value?.scroller ?? null,
  lists: () => [connectionList.value],
})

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
  rawLimit.value = PAGE_SIZE
})
watch(normalizedQuery, () => {
  collapsedMatches.clear()
  policyLimits.clear()
})
watch(policyGroups, (groups) => {
  if (!byPolicy.value) return
  // Filtered-out groups can still be expanded in the unfiltered view.
  const toggled = normalizedQuery.value ? collapsedMatches : expandedPolicies
  if (!policyLimits.size && !toggled.size) return
  const keys = new Set(groups.map((group) => group.key))
  for (const key of policyLimits.keys()) if (!keys.has(key)) policyLimits.delete(key)
  for (const key of toggled) if (!keys.has(key)) toggled.delete(key)
})
</script>

<template>
  <MobileAppPage
    ref="readingPage"
    active="connections"
  >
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
      v-if="listItems.length"
      ref="connectionList"
      v-slot="{ item }"
      class="zd-connection-list"
      :items="listItems"
      :item-key="connectionKey"
      :estimate-size="80"
      :gap="8"
      :recycle="!byPolicy"
      :aria-label="byPolicy ? '按完整策略链分组的连接' : '活跃连接列表'"
    >
      <div
        v-if="'remaining' in item"
        class="zd-connection-branch is-last"
      >
        <Button
          type="button"
          variant="outline"
          class="zd-policy-load-more w-full"
          :aria-label="`加载更多 ${item.group.name} 的连接，还有 ${item.remaining} 条`"
          @click="loadMorePolicy(item.group.key)"
        >
          加载更多连接
          <span>还有 {{ item.remaining }} 条</span>
        </Button>
      </div>
      <MobileConnectionPolicyHeader
        v-else-if="!('id' in item)"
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
      v-if="!byPolicy && visibleRawConnections.length < filteredConnections.length"
      type="button"
      variant="outline"
      class="zd-connection-load-more"
      @click="rawLimit += PAGE_SIZE"
    >
      加载更多连接
      <span> 还有 {{ filteredConnections.length - visibleRawConnections.length }} 条 </span>
    </Button>

    <section
      v-if="!listItems.length"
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
