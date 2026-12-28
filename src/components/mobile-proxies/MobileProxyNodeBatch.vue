<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'

const props = defineProps<{
  nodes: string[]
  initial: boolean
  register: (el: Element, reveal: (count: number) => void) => () => void
}>()

const limit = ref(props.initial ? Infinity : 0)
const visible = computed(() => props.nodes.slice(0, limit.value))
const pendingRows = computed(() => Math.ceil((props.nodes.length - visible.value.length) / 2))
const placeholder = ref<HTMLElement>()

watchPostEffect((onCleanup) => {
  if (placeholder.value) {
    onCleanup(props.register(placeholder.value, (count) => (limit.value += count)))
  }
})
</script>

<template>
  <div class="zd-proxy-node-batch">
    <slot
      v-for="node in visible"
      :key="node"
      :node="node"
    />
    <div
      v-if="pendingRows"
      ref="placeholder"
      aria-hidden="true"
      class="zd-proxy-node-placeholder"
      :style="{ gridRow: `span ${pendingRows}` }"
    />
  </div>
</template>

<style scoped>
/* Keep new cards from invalidating grid placement for all preceding batches. */
.zd-proxy-node-batch {
  display: grid;
  flex: none;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: 68px;
  gap: inherit;
}

.zd-proxy-node-placeholder {
  grid-column: span 2;
}
</style>
