<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import type { LogProcessGroup } from './logs'

defineProps<{
  group: LogProcessGroup
  expanded: boolean
}>()

defineEmits<{
  toggle: [group: LogProcessGroup]
}>()
</script>

<template>
  <button
    type="button"
    class="zd-log-process-header"
    :aria-expanded="expanded"
    @click="$emit('toggle', group)"
  >
    <ChevronRight
      class="zd-log-process-arrow"
      aria-hidden="true"
    />
    <span class="zd-log-group-details">
      <span
        class="zd-log-process-name"
        :title="group.name"
      >
        {{ group.name }}
      </span>
      <span
        v-if="group.warningCount || group.errorCount"
        class="zd-log-group-levels zd-mobile-numeric"
      >
        <span
          v-if="group.warningCount"
          class="zd-log-process-level"
        >
          WARN {{ group.warningCount }}
        </span>
        <span
          v-if="group.errorCount"
          class="zd-log-process-level is-error"
        >
          ERROR {{ group.errorCount }}
        </span>
      </span>
    </span>
    <span class="zd-log-group-stats zd-mobile-numeric">
      <span class="zd-log-group-count">{{ group.logs.length }} 条</span>
      <span>{{ group.logs[0].time }}</span>
    </span>
  </button>
</template>

<style scoped>
.zd-log-process-header {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 58px;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 0;
  border-radius: inherit;
  color: var(--zd-text-2);
  background: transparent;
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 500;
  white-space: nowrap;
}

.zd-log-process-arrow {
  width: 18px;
  height: 18px;
  flex: none;
  color: var(--zd-text);
}

.zd-log-process-header[aria-expanded='true'] .zd-log-process-arrow {
  transform: rotate(90deg);
}

.zd-log-group-details {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  color: var(--zd-text);
  font-size: 15px;
  font-weight: 700;
  line-height: 20px;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}

.zd-log-group-stats {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.zd-log-group-count {
  padding: 1px 8px;
  border-radius: 999px;
  color: var(--zd-text);
  background: var(--zd-muted);
  font-weight: 650;
}

.zd-log-group-levels {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.zd-log-process-level {
  padding: 1px 4px;
  border-radius: 4px;
  color: var(--zd-text);
  background: var(--zd-muted);
  font-size: 10px;
  line-height: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.zd-log-process-level.is-error {
  color: var(--zd-danger);
}
</style>
