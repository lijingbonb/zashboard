<script setup lang="ts">
import { can } from '@/assembly/backend'
import { getLatencyFromHistory, getTestUrl, isLatencyTestable } from '@/assembly/proxies'
import { Button } from '@/components/ui/button'
import { useRenderProxyList } from '@/composables/use-render-proxy-list'
import { formatProviderSubscription } from '@/helper/render-proxies'
import { fromNow } from '@/helper/utils'
import { independentLatencyTest, lowLatency, mediumLatency } from '@/store/settings'
import type { Proxy, ProxyProvider } from '@/types'
import { LoaderCircle, RefreshCw, Zap } from '@lucide/vue'
import { useElementSize } from '@vueuse/core'
import dayjs from 'dayjs'
import { computed, useTemplateRef } from 'vue'
import MobileProxyNodeCard from './MobileProxyNodeCard.vue'
import MobileProxyNodeGrid from './MobileProxyNodeGrid.vue'
import { latencyTone } from './format'

const props = defineProps<{
  provider: ProxyProvider
  nodes: Proxy[]
  expanded: boolean
  canUpdate: boolean
  busy: boolean
  pending?: { action: 'update' | 'check' | 'test'; node?: string }
}>()
defineEmits<{
  toggle: []
  check: []
  update: []
  test: [name: string]
  viewNode: [name: string]
}>()

const subscription = computed(() => formatProviderSubscription(props.provider.subscriptionInfo))
const updated = computed(() => {
  const timestamp = props.provider.updatedAt
  return timestamp && dayjs(timestamp).isValid() && dayjs(timestamp).year() > 1
    ? fromNow(timestamp)
    : '暂无记录'
})

// Names are unique within one provider, but two subscriptions may share a name.
const nodeMap = computed(() => new Map(props.provider.proxies.map((node) => [node.name, node])))
const latencies = computed(() => {
  const url =
    independentLatencyTest.value && can('independentLatency') ? getTestUrl(props.provider.name) : ''
  const result = new Map<string, number>()
  for (const node of props.provider.proxies) {
    const history = url ? node.extra?.[url]?.history : undefined
    result.set(node.name, getLatencyFromHistory(history ?? node.history))
  }
  return result
})
const names = computed(() => props.nodes.map((node) => node.name))
const { renderProxies } = useRenderProxyList(names, undefined, latencies)
const { width } = useElementSize(useTemplateRef('preview'))
const dots = computed(() => props.provider.proxies.length * 16 <= width.value)
const health = computed(() => {
  const counts = { good: 0, medium: 0, high: 0, none: 0 }
  const tones = []
  for (const delay of latencies.value.values()) {
    const tone = latencyTone(delay, lowLatency.value, mediumLatency.value)
    counts[tone]++
    if (dots.value) tones.push(tone)
  }
  const total = props.provider.proxies.length
  return {
    counts,
    tones,
    label: `低延迟 ${counts.good}，中延迟 ${counts.medium}，高延迟 ${counts.high}，未连接或未测速 ${counts.none}`,
    available: `${total - counts.none}/${total}`,
  }
})
</script>

