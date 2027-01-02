<script setup lang="ts">
import { proxyGroupList, proxyProviederList } from '@/assembly/proxies'
import { useCollapseTransition } from '@/composables/use-collapse-transition'
import { isProxyGroup } from '@/helper'
import { formatProviderSubscription, groupProxiesByProviderName } from '@/helper/render-proxies'
import { groupProxiesByProvider, minProxyCardWidth } from '@/store/settings'
import { useResizeObserver } from '@vueuse/core'
import { chunk, partition } from 'lodash'
import { computed, onBeforeUnmount, onMounted, ref, watchPostEffect } from 'vue'
import MobileProxyNodeBatch from './MobileProxyNodeBatch.vue'

const props = defineProps<{ nodes: string[]; currentName?: string; singleProvider?: boolean }>()
const grouped = computed(() => !props.singleProvider && groupProxiesByProvider.value)
const grid = ref<HTMLElement>()
const width = ref(0)
onMounted(() => {
  width.value = grid.value?.clientWidth ?? 0
})
// Changing the column count can resize this same list vertically. Apply width
// changes outside the observer callback so the browser can finish that layout.
let resizeFrame = 0
useResizeObserver(grid, ([entry]) => {
  const nextWidth = entry.contentRect.width
  cancelAnimationFrame(resizeFrame)
  if (nextWidth !== width.value) {
    resizeFrame = requestAnimationFrame(() => {
      width.value = nextWidth
    })
  }
})
onBeforeUnmount(() => cancelAnimationFrame(resizeFrame))

const gap = 6
const columns = computed(() => {
  if (!width.value) return 2
  // Leave room for the latency and full-name buttons even for very small inputs.
  const minWidth = Math.max(80, minProxyCardWidth.value)
  return Math.max(1, Math.floor((width.value + gap) / (minWidth + gap)))
})
const moving = useCollapseTransition()
const batchSize = 12
const prefetchStep = 4
const providerOrder = new Intl.Collator('zh-CN', { numeric: true })

const orderedSections = computed(() => {
  if (!grouped.value) return [{ providerName: '', proxies: props.nodes }]

  // Match MobileProxyNodeCard: DIRECT and REJECT are not selectable subgroups.
  const groupNames = new Set(proxyGroupList.value)
  const [subgroups, nodes] = partition(props.nodes, (name) => groupNames.has(name))
  const groups = groupProxiesByProviderName(nodes)
  groups.sort((a, b) => {
    if (!a.providerName) return 1
    if (!b.providerName) return -1
    return providerOrder.compare(a.providerName, b.providerName)
  })

  // Promote only the directly selected node within its own section before batching.
  const current = props.currentName
  if (current && !isProxyGroup(current)) {
    const group = groups.find(({ proxies }) => proxies.includes(current))
    if (group) {
      group.proxies = [current, ...group.proxies.filter((name) => name !== current)]
    }
  }

  // null denotes the subgroup section; an empty name denotes unassigned nodes.
  return subgroups.length ? [{ providerName: null, proxies: subgroups }, ...groups] : groups
})

const sections = computed(() => {
  const providers = new Map(proxyProviederList.value.map((provider) => [provider.name, provider]))

  // Share the first-paint budget across all sections.
  let offset = 0
  return orderedSections.value.map(({ providerName, proxies }) => {
    const initial = offset < batchSize
    offset += proxies.length
    return {
      providerName,
      title: providerName === null ? '策略组' : providerName || '其他',
      subscription: providerName
        ? formatProviderSubscription(providers.get(providerName)?.subscriptionInfo)
        : null,
      count: proxies.length,
      batches: chunk(proxies, batchSize),
      initial,
    }
  })
})

// Each batch owns its render effect. Filling one row doesn't diff the cards already on screen.
const pending = new Map<
  Element,
  {
    nearby: boolean
    reveal: (count: number) => void
    unload: () => void
    prefetch: (count: number) => boolean
  }
>()
let observer: IntersectionObserver | undefined
const register = (
  el: Element,
  reveal: (count: number) => void,
  unload: () => void,
  prefetch: (count: number) => boolean,
) => {
  pending.set(el, { nearby: false, reveal, unload, prefetch })
  observer?.observe(el)
  return () => {
    observer?.unobserve(el)
    pending.delete(el)
  }
}

