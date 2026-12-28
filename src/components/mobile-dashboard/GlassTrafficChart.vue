<script setup lang="ts">
import type { HistoryPoint } from '@/assembly/overview'
import { echarts, useChartTheme, useEChart, type EChartOption } from '@/composables/use-echart'
import { themeColorScheme } from '@/helper/theme'
import { prettyBytesHelper } from '@/helper/utils'
import { computed, ref } from 'vue'
import { formatAxisRate } from './format'

const props = defineProps<{
  downloadHistory: HistoryPoint[]
  uploadHistory: HistoryPoint[]
}>()

const chartRef = ref<HTMLElement>()
const { colors } = useChartTheme(chartRef)

const seriesFill = (color: string, opacity: number) =>
  new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: echarts.color.modifyAlpha(color, opacity) },
    { offset: 0.72, color: echarts.color.modifyAlpha(color, opacity * 0.15) },
    { offset: 1, color: echarts.color.modifyAlpha(color, 0) },
  ])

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
  const downloadData = toSeriesData(props.downloadHistory)
  const uploadData = toSeriesData(props.uploadHistory)
  const light = themeColorScheme.value === 'light'
  const downloadColor = light ? '#00789c' : '#66e0ff'
  const uploadColor = light ? '#7044cb' : '#9b82ff'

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
      backgroundColor: light ? 'rgba(255, 255, 255, 0.96)' : 'rgba(8, 13, 27, 0.94)',
      borderColor: colors.grid,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: {
        color: colors.text,
        fontSize: 11,
      },
      axisPointer: {
        type: 'line',
        lineStyle: {
          color: colors.border,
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
        color: colors.textMuted,
        fontSize: 9,
        margin: 8,
        formatter: (value: number) => formatAxisRate(value),
      },
      splitLine: {
        lineStyle: {
          color: colors.grid,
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
          color: seriesFill(downloadColor, 0.28),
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
          color: seriesFill(uploadColor, 0.2),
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
    data-page-swipe-ignore
    role="img"
    aria-label="最近 60 秒上传和下载速率曲线"
  />
</template>
