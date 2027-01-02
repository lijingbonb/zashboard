<script setup lang="ts">
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { proxyGroupList, proxyMap, getLatencyByName } from '@/assembly/proxies'
import { lowLatency, mediumLatency } from '@/store/settings'
import type { Proxy } from '@/types'
import { Eye, Layers3, Zap } from '@lucide/vue'
import { computed } from 'vue'
import { latencyTone, proxyTypeLabel } from './format'

const props = withDefaults(
  defineProps<{
    name: string
    groupName?: string
    providerNode?: Proxy
    providerLatency?: number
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
  viewName: []
}>()

const proxy = computed(() => props.providerNode ?? proxyMap.value[props.name])
const viewOnly = computed(() => !props.groupName)
const isGroup = computed(() => !viewOnly.value && proxyGroupList.value.includes(props.name))
const latency = computed(
  () => props.providerLatency ?? getLatencyByName(props.name, props.groupName),
)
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
  if (viewOnly.value) return emit('viewName')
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
    :class="{
      'is-current': active,
      'is-disabled': !selectable,
      'has-type-icon': Boolean(proxy?.icon) || isGroup,
    }"
  >
    <button
      type="button"
      class="zd-proxy-node-main"
      :disabled="selectionDisabled"
      :aria-pressed="viewOnly ? undefined : active"
      :aria-label="viewOnly ? `查看节点 ${name}` : active ? `${name}，当前节点` : `切换到 ${name}`"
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
      </span>
      <span
        class="zd-proxy-node-meta"
        :title="typeDescription"
      >
        {{ typeDescription }}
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
      :aria-busy="latencyTesting"
      :title="latencyTestAvailable ? `测试 ${name} 延迟` : undefined"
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
        v-else-if="latencyTestAvailable"
        class="size-3 shrink-0"
        aria-hidden="true"
      />
      <span>{{ latencyLabel }}</span>
    </button>

    <button
      type="button"
      class="zd-proxy-node-name-view"
      :aria-label="`查看完整节点名称 ${name}`"
      title="完整名称"
      @click.stop="emit('viewName')"
    >
      <Eye
        class="size-3.5"
        aria-hidden="true"
      />
    </button>
  </article>
</template>

<style scoped>
.zd-proxy-node {
  --node-heading-height: 24px;

  position: relative;
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: stretch;
  padding-top: var(--node-heading-height);
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-radius);
  background: var(--zd-glass);
  box-shadow: var(--zd-shadow-sm);
  transition: background 160ms ease;
}

.zd-proxy-node.is-current {
  border-color: var(--zd-selected-border);
  background: var(--zd-selected);
}

.zd-proxy-node.is-disabled:not(.is-current) .zd-proxy-node-main {
  opacity: 0.74;
}

.zd-proxy-node-main {
  position: static;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  overflow: visible;
  padding: 0 0 0 8px;
  border: 0;
  border-radius: 0 0 0 var(--zinc-control);
  color: inherit;
  background: transparent;
  text-align: left;
}

.zd-proxy-node-main:active:not(:disabled),
.zd-proxy-node-main:active:not(:disabled) .zd-proxy-node-heading {
  background: var(--zd-border);
}

.zd-proxy-node-main:disabled {
  cursor: default;
}

.zd-proxy-node-main:focus-visible,
.zd-proxy-node-latency:focus-visible {
  outline: 2px solid var(--zd-cyan);
  outline-offset: -2px;
}

/* The name spans both columns; only the lower right button tests latency. */
.zd-proxy-node-heading {
  position: absolute;
  inset: 0 0 auto;
  display: grid;
  height: var(--node-heading-height);
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px;
  padding: 4px 8px 0;
  border-radius: var(--zinc-control) var(--zinc-control) 0 0;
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
  /* Reserve room for the independent full-name viewer button. */
  margin-inline-end: 22px;
  font-size: 13px;
  line-height: 20px;
  font-weight: 620;
}

/* Absolute so the extra control never adds a grid row or changes card size. */
.zd-proxy-node-name-view {
  position: absolute;
  top: 2px;
  inset-inline-end: 4px;
  z-index: 2;
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: var(--zd-text-3);
  background: transparent;
}

/* Cards with a trailing type icon keep a 2–4px gap before that icon. */
.zd-proxy-node.has-type-icon .zd-proxy-node-name-view {
  inset-inline-end: 31px;
}

.zd-proxy-node-name-view::after {
  position: absolute;
  inset: -4px -2px;
  content: '';
}

.zd-proxy-node-name-view:active {
  color: var(--zd-text);
  background: var(--zd-border);
}

.zd-proxy-node-name-view:focus-visible {
  outline: 2px solid var(--zd-cyan);
  outline-offset: 1px;
}

.zd-proxy-node-meta {
  color: var(--zd-text-2);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 500;
}

.zd-proxy-node-latency {
  display: inline-flex;
  min-width: 54px;
  min-height: 26px;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0 3px;
  border: solid transparent;
  border-width: 2px 4px 3px 0;
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  background: var(--zd-muted) padding-box;
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.zd-proxy-node-latency:active:not(:disabled) {
  background-color: color-mix(in srgb, currentColor 20%, var(--zd-solid));
}

.zd-proxy-node-latency:disabled:not([aria-busy='true']) {
  cursor: default;
  opacity: 0.58;
}

.zd-proxy-node-latency[data-tone='none']:not(:disabled) {
  color: var(--zd-cyan);
}

.zd-proxy-node-latency[data-tone='good'] {
  color: var(--zd-success);
}

.zd-proxy-node-latency[data-tone='good'] > span:only-of-type {
  color: var(--zd-proxy-latency-good);
}

.zd-proxy-node-latency[data-tone='medium'] {
  color: var(--zd-warning);
}

.zd-proxy-node-latency[data-tone='high'] {
  color: var(--zd-text);
  background-color: var(--zd-border);
}

.zd-proxy-node-latency[data-tone='high'] > span:only-of-type {
  color: var(--zd-proxy-latency-high);
}

.zd-proxy-node-spinner {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  border: 2px solid var(--zd-border);
  border-top-color: currentColor;
  border-radius: 999px;
  animation: zd-proxy-node-spin 0.8s linear infinite;
}

@keyframes zd-proxy-node-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 340px) {
  .zd-proxy-node-latency {
    gap: 1px;
    padding-inline: 2px;
    font-size: 10px;
  }

  .zd-proxy-node-latency svg {
    width: 10px;
    height: 10px;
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