<template>
  <article
    class="zd-mobile-card zd-provider"
    data-slot="card"
  >
    <button
      type="button"
      class="zd-provider-toggle"
      :aria-expanded="expanded"
      @click="$emit('toggle')"
    >
      <span
        class="zd-provider-title"
        :style="{
          paddingRight: `${Number(canUpdate) * 34 + Number(can('proxyProviderHealthCheck')) * 34}px`,
        }"
      >
        <strong>{{ provider.name }}</strong>
        <span class="zd-provider-meta">{{ provider.vehicleType }} · {{ health.available }}</span>
      </span>
      <template v-if="subscription">
        <span
          class="zd-provider-quota"
          aria-hidden="true"
        >
          <span :style="{ width: `${subscription.percentage}%` }" />
        </span>
        <span class="zd-provider-usage">
          <span>{{ subscription.usageStr }}</span>
          <span>到期时间：{{ subscription.expireDate ?? '不限期' }}</span>
        </span>
      </template>
      <span class="zd-provider-updated">更新于 {{ updated }}</span>
      <span
        v-if="!expanded && provider.proxies.length"
        ref="preview"
        class="zd-provider-health"
        :class="{ 'is-dots': dots }"
        role="img"
        :aria-label="health.label"
        :title="health.label"
      >
        <template v-if="dots">
          <span
            v-for="(tone, index) in health.tones"
            :key="index"
            :data-tone="tone"
          />
        </template>
        <template v-else>
          <span
            v-for="(count, tone) in health.counts"
            :key="tone"
            :data-tone="tone"
            :style="{ flex: count }"
          />
        </template>
      </span>
    </button>
    <div class="zd-provider-actions">
      <Button
        v-if="can('proxyProviderHealthCheck')"
        variant="ghost"
        size="icon-sm"
        :disabled="busy"
        :aria-label="`健康检查 ${provider.name}`"
        :aria-busy="pending?.action === 'check'"
        @click.stop="$emit('check')"
      >
        <LoaderCircle
          v-if="pending?.action === 'check'"
          class="zd-spin"
        />
        <Zap v-else />
      </Button>
      <Button
        v-if="canUpdate"
        variant="ghost"
        size="icon-sm"
        :disabled="busy"
        :aria-label="`更新 ${provider.name}`"
        :aria-busy="pending?.action === 'update'"
        @click.stop="$emit('update')"
      >
        <RefreshCw :class="{ 'zd-spin': pending?.action === 'update' }" />
      </Button>
    </div>
    <div
      v-if="expanded"
      class="zd-provider-nodes"
    >
      <MobileProxyNodeGrid
        v-if="renderProxies.length"
        v-slot="{ node }"
        :nodes="renderProxies"
        single-provider
      >
        <MobileProxyNodeCard
          :name="node"
          :provider-node="nodeMap.get(node)"
          :provider-latency="latencies.get(node)"
          :latency-test-available="can('latencyTest') && isLatencyTestable(nodeMap.get(node)!)"
          :latency-test-busy="busy"
          :latency-testing="pending?.node === node"
          @test="$emit('test', node)"
          @view-name="$emit('viewNode', node)"
        />
      </MobileProxyNodeGrid>
      <p v-else>
        {{ provider.proxies.length ? '当前筛选条件下没有可显示的节点' : '该提供商暂无节点' }}
      </p>
    </div>
  </article>
</template>

<style scoped>
.zd-provider-toggle {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 6px;
  padding: 10px var(--zd-card-padding) 16px;
  color: var(--zd-text-2);
  font-size: 12px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
  text-align: start;
}

.zd-provider-toggle:focus-visible {
  outline: 2px solid var(--zd-ring);
  outline-offset: -2px;
}

.zd-provider-title,
.zd-provider-usage {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
}

.zd-provider-title {
  min-height: 32px;
}

.zd-provider-title strong {
  color: var(--zd-text);
  font-size: 15px;
  line-height: 21px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.zd-provider-meta {
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.zd-provider-actions {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  gap: 2px;
}

.zd-provider-actions button {
  color: var(--zd-text-2);
}

.zd-provider-usage {
  justify-content: space-between;
  font-size: clamp(10px, 2.9vw, 12px);
}

.zd-provider-quota,
.zd-provider-health {
  display: flex;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--zd-muted);
}

.zd-provider-quota > span {
  border-radius: inherit;
  background: var(--zd-primary);
}

.zd-provider-health {
  /* Preserve the measured box when the preview switches from a bar to dots. */
  height: 12px;
  margin-top: 6px;
  clip-path: inset(2px 0 round 999px);
}

.zd-provider-health.is-dots {
  gap: 4px;
  border-radius: 0;
  background: transparent;
  clip-path: none;
}

.is-dots > span {
  width: 12px;
  border-radius: 3px;
}

[data-tone='good'] {
  background: color-mix(in srgb, var(--color-emerald-500) 74%, var(--zd-success));
}

[data-tone='medium'] {
  background: color-mix(in srgb, var(--color-amber-400) 78%, var(--zd-warning));
}

[data-tone='high'] {
  background: var(--zd-danger);
}

[data-tone='none'] {
  background: var(--zd-text-3);
}

.zd-provider-nodes {
  padding: 10px;
  border-top: 1px solid var(--zd-divider);
  color: var(--zd-text-2);
  background: var(--zd-bg);
  font-size: 12px;
}

.zd-provider-nodes .zd-proxy-node-list {
  max-height: 54dvh;
  overflow-y: auto;
  color: var(--zd-text);
}
</style>
