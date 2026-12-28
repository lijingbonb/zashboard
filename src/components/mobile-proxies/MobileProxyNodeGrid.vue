<script setup lang="ts">
import { useCollapseTransition } from '@/composables/use-collapse-transition'
import { computed, ref, watchPostEffect } from 'vue'
import MobileProxyNodeBatch from './MobileProxyNodeBatch.vue'

const props = defineProps<{ nodes: string[] }>()
const grid = ref<HTMLElement>()
const moving = useCollapseTransition()
const batchSize = 12
const prefetchStep = 4
const batches = computed(() => {
  const batches: string[][] = []
  for (let i = 0; i < props.nodes.length; i += batchSize) {
    batches.push(props.nodes.slice(i, i + batchSize))
  }
  return batches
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
    ref="grid"
    class="zd-proxy-node-list"
  >
    <MobileProxyNodeBatch
      v-for="(batch, index) in batches"
      :key="index"
      v-slot="{ node }"
      :initial="index === 0"
      :nodes="batch"
      :register="register"
    >
      <slot :node="node" />
    </MobileProxyNodeBatch>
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

@media (max-height: 520px) {
  .zd-proxy-node-list {
    flex: none;
    overflow: visible;
  }
}
</style>
