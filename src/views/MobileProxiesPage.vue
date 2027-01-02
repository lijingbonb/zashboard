<script setup lang="ts">
import { can } from '@/assembly/backend'
import {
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
import { useMobileProxies } from '@/composables/use-mobile-proxies'
import {
  elementReadingList,
  useMobileReadingPosition,
  useMobileReadingState,
} from '@/composables/use-mobile-reading'
import { skipMobileRevealKey } from '@/composables/use-mobile-tab-navigation'
import { isHiddenGroup, isProxyGroup } from '@/helper'
import { notifyRequestError } from '@/helper/request-error'
import { manageHiddenGroup } from '@/store/settings'
import { activeUuid } from '@/store/setup'
import { CircleAlert, Globe2, RefreshCw, Settings2 } from '@lucide/vue'
import { useSessionStorage } from '@vueuse/core'
import { computed, inject, nextTick, provide, reactive, ref, useTemplateRef, watch } from 'vue'

const selectedTypes = useSessionStorage<Partial<Record<string, GroupTypeFilter>>>(
  'cache/mobile-proxy-group-types',
  {},
)
const { expandedGroup: expandedGroupName, position, view } = useMobileReadingState().proxies
const showingProviders = computed(() => view.value === 'providers')
const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
const { cancel: cancelRestore } = useMobileReadingPosition(position, {
  root: () => readingPage.value?.scroller ?? null,
  lists: (root) => [
    elementReadingList(root, showingProviders.value ? 'data-provider-key' : 'data-group-name'),
  ],
})

// Only the initial visit plays the staggered entrance. A title click slides
// the content below the header without starting another page transition.
const pageSliding = inject(skipMobileRevealKey)
const proxyTrack = useTemplateRef('proxyTrack')
const switching = ref(false)
provide(
  skipMobileRevealKey,
  computed(() => switching.value || !!pageSliding?.value),
)
watch(view, async (target) => {
  switching.value = true
  cancelRestore()
  readingPage.value?.scroller?.scrollTo(0, 0)
  // A second tap reverses the same CSS transition. Keep both panels mounted
  // until the latest transition finishes (immediately with reduced motion).
  await nextTick()
  const slide = proxyTrack.value?.getAnimations?.()[0]
  await slide?.finished.catch(() => {})
  if (view.value === target) switching.value = false
})

const proxies = useMobileProxies()
const {
  refreshProxies,
  refreshing,
  busy,
  loadError,
  proxySettingsOpen,
  selectionClass,
  guardTextSelection,
} = proxies
const activeGroupTestKey = ref<string | null>(null)
const activeNodeTestKeys = reactive(new Set<string>())
const selectingKey = ref<string | null>(null)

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

watch(filteredGroups, (groups) => {
  if (expandedGroupName.value && !groups.includes(expandedGroupName.value)) {
    expandedGroupName.value = null
  }
})
</script>

<template>
  <MobileAppPage
    ref="readingPage"
    active="proxies"
    :class="selectionClass"
  >
    <MobileReveal :index="0">
      <MobilePageHeader
        title="代理"
        :subtitle="showingProviders ? '管理订阅、查看节点' : '切换策略节点、查看延迟'"
        :icon="Globe2"
      >
        <template #title>
          <MobileProxyTabs
            v-model="view"
            :group-count="visibleGroups.length"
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
            :disabled="busy"
            :aria-label="showingProviders ? '刷新代理提供商' : '刷新代理'"
            :aria-busy="refreshing"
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

    <div
      class="zd-proxy-views"
      @click.capture="guardTextSelection"
    >
      <div
        ref="proxyTrack"
        class="zd-proxy-track"
        :class="{ 'is-providers': showingProviders }"
      >
        <MobileProxyProviders
          v-if="showingProviders || switching"
          :inert="!showingProviders"
          :proxies="proxies"
        />
        <div
          v-if="!showingProviders || switching"
          class="zd-proxy-groups"
          :inert="showingProviders"
        >
          <MobileReveal :index="1">
            <MobileProxiesSummary
              :group-count="visibleGroups.length"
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
                    :disabled="busy"
                    @click="refreshProxies"
                  >
                    重试
                  </Button>
                </template>
              </MobileAlert>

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
                />
              </div>

              <MobileEmptyState
                v-else-if="refreshing && !proxyGroupList.length"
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
                  :disabled="busy"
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
        </div>
      </div>
    </div>

    <MobileProxySettingsSheet v-model:open="proxySettingsOpen" />
  </MobileAppPage>
</template>

<style scoped>
.zd-proxy-views {
  margin-inline: calc(-1 * var(--zd-shell-inset));
  overflow-x: clip;
}

.zd-proxy-track {
  display: grid;
  grid-template-columns: 100% 100%;
  align-items: start;
  transition: transform 240ms cubic-bezier(0.25, 0.65, 0.3, 1);
}

.zd-proxy-track.is-providers {
  transform: translateX(-100%);
}

.zd-proxy-track > * {
  grid-row: 1;
  padding-inline: var(--zd-shell-inset);
}

.zd-providers {
  grid-column: 2;
}

.zd-proxy-groups {
  display: grid;
  min-width: 0;
  grid-column: 1;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

@media (prefers-reduced-motion: reduce) {
  .zd-proxy-track {
    transition: none;
  }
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
