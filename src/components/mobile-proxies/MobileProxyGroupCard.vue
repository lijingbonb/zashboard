<script setup lang="ts">
import {
  getLatencyByName,
  getNowProxyNodeName,
  getProxyGroupChains,
  isLatencyTestable,
  proxyMap,
} from '@/assembly/proxies'
import PanelReveal from '@/components/common/PanelReveal.vue'
import { compactBytes } from '@/components/mobile-dashboard/format'
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { Button } from '@/components/ui/button'
import { useRenderProxyList } from '@/composables/use-render-proxy-list'
import { getDownloadSpeedByProxyGroup } from '@/helper/proxy-group-traffic'
import { lowLatency, mediumLatency } from '@/store/settings'
import { ArrowDown, CircleAlert, Layers3, Route, Zap } from '@lucide/vue'
import { computed, ref, type CSSProperties } from 'vue'
import MobileProxyNodeCard from './MobileProxyNodeCard.vue'
import MobileProxyNodeGrid from './MobileProxyNodeGrid.vue'
import {
  latencyTone,
  normalizeProxyType,
  proxyGroupTestKey,
  proxyNodeSelectKey,
  proxyNodeTestKey,
  proxyTypeLabel,
} from './format'

const props = defineProps<{
  name: string
  expanded: boolean
  latencyTestEnabled: boolean
  activeGroupTestKey: string | null
  activeNodeTestKeys: ReadonlySet<string>
  selectingKey: string | null
}>()

const emit = defineEmits<{
  toggle: []
  testGroup: []
  testNode: [name: string]
  selectNode: [name: string]
  openChain: []
}>()

const groupIconSize = 24
const proxyGroup = computed(() => proxyMap.value[props.name])
const allProxies = computed(() => proxyGroup.value?.all ?? [])
const { renderProxies, proxiesCount } = useRenderProxyList(allProxies, props.name)

const normalizedType = computed(() => normalizeProxyType(proxyGroup.value?.type))
const typeLabel = computed(() => proxyTypeLabel(proxyGroup.value?.type))
const currentName = computed(() => proxyGroup.value?.now ?? '')
const chain = computed(() => getProxyGroupChains(props.name))

const currentSummary = computed(() => {
  const group = proxyGroup.value
  if (!group) return ''
  if (!group.now) {
    return normalizedType.value === 'loadbalance' ? '自动负载均衡' : '尚未选择节点'
  }

  const leaf = getNowProxyNodeName(props.name)
  if (leaf && leaf !== group.now) return `${group.now} → ${leaf}`
  return group.now
})

const currentLatency = computed(() => {
  const selection = proxyGroup.value?.now
  if (!selection) return 0
  return getLatencyByName(selection, props.name) || getLatencyByName(props.name)
})

const currentLatencyTone = computed(() =>
  latencyTone(currentLatency.value, lowLatency.value, mediumLatency.value),
)
const downloadSpeed = computed(() => getDownloadSpeedByProxyGroup(props.name))

const selectionLockedReason = computed(() => {
  if (!proxyGroup.value) return ''
  if (proxyGroup.value.selectable === false) return '当前后端不允许手动切换该策略组'
  if (normalizedType.value === 'loadbalance') return '负载均衡组由后端自动选择，不能手动切换'
  return ''
})
const canSelectNodes = computed(() => !selectionLockedReason.value)

const isTestingGroup = computed(() => props.activeGroupTestKey === proxyGroupTestKey(props.name))
const isSelectingAny = computed(() => props.selectingKey !== null)
const hasTestableNode = computed(() => allProxies.value.some((name) => isLatencyTestable(name)))
const groupTestDisabled = computed(
  () =>
    !props.latencyTestEnabled ||
    props.activeGroupTestKey !== null ||
    props.activeNodeTestKeys.size > 0 ||
    !hasTestableNode.value,
)

const cardRef = ref<HTMLElement>()
const panelActive = ref(false)
const panelOpen = computed({
  get: () => props.expanded,
  set: (value: boolean) => {
    if (value !== props.expanded) emit('toggle')
  },
})

const getPanelStyle = ({ top, bottom, height }: DOMRect): CSSProperties => {
  const { innerHeight } = window
  const manyProxies = renderProxies.value.length > 4
  const isTop = (top + bottom) * 0.5 < innerHeight * (manyProxies ? 0.7 : 0.5)
  const sourceOffset = isTop ? top : innerHeight - bottom
  const verticalOffset =
    sourceOffset < innerHeight * 0.15 || (manyProxies && sourceOffset > innerHeight * 0.3)
      ? innerHeight * 0.2
      : sourceOffset

  return {
    width: 'min(calc(100vw - 24px), 436px)',
    insetInline: 0,
    marginInline: 'auto',
    maxHeight: `${Math.max(height, innerHeight - verticalOffset - 112)}px`,
    [isTop ? 'top' : 'bottom']: `${verticalOffset}px`,
  }
}

