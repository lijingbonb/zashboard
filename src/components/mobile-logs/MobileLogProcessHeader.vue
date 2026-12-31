<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import type { LogGroup } from './logs'

defineProps<{
  group: LogGroup
  expanded: boolean
}>()

defineEmits<{
  toggle: [group: LogGroup]
}>()
</script>

<template>
  <button
    type="button"
    class="zd-mobile-card zd-log-group-header"
    :class="group.kind === 'process' ? 'zd-log-process-header' : 'zd-log-target-header'"
    :aria-expanded="expanded"
    @click="$emit('toggle', group)"
  >
    <ChevronRight
      class="zd-log-process-arrow"
      aria-hidden="true"
    />
    <span class="zd-log-group-details">
      <span
        :class="group.kind === 'process' ? 'zd-log-process-name' : 'zd-log-target-name'"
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
      <span>{{ group.count }} 条</span>
      <span>{{ group.latestTime }}</span>
    </span>
  </button>
</template>

<style scoped>
.zd-log-group-header {
  display: flex;
  width: 100%;
  min-height: 57px;
  align-items: center;
  gap: 6px;
  padding: 7px 10px 8px;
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

.zd-log-target-header {
  min-height: 46px;
  padding-block: 5px;
  font-size: 10.5px;
  line-height: 14px;
}

.zd-log-target-header .zd-log-process-arrow {
  width: 14px;
  height: 14px;
}

.zd-log-group-header[aria-expanded='true'] .zd-log-process-arrow {
  transform: rotate(90deg);
}

.zd-log-group-details {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  color: var(--zd-text);
  font-size: 13.5px;
  text-align: left;
}

.zd-log-process-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.zd-log-target-name {
  font-size: 12px;
  white-space: normal;
  overflow-wrap: anywhere;
}

.zd-log-group-stats {
  display: flex;
  flex-direction: column;
  text-align: right;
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
}

.zd-log-process-level.is-error {
  color: var(--zd-danger);
}
</style>
