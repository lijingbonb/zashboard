<script setup lang="ts">
import { proxyProviederList } from '@/assembly/proxies'
import { computed } from 'vue'

const props = defineProps<{ groupCount: number }>()
const view = defineModel<'groups' | 'providers'>({ required: true })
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
  display: flex;
  width: fit-content;
  max-width: 100%;
  padding: 2px;
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
  font-size: clamp(12px, 3.6vw, 14px);
  line-height: 20px;
  letter-spacing: normal;
}

.zd-proxy-tabs button {
  display: flex;
  min-width: min-content;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding-inline: clamp(3px, 6vw - 16px, 9px);
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  font-weight: 500;
}

.zd-proxy-tabs small {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.85;
}

.zd-proxy-tabs [aria-pressed='true'] {
  background: var(--zd-primary);
  color: var(--zd-on-primary);
}

.zd-proxy-tabs button:focus-visible {
  outline-offset: -2px;
}
</style>