const latencyButtonLabel = computed(() => {
  if (isTestingGroup.value) return '测试中'
  if (currentLatency.value > 0) return `${currentLatency.value} ms`
  return props.latencyTestEnabled ? '测速' : '未测'
})
</script>

<template>
  <article
    v-if="proxyGroup"
    ref="cardRef"
    class="zd-mobile-card zd-proxy-group"
    :data-group-name="name"
    :class="{ 'is-locked': !canSelectNodes }"
  >
    <div class="zd-proxy-group-head">
      <button
        type="button"
        class="zd-proxy-group-toggle"
        :aria-expanded="expanded"
        :aria-label="`${expanded ? '收起' : '展开'} ${name} 策略组`"
        @click="emit('toggle')"
      >
        <span
          class="zd-proxy-group-icon"
          aria-hidden="true"
        >
          <ProxyIcon
            v-if="proxyGroup.icon"
            :icon="proxyGroup.icon"
            :size="groupIconSize"
            :margin="0"
            fill="fill-[var(--zd-cyan)]"
          />
          <Layers3
            v-else
            :size="groupIconSize"
          />
        </span>

        <span class="zd-proxy-group-copy">
          <span class="zd-proxy-group-title-row">
            <strong class="zd-proxy-group-name">{{ name }}</strong>
          </span>

          <span class="zd-proxy-group-meta">
            <span class="zd-proxy-group-type">{{ typeLabel }}</span>
            <span class="zd-proxy-group-node-count">{{ proxiesCount }}</span>
          </span>
        </span>
      </button>

      <div class="zd-proxy-group-bottom">
        <span class="zd-proxy-group-current">
          <span
            class="zd-proxy-current-dot"
            :class="{ 'is-active': Boolean(currentName) }"
            aria-hidden="true"
          />
          <span>{{ currentSummary }}</span>
        </span>

        <button
          type="button"
          class="zd-proxy-group-latency"
          :data-tone="currentLatencyTone"
          :disabled="groupTestDisabled"
          :aria-label="`测试 ${name} 策略组延迟`"
          @click.stop="emit('testGroup')"
        >
          <span
            v-if="isTestingGroup"
            class="zd-proxy-group-spinner"
            aria-hidden="true"
          />
          <Zap
            v-else
            class="size-3.5"
            aria-hidden="true"
          />
          <span>{{ latencyButtonLabel }}</span>
        </button>
      </div>
    </div>
  </article>

  <PanelReveal
    v-if="expanded || panelActive"
    v-model:open="panelOpen"
    frameless
    stable-layout
    :source="cardRef"
    :get-panel-style="getPanelStyle"
    @active-change="panelActive = $event"
  >
    <div
      v-if="proxyGroup"
      class="zd-mobile-card zd-proxy-group is-expanded"
      @click.stop
    >
      <div class="zd-proxy-group-head">
        <button
          type="button"
          class="zd-proxy-group-toggle"
          :aria-expanded="expanded"
          :aria-label="`${expanded ? '收起' : '展开'} ${name} 策略组`"
          @click="emit('toggle')"
        />
        <span
          class="zd-proxy-group-icon"
          aria-hidden="true"
        >
          <ProxyIcon
            v-if="proxyGroup.icon"
            :icon="proxyGroup.icon"
            :size="groupIconSize"
            :margin="0"
            fill="fill-[var(--zd-cyan)]"
          />
          <Layers3
            v-else
            :size="groupIconSize"
          />
        </span>

        <span class="zd-proxy-group-copy">
          <span class="zd-proxy-group-title-row">
            <strong class="zd-proxy-group-name">{{ name }}</strong>
            <span class="zd-mobile-pill">{{ typeLabel }}</span>
            <button
              type="button"
              class="zd-proxy-group-latency"
              :data-tone="currentLatencyTone"
              :disabled="groupTestDisabled"
              :aria-label="`测试 ${name} 策略组延迟`"
              @click="emit('testGroup')"
            >
              <span
                v-if="isTestingGroup"
                class="zd-proxy-group-spinner"
                aria-hidden="true"
              />
              <Zap
                v-else
                class="size-3.5"
                aria-hidden="true"
              />
              <span>{{ latencyButtonLabel }}</span>
            </button>
          </span>

          <span class="zd-proxy-group-current">
            <span
              class="zd-proxy-current-dot"
              :class="{ 'is-active': Boolean(currentName) }"
              aria-hidden="true"
            />
            <span>{{ currentSummary }}</span>
          </span>

          <span class="zd-proxy-group-meta">
            <span class="zd-proxy-group-node-count">节点 {{ proxiesCount }}</span>
            <span aria-hidden="true">·</span>
            <span class="zd-proxy-group-speed">
              <ArrowDown
                class="size-3"
                aria-hidden="true"
              />
              {{ compactBytes(downloadSpeed) }}/s
            </span>
            <span
              v-if="chain.length > 1"
              class="zd-proxy-group-chain"
            >
              · {{ chain.join(' → ') }}
            </span>
          </span>
        </span>
      </div>

      <div class="zd-proxy-group-body">
        <div class="zd-proxy-group-actions">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="zd-proxy-group-action"
            :disabled="groupTestDisabled"
            @click="emit('testGroup')"
          >
            <span
              v-if="isTestingGroup"
              class="zd-proxy-group-spinner"
              aria-hidden="true"
            />
            <Zap
              v-else
              class="size-3.5"
              aria-hidden="true"
            />
            {{ isTestingGroup ? '正在测速…' : '整组测速' }}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="zd-proxy-group-action"
            @click="emit('openChain')"
          >
            <Route
              class="size-3.5"
              aria-hidden="true"
            />
            查看代理链
          </Button>
        </div>

        <p
          v-if="!latencyTestEnabled"
          class="zd-proxy-group-notice"
        >
          <CircleAlert
            class="size-3.5 shrink-0"
            aria-hidden="true"
          />
          当前后端未开放延迟测试
        </p>
        <p
          v-if="selectionLockedReason"
          class="zd-proxy-group-notice"
        >
          <CircleAlert
            class="size-3.5 shrink-0"
            aria-hidden="true"
          />
          {{ selectionLockedReason }}
        </p>

        <div
          v-if="!renderProxies.length"
          class="zd-proxy-group-empty"
        >
          <p>
            {{ allProxies.length ? '当前筛选条件下没有可显示的节点' : '该策略组暂无节点' }}
          </p>
        </div>
        <MobileProxyNodeGrid
          v-else
          v-slot="{ node }"
          :nodes="renderProxies"
          :current-name="currentName"
        >
          <MobileProxyNodeCard
            :name="node"
            :group-name="name"
            :active="node === currentName"
            :selectable="canSelectNodes"
            :selecting="selectingKey === proxyNodeSelectKey(name, node)"
            :selection-busy="isSelectingAny"
            :latency-testing="activeNodeTestKeys.has(proxyNodeTestKey(name, node))"
            :latency-test-available="latencyTestEnabled && isLatencyTestable(node)"
            :latency-test-busy="activeGroupTestKey !== null"
            @select="emit('selectNode', node)"
            @test="emit('testNode', node)"
          />
        </MobileProxyNodeGrid>
      </div>
    </div>
  </PanelReveal>
