<script setup lang="ts" generic="T">
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/vue-virtual'
import { useResizeObserver } from '@vueuse/core'
import { computed, onMounted, ref, watch, type ObjectDirective } from 'vue'

const props = withDefaults(
  defineProps<{
    items: T[]
    itemKey: (item: T) => string | number
    estimateSize: number
    gap?: number
    scrollElement?: HTMLElement | null
    keepPosition?: boolean
    recycle?: boolean
  }>(),
  { gap: 0 },
)

const root = ref<HTMLElement>()
const page = computed(() =>
  props.scrollElement === undefined
    ? root.value?.closest<HTMLElement>('.zd-dashboard-scroll')
    : null,
)
const scrollMargin = ref(0)

// Page lists start below the controls. Use layout offsets so the reveal animation
// doesn't enter the measurements. Nested lists start at their own scroll origin.
const syncMargin = () => {
  let offset = 0
  if (page.value) {
    let el: HTMLElement | null | undefined = root.value
    while (el && el !== page.value) {
      offset += el.offsetTop
      el = el.offsetParent as HTMLElement | null
    }
  }
  scrollMargin.value = offset
}
onMounted(syncMargin)
// Observe controls, not the list itself: measuring rows changes its height.
useResizeObserver(() => {
  const stack = page.value?.querySelector<HTMLElement>('.zd-dashboard-stack')
  if (!stack) return []
  const controls: HTMLElement[] = []
  for (const child of stack.children) {
    if (child.contains(root.value ?? null)) break
    if (child instanceof HTMLElement) controls.push(child)
  }
  return controls
}, syncMargin)

// A partial row entering/leaving the viewport makes the range alternate by
// one. Keep that extra row for reuse instead of unmounting and recreating it.
let pooledIndexes: number[] = []
const pooledRange = (range: Range) => {
  const indexes = defaultRangeExtractor(range)
  const next = indexes[indexes.length - 1] + 1
  if (indexes.length < pooledIndexes.length && next < range.count) indexes.push(next)
  if (indexes[0] !== pooledIndexes[0] || indexes.length !== pooledIndexes.length) {
    pooledIndexes = indexes
  }
  return pooledIndexes
}

const virtualizer = useVirtualizer<HTMLElement, HTMLElement, string | number>(
  computed(() => {
    // Capture the current batch: the previous keys identify the reader's row
    // even when a full log buffer prepends and trims the same number of rows.
    const { items, itemKey, estimateSize } = props
    return {
      count: items.length,
      getScrollElement: () => props.scrollElement ?? page.value ?? null,
      getItemKey: (index: number) => itemKey(items[index]),
      estimateSize: () => estimateSize,
      scrollMargin: scrollMargin.value,
      gap: props.gap,
      overscan: 4,
      rangeExtractor: props.recycle ? pooledRange : defaultRangeExtractor,
      useAnimationFrameWithResizeObserver: true,
      anchorTo: props.keepPosition ? ('end' as const) : ('start' as const),
    }
  }),
)
const rows = computed(() => virtualizer.value.getVirtualItems())
const totalSize = computed(() => virtualizer.value.getTotalSize())

// Positions are relative to the scroller, including the controls above a page list.
defineExpose({
  getVirtualRows: () => rows.value,
  getItemStart: (index: number) => virtualizer.value.measurementsCache[index]?.start,
  getItemStartByKey: (key: string | number) => {
    const index = props.items.findIndex((item) => props.itemKey(item) === key)
    return index < 0 ? undefined : virtualizer.value.measurementsCache[index]?.start
  },
})

// For stateless cards, reuse the DOM leaving one edge at the other edge.
// Keep visible IDs in their slots. Retire focused rows rather than letting
// a keyboard action (e.g. disconnect) follow the slot to a different item.
type Slots = { items: T[]; keys: Map<string | number, number> }
// The instance owns this map for its lifetime. Depending on the virtualizer
// ref here would invalidate the slots even when pooledRange stayed the same.
const { elementsCache } = virtualizer.value
let nextSlot = 0
const slots = computed<Slots | undefined>((previous) => {
  if (!props.recycle) return
  const keys = new Map<string | number, number>()
  const spare = new Map(previous?.keys)
  for (const { key } of rows.value) {
    const slot = spare.get(key)
    if (slot === undefined) continue
    keys.set(key, slot)
    spare.delete(key)
  }
  const available: number[] = []
  if (previous?.items === props.items) {
    for (const [key, slot] of spare) {
      if (!elementsCache.get(key)?.contains(document.activeElement)) available.push(slot)
    }
  }
  for (const { key } of rows.value) {
    if (!keys.has(key)) keys.set(key, available.pop() ?? nextSlot++)
  }
  return { items: props.items, keys }
})

// Log and connection keys rotate indefinitely, even with a bounded history.
watch(
  () => props.items,
  (items) => {
    const sizes = virtualizer.value.itemSizeCache
    if (sizes.size <= Math.max(200, items.length * 2)) return
    const currentKeys = new Set(items.map(props.itemKey))
    for (const key of sizes.keys()) {
      if (!currentKeys.has(key)) sizes.delete(key)
    }
  },
)

// Register once per item. ResizeObserver handles subsequent changes in size.
const vMeasure: ObjectDirective<HTMLElement, string | number> = {
  mounted: (el) => virtualizer.value.measureElement(el),
  updated: (el, { value, oldValue }) => {
    if (value !== oldValue) virtualizer.value.measureElement(el)
  },
  unmounted: () => virtualizer.value.measureElement(null),
}
</script>

<template>
  <div
    ref="root"
    class="zd-virtual-list"
    :style="{ height: `${totalSize}px` }"
  >
    <div
      v-for="row in rows"
      :key="slots?.keys.get(row.key) ?? row.key"
      v-measure="row.key"
      class="zd-virtual-row"
      :data-index="row.index"
      :style="{ top: `${row.start - scrollMargin}px` }"
    >
      <slot :item="items[row.index]" />
    </div>
  </div>
</template>

<style scoped>
.zd-virtual-list {
  position: relative;
  flex: none;
  min-width: 0;
  overflow-anchor: none;
}

.zd-virtual-row {
  position: absolute;
  inset-inline: 0;
  contain: layout style;
}
</style>
