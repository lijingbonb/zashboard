<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'

const props = defineProps<{
  nodes: string[]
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
const pendingRows = computed(() => Math.ceil((props.nodes.length - visible.value.length) / 2))
const placeholderRows = computed(() =>
  mounted.value ? pendingRows.value : Math.ceil(props.nodes.length / 2),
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: 52px;
  gap: inherit;
}

.zd-proxy-node-placeholder {
  grid-column: span 2;
}
</style>
