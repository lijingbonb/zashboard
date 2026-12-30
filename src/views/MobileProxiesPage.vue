<script setup lang="ts">
import { can } from '@/assembly/backend'
import {
  fetchProxies,
  getLatencyByName,
  getTestUrl,
  handlerProxySelect,
  isLatencyTestable,
  proxyGroupLatencyTest,
  proxyGroupList,
  proxyLatencyTest,
  proxyMap,
} from '@/assembly/proxies'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileFilterChips, {
  type MobileFilterOption,
} from '@/components/mobile-app/MobileFilterChips.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileProxiesSummary from '@/components/mobile-proxies/MobileProxiesSummary.vue'
import MobileProxyChainSheet from '@/components/mobile-proxies/MobileProxyChainSheet.vue'
import MobileProxyGroupCard from '@/components/mobile-proxies/MobileProxyGroupCard.vue'
import {
  GROUP_TYPE_FILTER_ORDER,
  groupTypeFilterKey,
  groupTypeFilterLabel,
  proxyGroupTestKey,
  proxyNodeSelectKey,
  proxyNodeTestKey,
  type GroupTypeFilter,
} from '@/components/mobile-proxies/format'
import { Button } from '@/components/ui/button'
import { isProxyGroup } from '@/helper'
import { notifyRequestError } from '@/helper/request-error'
import { CircleAlert, Globe2, ListFilter, RefreshCw } from '@lucide/vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'

const typeFilter = ref<GroupTypeFilter>('all')
const expandedGroupName = ref<string | null>(null)
const activeGroupTestKey = ref<string | null>(null)
const activeNodeTestKeys = reactive(new Set<string>())
const selectingKey = ref<string | null>(null)
const chainSheetOpen = ref(false)
const chainGroupName = ref('')
const refreshing = ref(false)
const initialLoading = ref(true)
const loadError = ref(false)

const latencyTestEnabled = computed(() => can('latencyTest'))

const groupTypeCounts = computed(() => {
  const counts = new Map<GroupTypeFilter, number>()

  for (const name of proxyGroupList.value) {
    const filter = groupTypeFilterKey(proxyMap.value[name]?.type)
    counts.set(filter, (counts.get(filter) ?? 0) + 1)
  }

  return counts
})

const filterOptions = computed<MobileFilterOption<GroupTypeFilter>[]>(() => {
  const counts = groupTypeCounts.value
  const options: MobileFilterOption<GroupTypeFilter>[] = [
    { value: 'all', label: groupTypeFilterLabel('all'), count: proxyGroupList.value.length },
  ]

  for (const filter of GROUP_TYPE_FILTER_ORDER) {
    const count = counts.get(filter) ?? 0
    if (count > 0) {
      options.push({
        value: filter,
        label: groupTypeFilterLabel(filter),
        count,
      })
    }
  }

  const otherCount = counts.get('other') ?? 0
  if (otherCount > 0) {
    options.push({
      value: 'other',
      label: groupTypeFilterLabel('other'),
      count: otherCount,
    })
  }

  return options
})

const nodeGroupMap = computed(() => {
  const result = new Map<string, Set<string>>()

  for (const groupName of proxyGroupList.value) {
    const group = proxyMap.value[groupName]
    if (!group) continue

    for (const nodeName of group.all ?? []) {
      if (isProxyGroup(nodeName) || !isLatencyTestable(nodeName)) continue

      let groups = result.get(nodeName)
      if (!groups) {
        groups = new Set<string>()
        result.set(nodeName, groups)
      }
      groups.add(groupName)
    }
  }

  return result
})

const nodeCount = computed(() => nodeGroupMap.value.size)
const testedCount = computed(() => {
  let count = 0

  for (const [nodeName, groups] of nodeGroupMap.value) {
    for (const groupName of groups) {
      if (getLatencyByName(nodeName, groupName) > 0) {
        count++
        break
      }
    }
  }

  return count
})

const filteredGroups = computed(() =>
  proxyGroupList.value.filter((groupName) => {
    const group = proxyMap.value[groupName]
    if (!group) return false
    return typeFilter.value === 'all' || groupTypeFilterKey(group.type) === typeFilter.value
  }),
)

const toggleGroup = (name: string) => {
  expandedGroupName.value = expandedGroupName.value === name ? null : name
}

const refreshProxies = async () => {
  if (refreshing.value) return

  refreshing.value = true
  if (!proxyGroupList.value.length) initialLoading.value = true

  try {
    await fetchProxies()
    loadError.value = false
  } catch (error) {
    loadError.value = true
    notifyRequestError(error)
  } finally {
    refreshing.value = false
    initialLoading.value = false
  }
}

