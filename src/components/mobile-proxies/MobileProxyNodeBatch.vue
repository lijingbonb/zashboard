<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'

const props = defineProps<{
  nodes: string[]
  columns: number
  initial: boolean
  register: (
    el: Element,
    reveal: (count: number) => void,
    unload: () => void,
    prefetch: (count: number) => boolean,
  ) => () => void
}>()

const limit = ref(props.initial ? Infinity : 0)
const mounted = ref(props.initial)
const visible = computed(() => (mounted.value ? props.nodes.slice(0, limit.value) : []))
const placeholderRows = computed(
  () =>
    Math.ceil(props.nodes.length / props.columns) - Math.ceil(visible.value.length / props.columns),
)
const batch = ref<HTMLElement>()
const reveal = (count: number) => {
  mounted.value = true
  limit.value += count
}
const prefetch = (count: number) => {
  if (limit.value >= props.nodes.length) return false
  reveal(count)
  return true
}

watchPostEffect((onCleanup) => {
  if (batch.value) {
    onCleanup(
      props.register(
        batch.value,
        (count) => {
          mounted.value = true
          limit.value += count
        },
        () => {
          mounted.value = false
        },
        prefetch,
      ),
    )
  }
})
</script>

<template>
  <div
    ref="batch"
    class="zd-proxy-node-batch"
    :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
  >
    <slot
      v-for="node in visible"
      :key="node"
      :node="node"
    />
    <div
      v-if="placeholderRows"
      aria-hidden="true"
      class="zd-proxy-node-placeholder"
      :style="{ gridRow: `span ${placeholderRows}` }"
    />
  </div>
</template>

<style scoped>
/* Keep new cards from invalidating grid placement for all preceding batches. */
.zd-proxy-node-batch {
  display: grid;
  flex: none;
  grid-auto-rows: 52px;
  gap: inherit;
}

.zd-proxy-node-placeholder {
  grid-column: 1 / -1;
}
</style>
