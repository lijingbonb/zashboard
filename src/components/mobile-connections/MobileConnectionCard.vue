<script setup lang="ts">
import { getConnectionDisplayValue } from '@/assembly/connections'
import { proxyMap } from '@/assembly/proxies'
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { CONNECTIONS_TABLE_ACCESSOR_KEY as KEY } from '@/constant'
import { proxyChainDirection } from '@/store/settings'
import type { Connection } from '@/types'
import { ArrowRightCircleIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'

const props = defineProps<{
  connection: Connection
  pending?: boolean
  canClose?: boolean
}>()

defineEmits<{
  open: []
  close: []
}>()

const displayOptions = computed(() => ({
  // 与详情页一致，保留所有策略组；card 模式只显示首尾。
  mode: 'table' as const,
  proxyChainDirection: proxyChainDirection.value,
  showFullProxyChain: true,
}))
const valueOf = (key: KEY) => getConnectionDisplayValue(props.connection, key, displayOptions.value)
const host = computed(() => valueOf(KEY.Host) || valueOf(KEY.Destination) || '未知目标')
const network = computed(() => valueOf(KEY.Type) || 'TCP')
const chainLabel = computed(() => valueOf(KEY.Chains) || 'DIRECT')
const chains = computed(() => chainLabel.value.split(' → '))
</script>

<template>
  <article class="zd-mobile-card zd-connection-card">
    <button
      type="button"
      class="zd-connection-main"
      :class="{ 'has-close': canClose }"
      :aria-label="`查看 ${host} 的连接详情`"
      @click="$emit('open')"
    >
      <span class="zd-connection-row">
        <strong
          class="zd-connection-host"
          :title="host"
        >
          {{ host }}
        </strong>
        <span class="zd-connection-time">{{ valueOf(KEY.ConnectTime) }}</span>
      </span>

      <span
        class="zd-connection-network"
        :title="network"
      >
        {{ network }}
      </span>

      <span
        class="zd-connection-chain"
        :title="chainLabel"
      >
        <template
          v-for="(name, index) in chains"
          :key="index"
        >
          <template v-if="index">
            <span class="sr-only">{{ ' → ' }}</span>
            <ArrowRightCircleIcon class="zd-connection-arrow" />
          </template>
          <ProxyIcon
            v-if="proxyMap[name]?.icon"
            class="zd-connection-icon"
            :icon="proxyMap[name].icon"
            aria-hidden="true"
          />
          <span>{{ name }}</span>
        </template>
      </span>
    </button>

    <button
      v-if="canClose"
      type="button"
      class="zd-connection-close"
      :disabled="pending"
      :aria-label="`关闭 ${host} 的连接`"
      @click.stop="$emit('close')"
    >
      <span class="zd-connection-close-icon">
        <span
          v-if="pending"
          class="zd-connection-spinner"
          aria-hidden="true"
        />
        <XMarkIcon v-else />
      </span>
    </button>
  </article>
</template>

<style scoped>
.zd-connection-card {
  --connection-text: var(--color-base-content, var(--zd-text));

  border-radius: 17px;
  transition:
    border-color 160ms ease,
    transform 140ms ease;
}

.zd-connection-card:active {
  transform: scale(0.994);
}

.zd-connection-main {
  display: grid;
  width: 100%;
  grid-template-columns: minmax(0, 1fr);
  gap: 1px;
  padding: 5px 11px;
  border: 0;
  color: color-mix(in srgb, var(--connection-text) 65%, transparent);
  background: transparent;
  font-size: 13px;
  line-height: 20px;
  font-weight: 700;
  text-align: left;
}

.zd-connection-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.zd-connection-host,
.zd-connection-network,
.zd-connection-chain {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-host {
  flex: 1;
  color: var(--connection-text);
  font-size: 14px;
  font-weight: 750;
}

.zd-connection-time {
  white-space: nowrap;
}

.has-close .zd-connection-network,
.has-close .zd-connection-chain {
  margin-right: 36px;
}

.zd-connection-chain {
  position: relative;
  font-size: 12px;
}

.zd-connection-icon,
.zd-connection-arrow {
  display: inline-block;
  overflow: hidden;
  vertical-align: middle;
}

.zd-connection-arrow {
  width: 14px;
  height: 14px;
  margin-inline: 2px;
}

/* 热区从时间下方开始，叉号靠上，给底栏留出空间。 */
.zd-connection-close {
  position: absolute;
  top: 25px;
  right: 0;
  display: grid;
  width: 44px;
  height: 44px;
  place-items: start center;
  padding-top: 4px;
  color: var(--connection-text);
}

.zd-connection-close-icon {
  display: grid;
  width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 50%;
  background: var(--color-base-200, var(--zd-muted));
}

.zd-connection-close-icon svg {
  width: 16px;
  height: 16px;
  stroke-width: 2;
}

/* 底栏高 64px、距底 10px。图标（上边距 4px + 直径 24px）完全露出后才允许点击。 */
@supports (animation-timeline: view()) and (animation-range: entry 28px) {
  .zd-mobile-card.zd-connection-card {
    /* 保留圆角裁切，让视图时间线跟随列表滚动。 */
    overflow: clip;
  }

  .zd-connection-close {
    animation: zd-connection-close-entry step-end backwards;
    animation-timeline: view(block 0 calc(74px + env(safe-area-inset-bottom, 0px)));
    animation-range: entry 0% entry 28px;
  }

  @keyframes zd-connection-close-entry {
    from {
      visibility: hidden;
    }
  }
}

.zd-connection-close:disabled {
  opacity: 0.5;
}

.zd-connection-close:hover:not(:disabled) .zd-connection-close-icon {
  color: var(--zd-danger);
  background: rgba(255, 116, 137, 0.08);
}

.zd-connection-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(184, 197, 228, 0.24);
  border-top-color: var(--zd-cyan);
  border-radius: 999px;
  animation: zd-connection-spin 0.8s linear infinite;
}

@keyframes zd-connection-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 340px) {
  .zd-connection-main {
    padding-inline: 9px;
    font-size: 12px;
  }

  .zd-connection-chain {
    font-size: 11.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-connection-card {
    transition: none;
  }
}
</style>