const testGroup = async (groupName: string) => {
  if (!latencyTestEnabled.value || activeGroupTestKey.value !== null || activeNodeTestKeys.size) {
    return
  }

  activeGroupTestKey.value = proxyGroupTestKey(groupName)
  try {
    await proxyGroupLatencyTest(groupName, { showProgressToast: false })
  } catch (error) {
    notifyRequestError(error)
  } finally {
    activeGroupTestKey.value = null
  }
}

const testNode = async (groupName: string, nodeName: string) => {
  if (!latencyTestEnabled.value || activeGroupTestKey.value !== null) return

  const key = proxyNodeTestKey(groupName, nodeName)
  if (activeNodeTestKeys.has(key) || !isLatencyTestable(nodeName)) return

  activeNodeTestKeys.add(key)
  try {
    await proxyLatencyTest(nodeName, getTestUrl(groupName))
  } catch (error) {
    notifyRequestError(error)
  } finally {
    activeNodeTestKeys.delete(key)
  }
}

const selectNode = async (groupName: string, nodeName: string) => {
  if (selectingKey.value !== null) return

  selectingKey.value = proxyNodeSelectKey(groupName, nodeName)
  try {
    await handlerProxySelect(groupName, nodeName)
  } catch (error) {
    notifyRequestError(error)
  } finally {
    selectingKey.value = null
  }
}

const openProxyChain = (groupName: string) => {
  chainGroupName.value = groupName
  chainSheetOpen.value = true
}

watch(
  () => filterOptions.value.map((option) => option.value),
  (availableFilters) => {
    if (!availableFilters.includes(typeFilter.value)) {
      typeFilter.value = 'all'
    }
  },
)

watch(proxyGroupList, (groups) => {
  const validGroups = new Set(groups)
  if (expandedGroupName.value && !validGroups.has(expandedGroupName.value)) {
    expandedGroupName.value = null
  }

  if (groups.length) {
    loadError.value = false
  }

  if (chainGroupName.value && !validGroups.has(chainGroupName.value)) {
    chainSheetOpen.value = false
    chainGroupName.value = ''
  }
})

watch(filteredGroups, (groups) => {
  if (expandedGroupName.value && !groups.includes(expandedGroupName.value)) {
    expandedGroupName.value = null
  }
})

onMounted(() => {
  void refreshProxies()
})
</script>