</template>

<style scoped>
.zd-proxy-group {
  position: relative;
  display: flex;
  min-height: 88px;
  flex-direction: column;
  border-radius: var(--zinc-radius);
  transition:
    border-color 180ms ease,
    background 180ms ease;
}

.zd-proxy-group.is-expanded {
  aspect-ratio: auto;
  background: var(--zd-glass);
  box-shadow: none;
}

.zd-proxy-group-head {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  align-items: stretch;
  gap: 9px;
  padding: 8px;
}

.zd-proxy-group-toggle {
  display: grid;
  min-width: 0;
  min-height: 0;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) 36px;
  align-content: space-between;
  column-gap: 6px;
  padding: 0;
  border: 0;
  border-radius: var(--zinc-control);
  color: inherit;
  background: transparent;
  text-align: left;
}

/* Keep the bottom row in the toggle hit area, below the separate latency button. */
.zd-proxy-group:not(.is-expanded) .zd-proxy-group-toggle::after {
  position: absolute;
  inset: 0;
  content: '';
}

.zd-proxy-group-toggle:active {
  background: var(--zd-muted);
}

.zd-proxy-group-toggle:focus-visible,
.zd-proxy-group-latency:focus-visible {
  outline: 2px solid var(--zd-cyan);
  outline-offset: 1px;
}

