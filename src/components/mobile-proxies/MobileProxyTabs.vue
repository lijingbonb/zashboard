<script setup lang="ts">
import { proxyProviederList } from '@/assembly/proxies'
import { useMobileReadingState } from '@/composables/use-mobile-reading'
import { computed } from 'vue'

const props = defineProps<{ groupCount: number; compact?: boolean }>()
const { view } = useMobileReadingState().proxies
const tabs = computed(
  () =>
    [
      { key: 'groups', label: '代理', count: props.groupCount },
      { key: 'providers', label: '代理提供商', count: proxyProviederList.value.length },
    ] as const,
)
</script>

<template>
  <span
    class="zd-proxy-tabs"
    :class="{ 'is-compact': compact }"
    role="group"
    aria-label="代理视图"
  >
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      :data-view="tab.key"
      :aria-pressed="view === tab.key"
      @click="view = tab.key"
    >
      {{ tab.label }}
      <small class="zd-mobile-numeric">{{ tab.count }}</small>
    </button>
  </span>
</template>

<style scoped>
.zd-proxy-tabs {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
  font-size: 14px;
  line-height: 20px;
  letter-spacing: normal;
  white-space: nowrap;
}

.zd-proxy-tabs button {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
  gap: 5px;
  padding-inline: 9px;
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  font-weight: 500;
}

.zd-proxy-tabs small {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.82;
}

.zd-proxy-tabs [aria-pressed='true'] {
  background: var(--zd-primary);
  color: var(--zd-on-primary);
}

/* The existing group header has one 26px line between its captions. */
.zd-proxy-tabs.is-compact {
  display: flex;
  width: fit-content;
  padding: 1px;
  font-size: clamp(12px, 3.6vw, 14px);
}

.is-compact button {
  min-height: 24px;
  gap: 3px;
  padding-inline: clamp(2px, 5vw - 14px, 8px);
}
</style>
