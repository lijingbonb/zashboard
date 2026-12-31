<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import type { LogProcessGroup } from './logs'

defineProps<{
  group: LogProcessGroup
  expanded: boolean
}>()

defineEmits<{
  toggle: [name: string]
}>()
</script>

<template>
  <button
    type="button"
    class="zd-mobile-card zd-log-process-header"
    :aria-expanded="expanded"
    @click="$emit('toggle', group.name)"
  >
    <ChevronRight
      class="zd-log-process-arrow"
      aria-hidden="true"
    />
    <span
      class="zd-log-process-name"
      :title="group.name || '系统 / 其他'"
    >
      {{ group.name || '系统 / 其他' }}
    </span>
    <span class="zd-mobile-numeric">{{ group.logs.length }} 条</span>
    <span
      v-if="group.hasWarning"
      class="zd-log-process-level"
    >
      WARN
    </span>
    <span
      v-if="group.hasError"
      class="zd-log-process-level is-error"
    >
      ERROR
    </span>
    <span class="zd-mobile-numeric">{{ group.logs[0].time }}</span>
  </button>
</template>

<style scoped>
.zd-log-process-header {
  display: flex;
  width: 100%;
  min-height: 44px;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  color: var(--zd-text-2);
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 600;
  white-space: nowrap;
}

.zd-log-process-arrow {
  width: 16px;
  height: 16px;
  flex: none;
}

.zd-log-process-header[aria-expanded='true'] .zd-log-process-arrow {
  transform: rotate(90deg);
}

.zd-log-process-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--zd-text);
  font-size: 13.5px;
  text-align: left;
  text-overflow: ellipsis;
}

.zd-log-process-level {
  padding: 1px 4px;
  border-radius: 4px;
  color: var(--zd-text);
  background: var(--zd-muted);
  font-size: 10px;
  font-weight: 700;
}

.zd-log-process-level.is-error {
  color: var(--zd-danger);
}
</style>