.zd-proxy-group-icon {
  display: grid;
  width: 36px;
  height: 36px;
  grid-column: 2;
  grid-row: 1 / span 2;
  place-items: center;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-cyan);
  background: var(--zd-selected);
}

/* Inline SVG icons can specify their own dimensions inside ProxyIcon. */
.zd-proxy-group-icon :deep(div > svg) {
  width: 100%;
  height: 100%;
}

.zd-proxy-group-copy {
  display: contents;
}

.zd-proxy-group-title-row {
  display: flex;
  min-width: 0;
  grid-column: 1;
  grid-row: 1;
  align-items: center;
  gap: 6px;
}

.zd-proxy-group-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--zd-text);
  font-size: 14.5px;
  line-height: 20px;
  font-weight: 680;
  letter-spacing: -0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-group-bottom {
  display: flex;
  align-items: center;
  gap: 4px;
}

.zd-proxy-group-bottom .zd-proxy-group-current {
  flex: 1;
}

.zd-proxy-group-current {
  display: flex;
  min-width: 0;
  min-height: 0;
  align-items: center;
  gap: 5px;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 20px;
}

.zd-proxy-group-current > span:last-child {
  min-width: 0;
  overflow: hidden;
  display: block;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-current-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--zd-text-3);
}

.zd-proxy-current-dot.is-active {
  background: var(--zd-success);
}

.zd-proxy-group-meta {
  display: flex;
  min-width: 0;
  grid-column: 1;
  grid-row: 2;
  align-items: center;
  gap: 0;
  overflow: hidden;
  color: var(--zd-text-3);
  font-size: 9.5px;
  line-height: 12px;
  font-variant-numeric: tabular-nums;
}

