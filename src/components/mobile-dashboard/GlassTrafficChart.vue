<script setup lang="ts">
import type { HistoryPoint } from '@/assembly/overview'
import { echarts, useEChart, type EChartOption } from '@/composables/use-echart'
import { themeColorScheme } from '@/helper/theme'
import { prettyBytesHelper } from '@/helper/utils'
import { uiStyle } from '@/store/settings'
import { computed, ref } from 'vue'
import { formatAxisRate } from './format'

const props = defineProps<{
  downloadHistory: HistoryPoint[]
  uploadHistory: HistoryPoint[]
}>()

const chartRef = ref<HTMLElement>()

// Canvas needs resolved colors. Read them only on mount or palette changes, not on traffic ticks.
const palette = computed(() => {
  void themeColorScheme.value
  void uiStyle.value
  if (!chartRef.value) return
  const style = getComputedStyle(chartRef.value)
  const color = (token: string) => style.getPropertyValue(token).trim()
  return {
    download: color('--zd-cyan'),
    upload: color('--zd-violet'),
    grid: color('--zd-border'),
    surface: color('--zd-glass'),
    text: color('--zd-text'),
    label: color('--zd-text-2'),
  }
})

const toSeriesData = (points: HistoryPoint[]) =>
  points
    .filter(
      (point) =>
        Number.isFinite(point.value?.[0]) &&
        Number.isFinite(point.value?.[1]) &&
        point.value[1] >= 0,
    )
    .map((point) => point.value)

const options = computed<EChartOption>(() => {
  if (!palette.value) return {}
  const { download: downloadColor, upload: uploadColor, grid: gridColor } = palette.value
  const downloadData = toSeriesData(props.downloadHistory)
  const uploadData = toSeriesData(props.uploadHistory)

  return {
    color: [downloadColor, uploadColor],
    animation: true,
    animationDuration: 300,
    animationDurationUpdate: 0,
    grid: {
      left: 38,
      right: 3,
      top: 8,
      bottom: 2,
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: palette.value.surface,
      borderColor: gridColor,
      shadowColor: 'rgba(0, 0, 0, 0.05)',
      borderWidth: 1,
      padding: [8, 10],
      textStyle: {
        color: palette.value.text,
        fontSize: 11,
      },
      axisPointer: {
        type: 'line',
        lineStyle: {
          color: uploadColor,
          width: 1,
        },
      },
      valueFormatter: (value: unknown) =>
        `${prettyBytesHelper(Number(value), { maximumFractionDigits: 1 })}/s`,
    },
    xAxis: {
      type: 'time',
      boundaryGap: false,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { show: false },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitNumber: 2,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: palette.value.label,
        fontSize: 9,
        margin: 8,
        formatter: (value: number) => formatAxisRate(value),
      },
      splitLine: {
        lineStyle: {
          color: gridColor,
          type: 'dashed',
        },
      },
    },
    series: [
      {
        name: '下载',
        type: 'line',
        data: downloadData,
        smooth: 0.38,
        showSymbol: false,
        symbol: 'none',
        lineStyle: {
          width: 2,
          color: downloadColor,
          cap: 'round',
          join: 'round',
        },
        areaStyle: {
          color: echarts.color.modifyAlpha(downloadColor, 0.12),
        },
        emphasis: {
          focus: 'none',
        },
      },
      {
        name: '上传',
        type: 'line',
        data: uploadData,
        smooth: 0.38,
        showSymbol: false,
        symbol: 'none',
        lineStyle: {
          width: 2,
          color: uploadColor,
          cap: 'round',
          join: 'round',
        },
        areaStyle: {
          color: echarts.color.modifyAlpha(uploadColor, 0.08),
        },
        emphasis: {
          focus: 'none',
        },
      },
    ],
  }
})

useEChart(chartRef, options)
</script>

<template>
  <div
    ref="chartRef"
    class="zd-traffic-chart h-[88px] w-full"
    role="img"
    aria-label="最近 60 秒上传和下载速率曲线"
  />
</template>
