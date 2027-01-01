<template>
  <div class="charts-card base-container w-full p-4">
    <div class="grid grid-cols-2 gap-3">
      <div class="bg-base-200/30 flex min-w-0 flex-col gap-1.5 rounded-xl p-3">
        <div class="text-base-content/60 text-xs font-semibold tracking-wider uppercase">
          {{ $t('upload') }}
        </div>
        <div class="flex flex-wrap items-baseline gap-x-1">
          <span class="zd-speed-number">{{ ulSpeedParts.value }}</span>
          <span class="text-base-content/60 text-xs whitespace-nowrap">{{ ulSpeedParts.unit }}/s</span>
        </div>
        <div class="zd-traffic-chart mt-1 h-14">
          <SparklineChart
            :data="uploadSpeedHistory"
            :y-axis-floor="60000"
            :window-seconds="timeSaved"
            color="secondary"
            :name="t('upload')"
            :label-formatter="speedLabelFormatter"
            :tooltip-formatter="speedTooltipFormatter"
          />
        </div>
        <div class="text-base-content/50 text-xs">{{ $t('total') }} {{ ulTotalStr }}</div>
      </div>

      <div class="bg-base-200/30 flex min-w-0 flex-col gap-1.5 rounded-xl p-3">
        <div class="text-base-content/60 text-xs font-semibold tracking-wider uppercase">
          {{ $t('download') }}
        </div>
        <div class="flex flex-wrap items-baseline gap-x-1">
          <span class="zd-speed-number">{{ dlSpeedParts.value }}</span>
          <span class="text-base-content/60 text-xs whitespace-nowrap">{{ dlSpeedParts.unit }}/s</span>
        </div>
        <div class="zd-traffic-chart mt-1 h-14">
          <SparklineChart
            :data="downloadSpeedHistory"
            :y-axis-floor="60000"
            :window-seconds="timeSaved"
            :name="t('download')"
            :label-formatter="speedLabelFormatter"
            :tooltip-formatter="speedTooltipFormatter"
          />
        </div>
        <div class="text-base-content/50 text-xs">{{ $t('total') }} {{ dlTotalStr }}</div>
      </div>

      <div class="bg-base-200/30 col-span-2 flex min-w-0 flex-col gap-1.5 rounded-xl p-3">
        <div class="text-base-content/60 text-xs font-semibold tracking-wider uppercase">
          {{ $t('connections') }}
        </div>
        <div class="zd-speed-number">
          {{ connectionCount }}
        </div>
        <div class="zd-traffic-chart mt-1 h-14">
          <SparklineChart
            :data="connectionsHistory"
            :y-axis-floor="10"
            :window-seconds="timeSaved"
            :name="t('connections')"
            :label-formatter="connLabelFormatter"
            :tooltip-formatter="connTooltipFormatter"
          />
        </div>
        <div class="text-base-content/50 flex items-center justify-between gap-2 text-xs">
          <span>{{ $t('memoryUsage') }} {{ memoryStr }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { activeConnections, downloadTotal, uploadTotal } from '@/assembly/connections'
import {
  connectionsHistory,
  downloadSpeed,
  downloadSpeedHistory,
  memory,
  timeSaved,
  uploadSpeed,
  uploadSpeedHistory,
} from '@/assembly/overview'
import SparklineChart from '@/components/charts/SparklineChart.vue'
import {
  formatHistoryTooltipParam,
  formatTimeSeriesTooltipParam,
} from '@/components/charts/chart-tooltip'
import type { ChartTooltipParam } from '@/components/charts/chart-types'
import { prettyBytesHelper } from '@/helper/utils'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const splitBytes = (bytes: number) => {
  const str = prettyBytesHelper(bytes, { binary: false })
  const match = str.match(/^([\d.]+)\s*(.*)$/)
  return match ? { value: match[1], unit: match[2] } : { value: str, unit: '' }
}

const ulSpeedParts = computed(() => splitBytes(uploadSpeed.value))
const dlSpeedParts = computed(() => splitBytes(downloadSpeed.value))
const ulTotalStr = computed(() => prettyBytesHelper(uploadTotal.value))
const dlTotalStr = computed(() => prettyBytesHelper(downloadTotal.value))
const connectionCount = computed(() => activeConnections.value.length)
const memoryStr = computed(() => prettyBytesHelper(memory.value, { binary: true }))

const speedLabelFormatter = (value: number) => {
  return `${prettyBytesHelper(value, { maximumFractionDigits: 0, binary: false })}/s`
}

const speedTooltipFormatter = (value: ChartTooltipParam[]) => {
  return value
    .map((item) => formatHistoryTooltipParam(item, { binary: false, suffix: '/s' }))
    .join('')
}

const connLabelFormatter = (value: number) => {
  return `${value}`
}

const connTooltipFormatter = (value: ChartTooltipParam[]) => {
  return value.map((item) => formatTimeSeriesTooltipParam(item, String)).join('\n')
}
</script>
