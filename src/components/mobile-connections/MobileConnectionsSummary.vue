<script setup lang="ts">
import { prettyBytesHelper } from '@/helper/utils'

defineProps<{
  count: number
  downloadSpeed: number
  uploadSpeed: number
  downloadTotal: number
  uploadTotal: number
}>()

const bytes = (value: number) => prettyBytesHelper(Math.max(0, value), { maximumFractionDigits: 1 })
</script>

<template>
  <section class="zd-mobile-card zd-connections-summary">
    <div class="zd-connections-count">
      <strong>{{ count }}</strong>
      <span>活跃连接</span>
    </div>

    <div class="zd-connections-metrics">
      <div class="zd-connections-metric-row">
        <span>下载</span>
        <strong>{{ bytes(downloadTotal) }}</strong>
        <span class="zd-connections-speed">· 实时 {{ bytes(downloadSpeed) }}/s</span>
      </div>
      <div class="zd-connections-metric-row">
        <span>上传</span>
        <strong>{{ bytes(uploadTotal) }}</strong>
        <span class="zd-connections-speed">· 实时 {{ bytes(uploadSpeed) }}/s</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.zd-connections-summary {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: var(--zd-glass);
}

.zd-connections-count {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
}

.zd-connections-count strong {
  color: var(--zd-text);
  font-size: 25px;
  line-height: 28px;
  font-weight: 500;
  letter-spacing: -0.045em;
  font-variant-numeric: tabular-nums;
}

.zd-connections-count span {
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 13px;
}

.zd-connections-metrics {
  display: grid;
  min-width: 0;
  gap: 6px;
}

.zd-connections-metric-row {
  display: flex;
  min-width: 0;
  min-height: 24px;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 6px;
  color: var(--zd-text);
  font-size: 12px;
  font-weight: 550;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.zd-connections-metric-row strong {
  font-size: 14px;
  font-weight: 650;
}

.zd-connections-speed {
  color: var(--zd-text-2);
  font-size: 11.5px;
  font-weight: 500;
}
</style>
