<script setup lang="ts">
import {
  getLatencyByName,
  getNowProxyNodeName,
  getProxyGroupChains,
  proxyMap,
} from '@/assembly/proxies'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { lowLatency, mediumLatency } from '@/store/settings'
import { ArrowRight, Globe2, Layers3, Route } from '@lucide/vue'
import { computed } from 'vue'
import { latencyTone, proxyTypeLabel } from './format'

type ChainStep = {
  key: string
  kind: 'group' | 'node'
  name: string
  type: string
  selection: string
  latency: number
  icon: string
}

const props = defineProps<{
  groupName: string
}>()

const open = defineModel<boolean>('open', { default: false })

const steps = computed<ChainStep[]>(() => {
  const chainNames = getProxyGroupChains(props.groupName)
  const groupSteps = chainNames.map((name, index): ChainStep => {
    const group = proxyMap.value[name]
    const resolved = getNowProxyNodeName(name)
    const latency = getLatencyByName(resolved, name) || getLatencyByName(name)

    return {
      key: `group:${name}:${index}`,
      kind: 'group',
      name,
      type: proxyTypeLabel(group?.type),
      selection: group?.now ?? '',
      latency,
      icon: group?.icon ?? '',
    }
  })

  const lastGroupName = chainNames[chainNames.length - 1] ?? props.groupName
  const leafName = getNowProxyNodeName(props.groupName)

  if (!leafName || leafName === lastGroupName || leafName === props.groupName) {
    return groupSteps
  }

  const leaf = proxyMap.value[leafName]
  return [
    ...groupSteps,
    {
      key: `node:${leafName}`,
      kind: 'node',
      name: leafName,
      type: proxyTypeLabel(leaf?.type),
      selection: '',
      latency: getLatencyByName(leafName, lastGroupName),
      icon: leaf?.icon ?? '',
    },
  ]
})

const chainText = computed(() => steps.value.map((step) => step.name).join(' → '))
const description = computed(() =>
  props.groupName ? `${props.groupName} 当前生效链路` : '当前没有可显示的代理链',
)

const toneFor = (latency: number) => latencyTone(latency, lowLatency.value, mediumLatency.value)
const latencyLabel = (latency: number) => (latency > 0 ? `${latency} ms` : '未测')
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="代理链"
    :description="description"
  >
    <div class="zd-proxy-chain-sheet">
      <template v-if="steps.length">
        <div class="zd-proxy-chain-summary">
          <p class="zd-proxy-chain-kicker">Current Route</p>
          <p class="zd-proxy-chain-path">
            {{ chainText }}
          </p>
        </div>

        <div class="zd-proxy-chain-steps">
          <template
            v-for="(step, index) in steps"
            :key="step.key"
          >
            <div class="zd-proxy-chain-step">
              <span class="zd-proxy-chain-index">{{ index + 1 }}</span>
              <span
                class="zd-proxy-chain-icon"
                aria-hidden="true"
              >
                <ProxyIcon
                  v-if="step.icon"
                  :icon="step.icon"
                  :size="18"
                  :margin="0"
                  fill="fill-[var(--zd-cyan)]"
                />
                <Layers3
                  v-else-if="step.kind === 'group'"
                  class="size-[17px]"
                />
                <Globe2
                  v-else
                  class="size-[17px]"
                />
              </span>

              <span class="zd-proxy-chain-copy">
                <span class="zd-proxy-chain-title-row">
                  <strong>{{ step.name }}</strong>
                  <span class="zd-mobile-pill">{{ step.type }}</span>
                </span>
                <span class="zd-proxy-chain-detail">
                  <template v-if="step.kind === 'group' && step.selection">
                    当前选择：{{ step.selection }}
                  </template>
                  <template v-else-if="step.kind === 'node'"> 最终节点 </template>
                  <template v-else> 尚未选择节点 </template>
                </span>
              </span>

              <span
                class="zd-proxy-chain-latency"
                :data-tone="toneFor(step.latency)"
              >
                {{ latencyLabel(step.latency) }}
              </span>
            </div>

            <span
              v-if="index < steps.length - 1"
              class="zd-proxy-chain-connector"
              aria-hidden="true"
            >
              <ArrowRight class="size-4" />
            </span>
          </template>
        </div>
      </template>

      <MobileEmptyState
        v-else
        :icon="Route"
        title="暂无代理链"
        description="当前策略组还没有可追踪的选中节点。"
      />
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-proxy-chain-sheet {
  display: flex;
  flex-direction: column;
  gap: 13px;
  color: var(--zd-text);
}

.zd-proxy-chain-summary {
  padding: 12px;
  border: 1px solid var(--zd-divider);
  border-radius: 17px;
  background:
    radial-gradient(circle at 92% 8%, rgba(102, 224, 255, 0.12), transparent 42%),
    rgba(137, 165, 255, 0.06);
}

.zd-proxy-chain-kicker {
  margin: 0;
  color: var(--zd-text-3);
  font-size: 9px;
  line-height: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.zd-proxy-chain-path {
  margin: 5px 0 0;
  color: var(--zd-text);
  font-size: 12px;
  line-height: 18px;
  font-weight: 570;
  overflow-wrap: anywhere;
}

.zd-proxy-chain-steps {
  display: flex;
  flex-direction: column;
}

.zd-proxy-chain-step {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 9px;
  padding: 10px;
  border: 1px solid var(--zd-divider);
  border-radius: 16px;
  background: rgba(137, 165, 255, 0.045);
}

.zd-proxy-chain-index {
  display: grid;
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--zd-border);
  border-radius: 8px;
  color: var(--zd-text-3);
  background: var(--zd-inset);
  font-size: 9px;
  line-height: 12px;
  font-variant-numeric: tabular-nums;
}

.zd-proxy-chain-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid rgba(102, 224, 255, 0.13);
  border-radius: 11px;
  color: var(--zd-cyan);
  background: rgba(102, 224, 255, 0.08);
}

.zd-proxy-chain-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.zd-proxy-chain-title-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 5px;
}

.zd-proxy-chain-title-row strong {
  min-width: 0;
  overflow: hidden;
  color: var(--zd-text);
  font-size: 12px;
  line-height: 17px;
  font-weight: 590;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-chain-detail {
  overflow: hidden;
  color: var(--zd-text-3);
  font-size: 9.5px;
  line-height: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-proxy-chain-latency {
  display: inline-flex;
  min-height: 26px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0 7px;
  border: 1px solid var(--zd-divider);
  border-radius: 999px;
  color: var(--zd-text-3);
  background: var(--zd-inset);
  font-size: 9.5px;
  line-height: 13px;
  font-weight: 570;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.zd-proxy-chain-latency[data-tone='good'] {
  color: var(--zd-success);
  background: rgba(99, 230, 180, 0.085);
}

.zd-proxy-chain-latency[data-tone='medium'] {
  color: var(--zd-warning);
  background: rgba(255, 207, 112, 0.085);
}

.zd-proxy-chain-latency[data-tone='high'] {
  color: var(--zd-danger);
  background: rgba(255, 116, 137, 0.085);
}

.zd-proxy-chain-connector {
  display: grid;
  height: 24px;
  place-items: center;
  color: var(--zd-text-3);
}

@media (max-width: 340px) {
  .zd-proxy-chain-step {
    gap: 6px;
    padding: 8px;
  }

  .zd-proxy-chain-index {
    display: none;
  }

  .zd-proxy-chain-icon {
    width: 31px;
    height: 31px;
  }
}
</style>