watchPostEffect((onCleanup) => {
  const list = grid.value
  if (!list || moving?.value) return
  // The group body takes over scrolling in short viewports.
  const root = getComputedStyle(list).overflowY === 'auto' ? list : list.parentElement
  observer = new IntersectionObserver(
    (entries, source) => {
      if (source !== observer) return
      for (const entry of entries) {
        const batch = pending.get(entry.target)
        if (!batch) continue
        batch.nearby = entry.isIntersecting
        if (entry.isIntersecting) {
          batch.reveal(batchSize)
        } else {
          batch.unload()
        }
      }
    },
    { root, rootMargin: '400px 0px' },
  )
  for (const el of pending.keys()) observer.observe(el)

  // Warm a few batches while idle. Once the user starts scrolling, only mount
  // nearby batches, even if the group has hundreds of nodes left.
  let remaining = batchSize * 5
  let frame = 0
  let idle = 0
  const prefetch = () => {
    if (!pending.size || !remaining || !window.requestIdleCallback) return
    idle = requestIdleCallback((deadline) => {
      if (deadline.timeRemaining() < 4) return
      const batch = [...pending.values()].find(
        (batch) => batch.nearby && batch.prefetch(prefetchStep),
      )
      if (!batch) return
      remaining -= prefetchStep
      frame = requestAnimationFrame(prefetch)
    })
  }
  const stopPrefetch = () => {
    cancelAnimationFrame(frame)
    if (idle) cancelIdleCallback(idle)
  }
  root?.addEventListener('scroll', stopPrefetch, { once: true, passive: true })
  frame = requestAnimationFrame(prefetch)
  onCleanup(() => {
    observer?.disconnect()
    observer = undefined
    for (const batch of pending.values()) batch.nearby = false
    root?.removeEventListener('scroll', stopPrefetch)
    stopPrefetch()
  })
})
</script>

<template>
  <div
    ref="grid"
    class="zd-proxy-node-list"
    :style="{ gap: `${gap}px` }"
  >
    <section
      v-for="section in sections"
      :key="section.providerName ?? 0"
      class="zd-proxy-node-section"
      :class="{ 'zd-proxy-provider-section': grouped }"
      :aria-label="grouped ? section.title : '节点'"
    >
      <header v-if="section.providerName !== '' || sections.length > 1">
        <div class="zd-proxy-provider-heading">
          <strong>{{ section.title }}</strong>
          <span>{{ section.count }} {{ section.providerName ? '个节点' : '项' }}</span>
        </div>
        <div
          v-if="section.subscription"
          class="zd-proxy-provider-usage"
        >
          <span>{{ section.subscription.usageStr }}</span>
          <span>
            {{
              section.subscription.expireDate ? `${section.subscription.expireDate} 到期` : '不限期'
            }}
          </span>
        </div>
      </header>
      <MobileProxyNodeBatch
        v-for="(batch, index) in section.batches"
        :key="index"
        v-slot="{ node }"
        :initial="section.initial && index === 0"
        :nodes="batch"
        :columns="columns"
        :register="register"
      >
        <slot :node="node" />
      </MobileProxyNodeBatch>
    </section>
  </div>
</template>

<style scoped>
.zd-proxy-node-list {
  display: flex;
  min-height: 0;
  flex-direction: column;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: thin;
}

.zd-proxy-node-section {
  display: flex;
  min-width: 0;
  flex: none;
  flex-direction: column;
  gap: inherit;
}

.zd-proxy-provider-section + .zd-proxy-provider-section {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--zd-divider);
}

.zd-proxy-provider-heading,
.zd-proxy-provider-usage {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 2px 6px;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
}

.zd-proxy-provider-heading strong {
  color: var(--zd-text);
  font-size: 12px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.zd-proxy-provider-heading span {
  flex: none;
  color: var(--zd-cyan);
}

.zd-proxy-provider-usage {
  flex-wrap: wrap;
  font-size: 10px;
  line-height: 15px;
}

@media (max-height: 520px) {
  .zd-proxy-node-list {
    flex: none;
    overflow: visible;
  }
}
</style>
