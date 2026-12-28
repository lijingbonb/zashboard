<script setup lang="ts">
import { compactBytes } from '@/components/mobile-dashboard/format'
import { ArrowDown, ArrowUp } from '@lucide/vue'
import { prettyBytesHelper } from '@/helper/utils'

defineProps<{
  count: number
  downloadSpeed: number
  uploadSpeed: number
  downloadTotal: number
  uploadTotal: number
}>()

const speed = (value: number) =>
  `${prettyBytesHelper(Math.max(0, value), { maximumFractionDigits: 1 })}/s`
</script>

<template>
  <section class="zd-mobile-card zd-connections-summary">
    <div class="zd-connections-count">
      <strong>{{ count }}</strong>
      <span>活跃连接</span>
    </div>

    <div class="zd-connections-metrics">
      <div class="zd-connections-metric-head">
        <span aria-hidden="true" />
        <span>
          <ArrowDown aria-hidden="true" />
          下载
        </span>
        <span>
          <ArrowUp aria-hidden="true" />
          上传
        </span>
      </div>
      <div class="zd-connections-metric-row">
        <span>实时</span>
        <strong>{{ speed(downloadSpeed) }}</strong>
        <strong>{{ speed(uploadSpeed) }}</strong>
      </div>
      <div class="zd-connections-metric-row is-total">
        <span>本次累计</span>
        <strong>{{ compactBytes(downloadTotal) }}</strong>
        <strong>{{ compactBytes(uploadTotal) }}</strong>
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
  background:
    radial-gradient(circle at 92% 4%, rgba(102, 224, 255, 0.13), transparent 34%),
    var(--zd-glass-strong);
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
  gap: 3px;
}

.zd-connections-metric-head,
.zd-connections-metric-row {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(40px, 0.58fr) minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  column-gap: 8px;
}

.zd-connections-metric-head {
  color: var(--zd-text-3);
  font-size: 9.5px;
  line-height: 13px;
}

.zd-connections-metric-head > span:not(:first-child) {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
}

.zd-connections-metric-head svg {
  width: 11px;
  height: 11px;
  flex: 0 0 auto;
}

.zd-connections-metric-head > span:nth-child(2),
.zd-connections-metric-row > strong:nth-child(2) {
  color: var(--zd-cyan);
}

.zd-connections-metric-head > span:nth-child(3),
.zd-connections-metric-row > strong:nth-child(3) {
  color: var(--zd-violet);
}

.zd-connections-metric-row {
  min-height: 17px;
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 14px;
}

.zd-connections-metric-row.is-total {
  padding-top: 3px;
  border-top: 1px solid var(--zd-divider);
}

.zd-connections-metric-row strong {
  min-width: 0;
  overflow: hidden;
  color: var(--zd-text-2);
  font-size: 10.5px;
  font-weight: 560;
  font-variant-numeric: tabular-nums;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