<template>
  <MobileAppPage active="proxies">
    <MobileReveal :index="0">
      <MobilePageHeader
        class="zd-proxies-header"
        title="代理"
        subtitle="切换策略节点、查看代理链与延迟"
        :icon="Globe2"
      >
        <template #actions>
          <span
            class="zd-mobile-pill"
            data-tone="info"
          >
            {{ proxyGroupList.length }} 组
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="zd-proxies-refresh"
            :disabled="refreshing"
            :aria-label="refreshing ? '正在刷新代理' : '刷新代理'"
            @click="refreshProxies"
          >
            <RefreshCw :class="{ 'is-spinning': refreshing }" />
          </Button>
        </template>
      </MobilePageHeader>
    </MobileReveal>

    <MobileReveal :index="1">
      <MobileProxiesSummary
        :group-count="proxyGroupList.length"
        :node-count="nodeCount"
        :tested-count="testedCount"
      />
    </MobileReveal>

    <MobileReveal :index="2">
      <section
        class="zd-proxies-section"
        aria-label="策略组"
      >
        <MobileFilterChips
          v-model="typeFilter"
          :options="filterOptions"
          ariaLabel="策略组类型筛选"
        />

        <div
          v-if="loadError && proxyGroupList.length"
          class="zd-proxies-inline-error"
          role="alert"
        >
          <CircleAlert
            class="size-4 shrink-0"
            aria-hidden="true"
          />
          <span>刷新失败，当前显示上次同步的数据。</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="zd-proxies-retry-inline"
            :disabled="refreshing"
            @click="refreshProxies"
          >
            重试
          </Button>
        </div>

        <div
          v-if="filteredGroups.length"
          class="zd-proxies-list"
        >
          <MobileProxyGroupCard
            v-for="groupName in filteredGroups"
            :key="groupName"
            v-memo="[
              expandedGroupName === groupName,
              latencyTestEnabled,
              activeGroupTestKey,
              expandedGroupName === groupName ? selectingKey : null,
            ]"
            :name="groupName"
            :expanded="expandedGroupName === groupName"
            :latency-test-enabled="latencyTestEnabled"
            :active-group-test-key="activeGroupTestKey"
            :active-node-test-keys="activeNodeTestKeys"
            :selecting-key="expandedGroupName === groupName ? selectingKey : null"
            @toggle="toggleGroup(groupName)"
            @test-group="testGroup(groupName)"
            @test-node="testNode(groupName, $event)"
            @select-node="selectNode(groupName, $event)"
            @open-chain="openProxyChain(groupName)"
          />
        </div>

        <MobileEmptyState
          v-else-if="initialLoading && !proxyGroupList.length"
          :icon="Globe2"
          title="正在读取代理数据"
          description="正在同步当前后端的策略组与节点。"
        />
        <MobileEmptyState
          v-else-if="loadError && !proxyGroupList.length"
          :icon="CircleAlert"
          title="代理数据读取失败"
          description="检查后端连接后重试。"
        >
          <Button
            type="button"
            variant="glass"
            size="sm"
            class="zd-mobile-button-soft"
            :disabled="refreshing"
            @click="refreshProxies"
          >
            重新加载
          </Button>
        </MobileEmptyState>
        <MobileEmptyState
          v-else-if="!proxyGroupList.length"
          :icon="Globe2"
          title="暂无策略组"
          description="当前后端没有返回可管理的策略组。"
        />
        <MobileEmptyState
          v-else
          :icon="ListFilter"
          title="没有匹配的策略组"
          :description="
            typeFilter !== 'all'
              ? '请选择其他策略组类型或清除筛选。'
              : '当前策略组数据尚未同步完成，请稍后刷新。'
          "
        >
          <Button
            type="button"
            variant="glass"
            size="sm"
            class="zd-mobile-button-soft"
            @click="typeFilter = 'all'"
          >
            清除筛选
          </Button>
        </MobileEmptyState>
      </section>
    </MobileReveal>

    <MobileProxyChainSheet
      v-model:open="chainSheetOpen"
      :group-name="chainGroupName"
    />
  </MobileAppPage>
</template>

<style scoped>
.zd-proxies-header {
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.zd-proxies-header :deep(.zd-mobile-page-heading) {
  flex: 1;
  gap: 8px;
}

.zd-proxies-header :deep(.zd-mobile-page-title) {
  font-size: 18px;
  line-height: 22px;
}

.zd-proxies-header :deep(.zd-mobile-page-subtitle) {
  margin-top: 1px;
  font-size: 11px;
  line-height: 15px;
}

.zd-proxies-header :deep(.zd-mobile-page-actions) {
  gap: 6px;
}

.zd-proxies-header .zd-mobile-pill {
  padding-inline: 6px;
}

.zd-proxies-header :deep(.zd-mobile-page-mark),
.zd-proxies-refresh {
  width: 36px;
  height: 36px;
}

.zd-proxies-refresh {
  position: relative;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  background: var(--zd-glass);
  box-shadow: none;
}

/* Keep the refresh target at 44px around the compact button. */
.zd-proxies-refresh::after {
  position: absolute;
  inset: -5px;
  content: '';
}

.zd-proxies-refresh svg {
  width: 17px;
  height: 17px;
}

.zd-proxies-refresh svg.is-spinning {
  animation: zd-proxies-spin 0.8s linear infinite;
}

.zd-proxies-section {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}

.zd-proxies-section > .zd-mobile-chip-scroll {
  min-width: 0;
  gap: 4px;
  margin: -6px 0 0;
  padding: 2px;
  scroll-padding-inline: 2px;
}

.zd-proxies-section :deep(.zd-mobile-chip) {
  flex: 1 0 auto;
  justify-content: center;
  gap: 4px;
  padding-inline: 6px;
}

@media (max-width: 360px) {
  .zd-proxies-section :deep(.zd-mobile-chip) {
    padding-inline: 4px;
    font-size: 11px;
  }

  .zd-proxies-section :deep(.zd-mobile-chip-count) {
    min-width: 16px;
    padding-inline: 3px;
  }
}

.zd-proxies-inline-error {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--zd-danger);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-proxies-inline-error > span {
  min-width: 0;
  flex: 1;
}

.zd-proxies-retry-inline {
  min-height: 32px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-danger);
  background: var(--zd-glass);
  font-size: 10px;
}

.zd-proxies-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 10px;
  align-items: start;
}

@keyframes zd-proxies-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-proxies-refresh svg.is-spinning {
    animation-duration: 0.01ms;
  }
}
</style>
