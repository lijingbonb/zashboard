import { themeColorScheme, type ThemeColorScheme } from '@/helper/theme'
import { emoji, font } from '@/store/settings'
import { useElementSize } from '@vueuse/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { debounce } from 'lodash'
import type { ComputedRef, Ref } from 'vue'
import { nextTick, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

export type EChart = echarts.ECharts
export type EChartOption = echarts.EChartsCoreOption

type ChartElementRef = Ref<HTMLElement | null | undefined>

export interface ChartTheme {
  seriesPrimary: string
  seriesPrimaryMuted: string
  seriesSecondary: string
  seriesSecondaryMuted: string
  grid: string
  border: string
  textMuted: string
  text: string
  surface: string
}

const CHART_COLOR_SCHEMES: Record<ThemeColorScheme, ChartTheme> = {
  light: {
    seriesPrimary: 'rgba(29, 29, 31, 0.6)',
    seriesPrimaryMuted: 'rgba(29, 29, 31, 0.3)',
    seriesSecondary: 'rgba(81, 104, 139, 0.75)',
    seriesSecondaryMuted: 'rgba(71, 85, 105, 0.28)',
    grid: 'rgba(29, 29, 31, 0.1)',
    border: 'rgba(29, 29, 31, 0.3)',
    textMuted: 'rgba(29, 29, 31, 0.6)',
    text: '#1d1d1f',
    surface: 'rgba(255, 255, 255, 0.7)',
  },
  dark: {
    seriesPrimary: 'rgba(245, 245, 247, 0.6)',
    seriesPrimaryMuted: 'rgba(245, 245, 247, 0.3)',
    seriesSecondary: 'rgba(148, 163, 184, 0.78)',
    seriesSecondaryMuted: 'rgba(148, 163, 184, 0.32)',
    grid: 'rgba(245, 245, 247, 0.1)',
    border: 'rgba(245, 245, 247, 0.3)',
    textMuted: 'rgba(245, 245, 247, 0.6)',
    text: '#f5f5f7',
    surface: 'rgba(29, 29, 31, 0.7)',
  },
}

export const useChartTheme = (chartRef: ChartElementRef) => {
  const colors = reactive<ChartTheme>({ ...CHART_COLOR_SCHEMES[themeColorScheme.value] })
  const fontFamily = ref('')

  const updateFont = () => {
    if (!chartRef.value) return
    fontFamily.value = getComputedStyle(chartRef.value).fontFamily
  }

  onMounted(updateFont)
  watch(themeColorScheme, (scheme) => Object.assign(colors, CHART_COLOR_SCHEMES[scheme]), {
    flush: 'post',
  })
  watch([font, emoji], () => nextTick(updateFont))

  return { colors, fontFamily }
}

export const useEChart = (chartRef: ChartElementRef, options: ComputedRef<EChartOption>) => {
  const chart = shallowRef<EChart>()
  const { width, height } = useElementSize(chartRef)
  let touchTarget: HTMLElement | null = null

  const render = () => chart.value?.setOption(options.value)
  const resize = debounce(() => chart.value?.resize(), 100)

  const hideTooltip = () => {
    chart.value?.dispatchAction({ type: 'hideTip' })
  }

  watch(options, render)
  watch([width, height], resize)

  onMounted(() => {
    if (!chartRef.value) return

    chart.value = echarts.init(chartRef.value)
    touchTarget = chartRef.value
    touchTarget.addEventListener('touchend', hideTooltip)
    render()
  })

  onUnmounted(() => {
    resize.cancel()
    touchTarget?.removeEventListener('touchend', hideTooltip)
    chart.value?.dispose()
    chart.value = undefined
  })
}

export { echarts }
