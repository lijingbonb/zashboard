<script setup lang="ts">
import { getConnectionDisplayValue } from '@/assembly/connections'
import { proxyMap } from '@/assembly/proxies'
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { CONNECTIONS_TABLE_ACCESSOR_KEY as KEY } from '@/constant'
import { proxyChainDirection } from '@/store/settings'
import type { Connection } from '@/types'
import {
  ArrowDownIcon,
  ArrowDownTrayIcon,
  ArrowRightCircleIcon,
  ArrowUpIcon,
  ArrowUpTrayIcon,
  XMarkIcon,
} from '@heroicons/vue/24/outline'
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
const chains = computed(() => (valueOf(KEY.Chains) || 'DIRECT').split(' → '))
</script>

<template>
  <article class="zd-mobile-card zd-connection-card">
    <button
      type="button"
      class="zd-connection-main"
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

      <span class="zd-connection-row">
        <span
          class="zd-connection-network"
          :title="network"
        >
          {{ network }}
        </span>
        <span class="zd-connection-traffic">
          <span class="is-download">
            <ArrowDownTrayIcon />
            {{ valueOf(KEY.Download) }}
          </span>
          <span class="is-upload">
            <ArrowUpTrayIcon />
            {{ valueOf(KEY.Upload) }}
          </span>
        </span>
      </span>

      <span
        class="zd-connection-route"
        :class="{ 'has-close': canClose }"
      >
        <span class="zd-connection-traffic zd-connection-speeds">
          <span class="is-download">
            <ArrowDownIcon />
            {{ valueOf(KEY.DlSpeed) }}
          </span>
          <span class="is-upload">
            <ArrowUpIcon />
            {{ valueOf(KEY.UlSpeed) }}
          </span>
        </span>
        <span class="zd-connection-chain">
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
  gap: 4px;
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
.zd-connection-network {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-host {
  color: var(--connection-text);
  font-size: 14px;
  font-weight: 750;
}

.zd-connection-time {
  white-space: nowrap;
}

.zd-connection-traffic {
  display: flex;
  max-width: 75%;
  gap: 8px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.zd-connection-traffic > span {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 3px;
  overflow: hidden;
}

.zd-connection-traffic svg {
  width: 14px;
  height: 14px;
  flex: none;
}

.is-download svg {
  color: var(--color-success, var(--zd-success));
}

.is-upload svg {
  color: var(--color-info, var(--zd-cyan));
}

/* 累计流量仍属详情按钮，避免点到它时误关连接。 */
.zd-connection-row .zd-connection-traffic {
  position: relative;
  z-index: 1;
}

.zd-connection-route {
  font-size: 12px;
  overflow-wrap: anywhere;
}

/* 速率只占策略链首行的右侧，长链续行可用整行宽度。 */
.zd-connection-speeds {
  float: right;
  gap: 6px;
  margin-left: 6px;
}

.zd-connection-route.has-close .zd-connection-speeds {
  margin-right: 33px;
}

.zd-connection-speeds svg {
  width: 12px;
  height: 12px;
  stroke-width: 2;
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

/* 44px 热区内的圆形按钮对齐第三行，长链换行时保持原位。 */
.zd-connection-close {
  position: absolute;
  top: 34px;
  right: 0;
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  padding-top: 14px;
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

  .zd-connection-traffic {
    gap: 6px;
    font-size: 11px;
  }

  .zd-connection-route {
    font-size: 11.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-connection-card {
    transition: none;
  }
}
</style>
