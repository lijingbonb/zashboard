<script setup lang="ts">
import { getConnectionDisplayValue } from '@/assembly/connections'
import { compactBytes } from '@/components/mobile-dashboard/format'
import { CONNECTIONS_TABLE_ACCESSOR_KEY as KEY } from '@/constant'
import {
  getConnectionDownload,
  getConnectionRule,
  getConnectionUpload,
  getDestinationFromConnection,
  getHostFromConnection,
  getNetworkTypeFromConnection,
  getProcessFromConnection,
} from '@/helper'
import { proxyChainDirection } from '@/store/settings'
import type { Connection } from '@/types'
import { Globe2, X } from '@lucide/vue'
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

const host = computed(
  () =>
    getHostFromConnection(props.connection) ||
    getDestinationFromConnection(props.connection) ||
    '未知目标',
)
const rule = computed(() => getConnectionRule(props.connection) || '未匹配规则')
const chains = computed(
  () =>
    getConnectionDisplayValue(props.connection, KEY.Chains, {
      // 与详情页一致，保留所有策略组；card 模式只显示首尾。
      mode: 'table',
      proxyChainDirection: proxyChainDirection.value,
      showFullProxyChain: true,
    }) || 'DIRECT',
)
const network = computed(() => getNetworkTypeFromConnection(props.connection) || 'TCP')
const process = computed(() => getProcessFromConnection(props.connection))
const downloadSpeed = computed(() => props.connection.downloadSpeed)
const uploadSpeed = computed(() => props.connection.uploadSpeed)
const downloadLabel = computed(() => compactBytes(downloadSpeed.value))
const uploadLabel = computed(() => compactBytes(uploadSpeed.value))
const total = computed(
  () => getConnectionDownload(props.connection) + getConnectionUpload(props.connection),
)
const totalLabel = computed(() => compactBytes(total.value))
</script>

<template>
  <article class="zd-mobile-card zd-connection-card">
    <button
      type="button"
      class="zd-connection-main"
      :aria-label="`查看 ${host} 的连接详情`"
      @click="$emit('open')"
    >
      <span
        class="zd-connection-avatar"
        aria-hidden="true"
      >
        <Globe2 class="size-[15px]" />
      </span>

      <span class="zd-connection-content">
        <span class="zd-connection-title-row">
          <strong class="zd-connection-host">{{ host }}</strong>
          <span class="zd-mobile-pill">{{ network }}</span>
        </span>
        <span class="zd-connection-chain">
          {{ chains }}
        </span>
        <span class="zd-connection-meta">
          <span>{{ rule }}</span>
          <span
            v-if="process"
            class="zd-connection-process"
          >
            {{ process }}
          </span>
        </span>

        <span class="zd-connection-traffic">
          <span class="is-download">↓ {{ downloadLabel }}/s</span>
          <span class="is-upload">↑ {{ uploadLabel }}/s</span>
          <span class="zd-connection-total">共 {{ totalLabel }}</span>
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
      <span
        v-if="pending"
        class="zd-connection-spinner"
        aria-hidden="true"
      />
      <X
        v-else
        class="size-[17px]"
      />
    </button>
  </article>
</template>

<style scoped>
.zd-connection-card {
  display: flex;
  min-height: 80px;
  min-width: 0;
  align-items: stretch;
  border-radius: 17px;
  transition:
    border-color 160ms ease,
    transform 140ms ease;
}

.zd-connection-card:active {
  transform: scale(0.994);
}

.zd-connection-main {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 4px 8px 10px;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
}

.zd-connection-avatar {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid rgba(102, 224, 255, 0.14);
  border-radius: 10px;
  color: var(--zd-cyan);
  background:
    radial-gradient(circle at 26% 18%, rgba(102, 224, 255, 0.17), transparent 55%),
    rgba(102, 224, 255, 0.075);
}

.zd-connection-content {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  font-weight: 600;
}

.zd-connection-title-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 5px;
}

.zd-connection-title-row .zd-mobile-pill {
  min-height: 18px;
  padding: 0 6px;
  font-size: 9.5px;
  line-height: 12px;
}

.zd-connection-host {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 17px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-chain {
  display: block;
  margin-top: 1px;
  color: var(--zd-text-2);
  font-size: 10.5px;
  line-height: 14px;
  overflow-wrap: anywhere;
}

.zd-connection-meta {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  margin-top: 1px;
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 13px;
}

.zd-connection-meta > span {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-meta > span:first-child {
  flex: 0 0 60%;
  max-width: 60%;
}

.zd-connection-meta > span:first-child:last-child {
  flex: 1 1 auto;
  max-width: none;
}

.zd-connection-meta > .zd-connection-process {
  flex: 0 1 calc(40% - 6px);
  max-width: calc(40% - 6px);
  padding-left: 6px;
  border-left: 1px solid var(--zd-divider);
}

.zd-connection-traffic {
  display: grid;
  min-width: 0;
  grid-template-columns: max-content max-content minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  margin-top: 1px;
  font-size: 9.5px;
  line-height: 13px;
  font-variant-numeric: tabular-nums;
}

.zd-connection-traffic > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-traffic .is-download {
  color: var(--zd-cyan);
}

.zd-connection-traffic .is-upload {
  color: var(--zd-violet);
}

.zd-connection-traffic .zd-connection-total {
  text-align: right;
  color: var(--zd-text-3);
}

.zd-connection-main::after {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  align-self: center;
  margin-inline: 3px 4px;
  border-top: 1.5px solid var(--zd-text-3);
  border-right: 1.5px solid var(--zd-text-3);
  content: '';
  transform: rotate(45deg);
}

.zd-connection-close {
  display: grid;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  align-self: center;
  place-items: center;
  margin-right: 3px;
  border-radius: 13px;
  color: var(--zd-text-3);
}

.zd-connection-close:disabled {
  opacity: 0.5;
}

.zd-connection-close:hover:not(:disabled) {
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

@media (prefers-reduced-motion: reduce) {
  .zd-connection-card {
    transition: none;
  }
}
</style>
