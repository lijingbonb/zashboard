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
import MobileAlert from '@/components/mobile-app/MobileAlert.vue'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileFilterChips, {
  type MobileFilterOption,
} from '@/components/mobile-app/MobileFilterChips.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileNodeNameSheet from '@/components/mobile-proxies/MobileNodeNameSheet.vue'
import MobileProxiesSummary from '@/components/mobile-proxies/MobileProxiesSummary.vue'
import MobileProxyGroupCard from '@/components/mobile-proxies/MobileProxyGroupCard.vue'
import MobileProxyProviders from '@/components/mobile-proxies/MobileProxyProviders.vue'
import MobileProxySettingsSheet from '@/components/mobile-proxies/MobileProxySettingsSheet.vue'
import MobileProxyTabs from '@/components/mobile-proxies/MobileProxyTabs.vue'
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
import {
  elementReadingList,
  useMobileReadingPosition,
  useMobileReadingState,
} from '@/composables/use-mobile-reading'
import { isHiddenGroup, isProxyGroup } from '@/helper'
import { notifyRequestError } from '@/helper/request-error'
import { disableProxiesPageTextSelect, manageHiddenGroup } from '@/store/settings'
import { activeUuid } from '@/store/setup'
import { CircleAlert, Globe2, RefreshCw, Settings2 } from '@lucide/vue'
import { useSessionStorage } from '@vueuse/core'
import { computed, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'

const selectedTypes = useSessionStorage<Partial<Record<string, GroupTypeFilter>>>(
  'cache/mobile-proxy-group-types',
  {},
)
const {
  expandedGroup: expandedGroupName,
  position: readingPosition,
  view,
} = useMobileReadingState().proxies
const showingProviders = computed(() => view.value === 'providers')
const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
useMobileReadingPosition(readingPosition, {
  root: () => readingPage.value?.scroller ?? null,
  lists: (root) => [
    elementReadingList(root, showingProviders.value ? 'data-provider-key' : 'data-group-name'),
  ],
})
const activeGroupTestKey = ref<string | null>(null)
const activeNodeTestKeys = reactive(new Set<string>())
const selectingKey = ref<string | null>(null)
const refreshing = ref(false)
const initialLoading = ref(true)
const loadError = ref(false)
const proxySettingsOpen = ref(false)

// One sheet for every node card; the card only emits the selected node name.
const nodeNameOpen = ref(false)
const nodeName = ref<string | null>(null)
const openNodeName = (name: string) => {
  nodeName.value = name
  nodeNameOpen.value = true
}

const latencyTestEnabled = computed(() => can('latencyTest'))

// Keep hidden groups in the backend data so nested selections still resolve.
const visibleGroups = computed(() =>
  manageHiddenGroup.value
    ? proxyGroupList.value
    : proxyGroupList.value.filter((name) => !isHiddenGroup(name)),
)

const groupsByType = computed(() => {
  const groups = new Map<GroupTypeFilter, string[]>()

  for (const name of visibleGroups.value) {
    const group = proxyMap.value[name]
    if (!group) continue
    const type = groupTypeFilterKey(group.type)
    const names = groups.get(type) ?? []
    names.push(name)
    groups.set(type, names)
  }

  return groups
})

const filterOptions = computed<MobileFilterOption<GroupTypeFilter>[]>(() =>
  GROUP_TYPE_FILTER_ORDER.map((value) => ({
    value,
    label: groupTypeFilterLabel(value),
    count: groupsByType.value.get(value)?.length ?? 0,
  })).filter((option) => option.count > 0),
)

// Keep the user's choice through a reload or a temporarily empty response.
const typeFilter = computed(() => {
  const selected = selectedTypes.value[activeUuid.value]
  return selected && groupsByType.value.has(selected) ? selected : filterOptions.value[0]?.value
})
const filteredGroups = computed(() => groupsByType.value.get(typeFilter.value) ?? [])

const nodeGroupMap = computed(() => {
  const result = new Map<string, Set<string>>()

  for (const groupName of visibleGroups.value) {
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

const toggleGroup = (name: string) => {
  expandedGroupName.value = expandedGroupName.value === name ? null : name
}

// A drag across a label can end with a click on the group or node button.
const guardTextSelection = (event: MouseEvent) => {
  if (disableProxiesPageTextSelect.value || !event.detail || !(event.target instanceof Node)) return
  const selection = window.getSelection()
  if (selection && !selection.isCollapsed && selection.containsNode(event.target, true)) {
    event.stopPropagation()
  }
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

watch(proxyGroupList, (groups) => {
  if (expandedGroupName.value && !groups.includes(expandedGroupName.value)) {
    expandedGroupName.value = null
  }

  if (groups.length) {
    loadError.value = false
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
  <MobileAppPage
    ref="readingPage"
    active="proxies"
    :class="disableProxiesPageTextSelect ? 'select-none' : 'zd-proxies-selectable'"
  >
    <MobileProxyProviders
      v-if="showingProviders"
      :group-count="visibleGroups.length"
      :refreshing="refreshing"
      :load-error="loadError"
      :refresh="refreshProxies"
      @click.capture="guardTextSelection"
      @settings="proxySettingsOpen = true"
      @view-node="openNodeName"
    />
    <MobileReveal
      v-else
      :index="0"
    >
      <MobilePageHeader
        title="代理"
        subtitle="切换策略节点、查看延迟"
        :icon="Globe2"
      >
        <template #title>
          <MobileProxyTabs
            :group-count="visibleGroups.length"
            compact
          />
        </template>
        <template #actions>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="zd-proxies-settings"
            :aria-label="$t('proxySettings')"
            @click="proxySettingsOpen = true"
          >
            <Settings2
              data-icon="inline-start"
              aria-hidden="true"
            />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="zd-mobile-page-refresh zd-proxies-refresh"
            :disabled="refreshing"
            :aria-label="refreshing ? '正在刷新代理' : '刷新代理'"
            @click="refreshProxies"
          >
            <RefreshCw
              data-icon="inline-start"
              :class="{ 'zd-spin': refreshing }"
            />
          </Button>
        </template>
      </MobilePageHeader>
    </MobileReveal>

    <MobileReveal
      v-if="!showingProviders"
      :index="1"
    >
      <MobileProxiesSummary
        :group-count="visibleGroups.length"
        :node-count="nodeCount"
        :tested-count="testedCount"
      />
    </MobileReveal>

    <MobileReveal
      v-if="!showingProviders"
      :index="2"
    >
      <section
        class="zd-proxies-section"
        aria-label="策略组"
      >
        <MobileFilterChips
          v-if="typeFilter"
          :model-value="typeFilter"
          :options="filterOptions"
          ariaLabel="策略组类型筛选"
          @update:model-value="selectedTypes[activeUuid] = $event"
        />

        <MobileAlert
          v-if="loadError && proxyGroupList.length"
          :icon="CircleAlert"
          destructive
        >
          刷新失败，当前显示上次同步的数据。
          <template #action>
            <Button
              type="button"
              variant="outline"
              size="sm"
              :disabled="refreshing"
              @click="refreshProxies"
            >
              重试
            </Button>
          </template>
        </MobileAlert>

        <div
          v-if="filteredGroups.length"
          class="zd-proxies-list"
          @click.capture="guardTextSelection"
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
            @view-node="openNodeName"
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
            variant="outline"
            size="sm"
            :disabled="refreshing"
            @click="refreshProxies"
          >
            重新加载
          </Button>
        </MobileEmptyState>
        <MobileEmptyState
          v-else-if="proxyGroupList.length && !visibleGroups.length"
          :icon="Globe2"
          title="所有策略组均已隐藏"
          description="开启管理模式后，可选择要重新显示的策略组。"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            @click="manageHiddenGroup = true"
          >
            {{ $t('manageHiddenGroup') }}
          </Button>
        </MobileEmptyState>
        <MobileEmptyState
          v-else
          :icon="Globe2"
          title="暂无策略组"
          description="当前后端没有返回可管理的策略组。"
        />
      </section>
    </MobileReveal>

    <MobileProxySettingsSheet v-model:open="proxySettingsOpen" />

    <MobileNodeNameSheet
      v-model:open="nodeNameOpen"
      :name="nodeName"
    />
  </MobileAppPage>
</template>

<style scoped>
.zd-proxies-selectable :deep(.zd-proxy-group-toggle),
.zd-proxies-selectable :deep(.zd-provider-toggle),
.zd-proxies-selectable :deep(.zd-proxy-node-main) {
  -webkit-user-select: text;
  user-select: text;
}

.zd-proxies-section {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}

.zd-proxies-section > .zd-mobile-chip-scroll {
  margin-top: -6px;
}

.zd-proxies-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 10px;
  align-items: start;
}
</style>
