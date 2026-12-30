<script setup lang="ts">
import { proxyGroupList, proxyProviederList } from '@/assembly/proxies'
import { useCollapseTransition } from '@/composables/use-collapse-transition'
import { isProxyGroup } from '@/helper'
import { formatProviderSubscription, groupProxiesByProviderName } from '@/helper/render-proxies'
import { chunk, partition } from 'lodash'
import { computed, ref, watchPostEffect } from 'vue'
import MobileProxyNodeBatch from './MobileProxyNodeBatch.vue'

const props = defineProps<{ nodes: string[]; currentName: string }>()
const grid = ref<HTMLElement>()
const moving = useCollapseTransition()
const batchSize = 12
const prefetchStep = 4
const providerOrder = new Intl.Collator('zh-CN', { numeric: true })
// Use only the direct selection. Never promote a subgroup's leaf or a built-in action.
const currentNode = computed(() => {
  const name = props.currentName
  return name && !isProxyGroup(name) && props.nodes.includes(name) ? name : ''
})

const sections = computed(() => {
  const providers = new Map(proxyProviederList.value.map((provider) => [provider.name, provider]))
  // Match MobileProxyNodeCard: DIRECT and REJECT are not selectable subgroups.
  const groupNames = new Set(proxyGroupList.value)
  const [subgroups, nodes] = partition(props.nodes, (name) => groupNames.has(name))
  const groups = groupProxiesByProviderName(nodes)
  groups.sort((a, b) => {
    if (!a.providerName) return 1
    if (!b.providerName) return -1
    return providerOrder.compare(a.providerName, b.providerName)
  })

  // null denotes the subgroup section; an empty name denotes unassigned nodes.
  const ordered = subgroups.length
    ? [{ providerName: null, proxies: subgroups }, ...groups]
    : groups

  // Share the first-paint budget across all sections.
  let offset = currentNode.value ? 1 : 0
  return ordered.map(({ providerName, proxies }) => {
    // Move the selected card out of its batch, but keep it in the provider counts.
    const remaining = currentNode.value
      ? proxies.filter((name) => name !== currentNode.value)
      : proxies
    const initial = offset < batchSize
    offset += remaining.length
    return {
      providerName,
      title: providerName === null ? '策略组' : providerName || '其他',
      subscription: providerName
        ? formatProviderSubscription(providers.get(providerName)?.subscriptionInfo)
        : null,
      count: proxies.length,
      batches: chunk(remaining, batchSize),
      initial,
    }
  })
})

const visibleSections = computed(() => sections.value.filter((section) => section.batches.length))

const providerSummary = computed(() => {
  const named = sections.value.filter((section) => section.providerName)
  if (!named.length) return ''
  const count = named.reduce((total, section) => total + section.count, 0)
  return `${named.length} 家 · ${count} 个节点`
})

// Each batch owns its render effect. Filling one row doesn't diff the cards already on screen.
const pending = new Map<Element, (count: number) => void>()
let observer: IntersectionObserver | undefined
const register = (el: Element, reveal: (count: number) => void) => {
  pending.set(el, reveal)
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
        if (entry.isIntersecting) pending.get(entry.target)?.(batchSize)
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
      pending.values().next().value?.(prefetchStep)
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
    root?.removeEventListener('scroll', stopPrefetch)
    stopPrefetch()
  })
})
</script>

<template>
  <div
    v-if="providerSummary"
    class="zd-proxy-provider-summary"
  >
    <strong>提供商总结</strong>
    <span>{{ providerSummary }}</span>
  </div>
  <div
    ref="grid"
    class="zd-proxy-node-list"
  >
    <div
      v-if="currentNode"
      class="zd-proxy-current-node"
    >
      <slot :node="currentNode" />
    </div>
    <section
      v-for="section in visibleSections"
      :key="section.providerName ?? 0"
      class="zd-proxy-provider-section"
      :aria-label="section.title"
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
  gap: 6px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: thin;
}

.zd-proxy-current-node {
  display: grid;
  flex: none;
  grid-auto-rows: 52px;
}

.zd-proxy-provider-section {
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

.zd-proxy-provider-summary,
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

.zd-proxy-provider-summary strong,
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