.zd-proxy-group-type {
  display: inline-flex;
  align-items: center;
  color: var(--zd-text-2);
  font-size: 9.5px;
  line-height: 12px;
  font-weight: 680;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.zd-proxy-group-type::after {
  margin: 0 5px;
  color: var(--zd-text-3);
  content: '·';
}

.zd-proxy-group-node-count {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-group-latency {
  display: inline-flex;
  z-index: 1;
  min-width: 60px;
  min-height: 20px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0 2px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  background: var(--zd-inset);
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.zd-proxy-group-latency:active:not(:disabled) {
  background: var(--zd-border);
}

.zd-proxy-group-latency:disabled {
  cursor: default;
  opacity: 0.58;
}

.zd-proxy-group-latency[data-tone='good'] {
  color: var(--zd-success);
}

.zd-proxy-group-latency[data-tone='good'] > span:only-of-type {
  color: var(--zd-proxy-latency-good);
}

.zd-proxy-group-latency[data-tone='medium'] {
  color: var(--zd-warning);
}

.zd-proxy-group-latency[data-tone='high'] {
  border-color: var(--zd-border-strong);
  color: var(--zd-text);
}

.zd-proxy-group-latency[data-tone='high'] > span:only-of-type {
  color: var(--zd-proxy-latency-high);
}

.zd-proxy-group:not(.is-expanded) .zd-proxy-group-latency {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.zd-proxy-group.is-expanded .zd-proxy-group-head {
  position: relative;
  min-height: 82px;
  flex: 0 0 auto;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  /* Accommodate the 44px test button without growing the single-line header. */
  padding: 3px 13px;
}

/* Let the full header toggle the panel except for the independent test button. */
.zd-proxy-group.is-expanded .zd-proxy-group-toggle {
  position: absolute;
  inset: 5px;
}

.zd-proxy-group.is-expanded .zd-proxy-group-icon,
.zd-proxy-group.is-expanded .zd-proxy-group-copy {
  z-index: 1;
  pointer-events: none;
}

.zd-proxy-group.is-expanded .zd-proxy-group-icon {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  border-radius: var(--zinc-control);
}

.zd-proxy-group.is-expanded .zd-proxy-group-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.zd-proxy-group.is-expanded .zd-proxy-group-title-row {
  flex-wrap: wrap;
  gap: 3px 6px;
}

.zd-proxy-group.is-expanded .zd-proxy-group-name {
  max-width: 100%;
  flex: 0 1 auto;
  font-size: 14px;
  line-height: 20px;
}

.zd-proxy-group.is-expanded .zd-mobile-pill {
  max-width: 100%;
  overflow-wrap: anywhere;
  white-space: normal;
}

.zd-proxy-group.is-expanded .zd-proxy-group-current {
  align-items: center;
  margin-bottom: 0;
  padding-right: 0;
  padding-bottom: 0;
  font-size: 11px;
  line-height: 16px;
}

.zd-proxy-group.is-expanded .zd-proxy-group-current > span:last-child {
  display: block;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-group.is-expanded .zd-proxy-current-dot {
  margin-top: 0;
}

.zd-proxy-group.is-expanded .zd-proxy-group-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  font-size: 9.5px;
  line-height: 13px;
  white-space: nowrap;
}

.zd-proxy-group.is-expanded .zd-proxy-group-speed {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}

.zd-proxy-group.is-expanded .zd-proxy-group-chain {
  display: inline;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zd-proxy-group.is-expanded .zd-proxy-group-latency {
  position: static;
  width: auto;
  min-width: 64px;
  max-width: 100%;
  min-height: 44px;
  align-self: center;
  padding: 0 8px;
  border-radius: var(--zinc-control);
  pointer-events: auto;
}

.zd-proxy-group.is-expanded .zd-proxy-group-latency > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
}

.zd-proxy-group-body {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 9px;
  padding: 0 11px 12px;
}

.zd-proxy-group-actions {
  display: flex;
  flex: none;
  gap: 7px;
  padding-top: 9px;
  border-top: 1px solid var(--zd-divider);
}

.zd-proxy-group-action {
  min-height: 38px;
  flex: 1;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-control);
  color: var(--zd-text);
  background: var(--zd-glass);
  box-shadow: none;
  font-size: 10.5px;
}

.zd-proxy-group-action:active:not(:disabled) {
  color: var(--zd-text);
  background: var(--zd-muted);
}

.zd-proxy-group-action:disabled {
  opacity: 0.45;
}

.zd-proxy-group-notice {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-warning);
  background: var(--zd-muted);
  font-size: 10px;
  line-height: 15px;
}

.zd-proxy-group-empty {
  display: grid;
  min-height: 68px;
  place-items: center;
  padding: 12px;
  border: 1px dashed var(--zd-border);
  border-radius: var(--zinc-radius);
  color: var(--zd-text-3);
  background: var(--zd-inset);
  font-size: 11px;
  text-align: center;
}

.zd-proxy-group-empty p {
  margin: 0;
}

@media (max-height: 520px) {
  .zd-proxy-group-body {
    overflow-y: auto;
    overscroll-behavior-y: contain;
  }
}

.zd-proxy-group-spinner {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  border: 2px solid var(--zd-border);
  border-top-color: currentColor;
  border-radius: 999px;
  animation: zd-proxy-group-spin 0.8s linear infinite;
}

.zd-proxy-expand-enter-active,
.zd-proxy-expand-leave-active {
  transition:
    opacity 170ms ease,
    transform 170ms cubic-bezier(0.32, 0.72, 0, 1);
}

.zd-proxy-expand-enter-from,
.zd-proxy-expand-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@keyframes zd-proxy-group-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 340px) {
  .zd-proxy-group-head {
    padding: 9px;
  }

  .zd-proxy-group-icon {
    width: 30px;
    height: 30px;
    border-radius: var(--zinc-control);
  }

  .zd-proxy-group-toggle {
    grid-template-columns: minmax(0, 1fr) 30px;
    gap: 2px 5px;
  }

  .zd-proxy-group-name {
    font-size: 13px;
    line-height: 18px;
  }

  .zd-proxy-group-current {
    gap: 4px;
    font-size: 10px;
  }

  .zd-proxy-current-dot {
    width: 5px;
    height: 5px;
  }

  .zd-proxy-group-meta,
  .zd-proxy-group-type {
    font-size: 8.5px;
    line-height: 11px;
  }

  .zd-proxy-group-latency {
    min-width: 54px;
    min-height: 20px;
    padding: 0 1px;
    border-radius: var(--zinc-control);
    font-size: 10.5px;
  }

  .zd-proxy-group.is-expanded .zd-proxy-group-head {
    gap: 7px;
    padding-inline: 9px;
  }

  .zd-proxy-group.is-expanded .zd-proxy-group-icon {
    width: 37px;
    height: 37px;
  }

  .zd-proxy-group.is-expanded .zd-proxy-group-latency {
    min-width: 56px;
    min-height: 44px;
    padding: 0 5px;
    border-radius: var(--zinc-control);
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-proxy-group,
  .zd-proxy-expand-enter-active,
  .zd-proxy-expand-leave-active {
    transition: none;
  }

  .zd-proxy-group-spinner {
    animation-duration: 0.01ms;
  }
}
</style>
