<script setup lang="ts">
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { proxyGroupList, proxyMap, getLatencyByName } from '@/assembly/proxies'
import { lowLatency, mediumLatency } from '@/store/settings'
import { Layers3, Zap } from '@lucide/vue'
import { computed } from 'vue'
import { latencyTone, proxyTypeLabel } from './format'

const props = withDefaults(
  defineProps<{
    name: string
    groupName: string
    active?: boolean
    selectable?: boolean
    selecting?: boolean
    selectionBusy?: boolean
    latencyTesting?: boolean
    latencyTestAvailable?: boolean
    latencyTestBusy?: boolean
  }>(),
  {
    active: false,
    selectable: true,
    selecting: false,
    selectionBusy: false,
    latencyTesting: false,
    latencyTestAvailable: true,
    latencyTestBusy: false,
  },
)

const emit = defineEmits<{
  select: []
  test: []
}>()

const proxy = computed(() => proxyMap.value[props.name])
const isGroup = computed(() => proxyGroupList.value.includes(props.name))
const latency = computed(() => getLatencyByName(props.name, props.groupName))
const tone = computed(() => latencyTone(latency.value, lowLatency.value, mediumLatency.value))

const typeLabel = computed(() => proxyTypeLabel(proxy.value?.type))
const typeDescription = computed(() => {
  const labels = [typeLabel.value]
  if (proxy.value?.udp) labels.push(proxy.value.xudp ? 'xUDP' : 'UDP')
  if (isGroup.value) labels.push(`${proxy.value?.all?.length ?? 0} 项`)
  return labels.filter(Boolean).join(' · ')
})

const selectionDisabled = computed(
  () => !props.selectable || props.selecting || props.selectionBusy,
)
const latencyDisabled = computed(
  () => !props.latencyTestAvailable || props.latencyTesting || props.latencyTestBusy,
)

const handleSelect = () => {
  if (!props.selectable || props.selecting || props.selectionBusy || props.active) return
  emit('select')
}

const latencyLabel = computed(() => {
  if (props.latencyTesting) return '测试中'
  if (latency.value > 0) return `${latency.value} ms`
  if (!props.latencyTestAvailable) return '不可测'
  return '测速'
})
</script>

<template>
  <article
    class="zd-proxy-node"
    :class="{ 'is-current': active, 'is-disabled': !selectable }"
  >
    <button
      type="button"
      class="zd-proxy-node-main"
      :disabled="selectionDisabled"
      :aria-pressed="active"
      :aria-label="active ? `${name}，当前节点` : `切换到 ${name}`"
      @click="handleSelect"
    >
      <span class="zd-proxy-node-heading">
        <strong
          class="zd-proxy-node-name"
          :title="name"
        >
          {{ name }}
        </strong>
        <ProxyIcon
          v-if="proxy?.icon"
          class="zd-proxy-node-icon"
          :icon="proxy.icon"
          :size="20"
          :margin="0"
          fill="fill-[var(--zd-cyan)]"
          aria-hidden="true"
        />
        <Layers3
          v-else-if="isGroup"
          class="zd-proxy-node-icon"
          aria-hidden="true"
        />
        <span
          class="zd-proxy-node-meta"
          :title="typeDescription"
        >
          {{ typeDescription }}
        </span>
      </span>
      <span
        v-if="selecting"
        class="zd-proxy-node-spinner"
        aria-hidden="true"
      />
    </button>

    <button
      type="button"
      class="zd-proxy-node-latency"
      :data-tone="tone"
      :disabled="latencyDisabled"
      :aria-label="
        latencyTestAvailable
          ? `测试 ${name} 延迟，当前${latency > 0 ? `${latency} 毫秒` : '尚未测速'}`
          : `${name} 暂不支持延迟测试`
      "
      @click.stop="emit('test')"
    >
      <span
        v-if="latencyTesting"
        class="zd-proxy-node-spinner"
        aria-hidden="true"
      />
      <Zap
        v-else-if="latencyTestAvailable && latency <= 0"
        class="size-3"
        aria-hidden="true"
      />
      <span>{{ latencyLabel }}</span>
    </button>
  </article>
</template>

<style scoped>
.zd-proxy-node {
  --node-heading-height: 40px;

  position: relative;
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: stretch;
  padding-top: var(--node-heading-height);
  border: 1px solid var(--zd-border);
  border-radius: 14px;
  background: var(--zd-muted);
  transition: background 160ms ease;
}

.zd-proxy-node.is-current {
  background: var(--zd-selected);
}

.zd-proxy-node.is-disabled {
  opacity: 0.74;
}

.zd-proxy-node-main {
  position: static;
  display: flex;
  min-width: 0;
  align-items: center;
  overflow: visible;
  padding: 0 8px;
  border: 0;
  border-radius: 0 0 0 13px;
  color: inherit;
  background: transparent;
  text-align: left;
}

.zd-proxy-node-main:active:not(:disabled),
.zd-proxy-node-main:active:not(:disabled) .zd-proxy-node-heading {
  background: rgba(137, 165, 255, 0.08);
}

.zd-proxy-node-main:disabled {
  cursor: default;
}

.zd-proxy-node-main:focus-visible,
.zd-proxy-node-latency:focus-visible {
  outline: 2px solid var(--zd-cyan);
  outline-offset: -2px;
}

/* Both text rows belong to selection, above the separate latency target. */
.zd-proxy-node-heading {
  position: absolute;
  inset: 0 0 auto;
  display: grid;
  height: var(--node-heading-height);
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 1px 4px;
  padding: 3px 8px 0;
  border-radius: 13px 13px 0 0;
}

.zd-proxy-node-icon {
  width: 20px;
  height: 20px;
  overflow: hidden;
  color: var(--zd-violet);
}

.zd-proxy-node-name,
.zd-proxy-node-meta {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-node-name {
  font-size: 13px;
  line-height: 20px;
  font-weight: 620;
}

.zd-proxy-node-meta {
  grid-column: 1 / -1;
  color: var(--zd-text-2);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 500;
}

.zd-proxy-node-latency {
  display: inline-flex;
  min-width: 64px;
  min-height: 26px;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  padding: 0 6px 0 4px;
  border: 0;
  border-radius: 0 0 13px 0;
  color: var(--zd-text-2);
  background: transparent;
  font-size: 11px;
  line-height: 16px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.zd-proxy-node-latency:active:not(:disabled) {
  background: rgba(137, 165, 255, 0.12);
}

.zd-proxy-node-latency:disabled {
  cursor: default;
  opacity: 0.58;
}

.zd-proxy-node-latency[data-tone='good'] {
  color: var(--zd-success);
}

.zd-proxy-node-latency[data-tone='medium'] {
  color: var(--zd-warning);
}

.zd-proxy-node-latency[data-tone='high'] {
  color: var(--zd-danger);
}

.zd-proxy-node-spinner {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  border: 2px solid rgba(184, 197, 228, 0.24);
  border-top-color: currentColor;
  border-radius: 999px;
  animation: zd-proxy-node-spin 0.8s linear infinite;
}

@keyframes zd-proxy-node-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-proxy-node {
    transition: none;
  }

  .zd-proxy-node-spinner {
    animation-duration: 0.01ms;
  }
}
</style>
