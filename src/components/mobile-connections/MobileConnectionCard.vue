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
const downloadSpeedLabel = computed(() => compactBytes(props.connection.downloadSpeed))
const uploadSpeedLabel = computed(() => compactBytes(props.connection.uploadSpeed))
const download = computed(() => getConnectionDownload(props.connection))
const downloadLabel = computed(() => compactBytes(download.value))
const totalLabel = computed(() =>
  compactBytes(download.value + getConnectionUpload(props.connection)),
)
</script>

<template>
  <article class="zd-mobile-card zd-connection-card">
    <button
      type="button"
      class="zd-connection-main"
      :aria-label="`查看 ${host} 的连接详情`"
      @click="$emit('open')"
    >
      <span class="zd-connection-content">
        <span class="zd-connection-title-row">
          <strong class="zd-connection-host">{{ host }}</strong>
          <span class="zd-mobile-pill">
            <Globe2
              class="zd-connection-avatar size-3"
              aria-hidden="true"
            />
            {{ network }}
          </span>
        </span>
        <span class="zd-connection-chain">
          {{ chains }}
        </span>
        <span class="zd-connection-meta">
          <span>{{ rule }}</span>
          <span
            v-if="process && process !== '-'"
            class="zd-connection-process"
          >
            {{ process }}
          </span>
        </span>

        <span class="zd-connection-traffic">
          <span class="is-download">↓ {{ downloadSpeedLabel }}/s</span>
          <span class="is-upload">↑ {{ uploadSpeedLabel }}/s</span>
          <span class="zd-connection-total">共 {{ totalLabel }}</span>
          <span class="zd-connection-download">下载 {{ downloadLabel }}</span>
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
  padding: 23px 4px 23px 10px;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
}

.zd-connection-avatar {
  color: var(--zd-cyan);
}

.zd-connection-content {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  font-weight: 600;
}

/* 首尾两行沿卡片边缘排布，避开中间的箭头和 44px 关闭热区。 */
.zd-connection-title-row,
.zd-connection-traffic {
  position: absolute;
  inset-inline: 10px;
}

.zd-connection-title-row {
  top: 3px;
  display: flex;
  min-width: 0;
  align-items: flex-start;
  gap: 5px;
}

.zd-connection-title-row .zd-mobile-pill {
  min-height: 14px;
  gap: 3px;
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
  /* 保留原图标和间距占用的宽度，使长链换行及卡片高度不变。 */
  margin-right: 35px;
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

.zd-connection-meta > span:first-child:not(:last-child) {
  flex: 0 0 68%;
}

.zd-connection-process {
  padding-left: 6px;
  border-left: 1px solid var(--zd-divider);
  color: var(--zd-text);
  font-weight: 700;
}

.zd-connection-traffic {
  bottom: 4px;
  display: grid;
  min-width: 0;
  grid-template-columns: max-content max-content minmax(0, 1fr) max-content;
  align-items: center;
  gap: 6px;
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
  color: var(--zd-text-3);
}

.zd-connection-download {
  color: var(--zd-text-2);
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
  position: relative;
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
