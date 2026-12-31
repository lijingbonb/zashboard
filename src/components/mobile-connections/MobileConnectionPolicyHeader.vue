<script setup lang="ts">
import MobileBadge from '@/components/mobile-app/MobileBadge.vue'
import { ChevronRight } from '@lucide/vue'
import dayjs from 'dayjs'
import type { ConnectionPolicyGroup } from './policies'

defineProps<{
  group: ConnectionPolicyGroup
  expanded: boolean
}>()

defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    class="zd-mobile-card zd-connection-policy-header"
    :aria-expanded="expanded"
    @click="$emit('toggle')"
  >
    <ChevronRight
      class="zd-policy-arrow"
      aria-hidden="true"
    />
    <span
      class="zd-policy-name"
      :title="group.name"
    >
      {{ group.name }}
    </span>
    <span class="zd-policy-stats zd-mobile-numeric">
      <MobileBadge variant="secondary">
        <template v-if="group.connections.length < group.count">
          {{ group.connections.length }} /
        </template>
        {{ group.count }} 条
      </MobileBadge>
      <span>
        <span class="sr-only">最新连接开始时间</span>
        {{ group.latestStart === null ? '—' : dayjs(group.latestStart).format('HH:mm:ss') }}
      </span>
    </span>
  </button>
</template>

<style scoped>
.zd-connection-policy-header {
  display: flex;
  width: 100%;
  min-height: 58px;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  color: var(--zd-text-2);
  text-align: left;
}

.zd-policy-arrow {
  width: var(--zd-control-icon);
  height: var(--zd-control-icon);
  flex: none;
}

.zd-connection-policy-header[aria-expanded='true'] .zd-policy-arrow {
  transform: rotate(90deg);
}

.zd-policy-name {
  min-width: 0;
  flex: 1;
  color: var(--zd-text);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.zd-policy-stats {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
}
</style>
