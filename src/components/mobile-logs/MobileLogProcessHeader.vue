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
    class="zd-log-group-header"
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
      <span class="zd-log-group-count">{{ group.count }} 条</span>
      <span>{{ group.latestTime }}</span>
    </span>
  </button>
</template>

<style scoped>
.zd-log-group-header {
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

.zd-log-target-header {
  min-height: 50px;
  gap: 6px;
  padding: 7px 10px;
}

.zd-log-target-header .zd-log-process-arrow {
  width: 16px;
  height: 16px;
  color: var(--zd-text-2);
}

.zd-log-group-header[aria-expanded='true'] .zd-log-process-arrow {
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

.zd-log-target-name {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 18px;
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

.zd-log-target-header .zd-log-group-count,
.zd-log-target-header .zd-log-process-level {
  background: var(--zd-glass);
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
