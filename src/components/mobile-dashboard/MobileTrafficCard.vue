<script setup lang="ts">
import type { HistoryPoint } from '@/assembly/overview'
import { ArrowDown, ArrowUp } from '@lucide/vue'
import { computed } from 'vue'
import { splitSpeed } from './format'
import GlassTrafficChart from './GlassTrafficChart.vue'

const props = defineProps<{
  downloadSpeed: number
  uploadSpeed: number
  downloadHistory: HistoryPoint[]
  uploadHistory: HistoryPoint[]
  connected: boolean
}>()

const download = computed(() => splitSpeed(props.downloadSpeed))
const upload = computed(() => splitSpeed(props.uploadSpeed))
</script>

<template>
  <section
    class="zd-glass zd-card rounded-[22px] px-4 pt-3.5 pb-2.5"
    aria-label="实时流量"
  >
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <span
          class="zd-live-dot size-1.5 rounded-full"
          :class="connected ? 'is-live' : 'is-idle'"
          aria-hidden="true"
        />
        <h2 class="text-[13.5px] leading-5 font-semibold text-[var(--zd-text)]">实时流量</h2>
      </div>
      <span class="text-[10.5px] font-medium text-[var(--zd-text-3)]">
        {{ connected ? '最近 60 秒' : '等待实时数据' }}
      </span>
    </div>

    <div class="mt-3 grid grid-cols-2 gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 text-[11px] font-medium text-[var(--zd-cyan)]">
          <span class="zd-speed-icon grid size-5 place-items-center rounded-full">
            <ArrowDown
              class="size-3"
              aria-hidden="true"
            />
          </span>
          <span>下载</span>
        </div>
        <div class="mt-1 flex min-w-0 items-baseline gap-1 whitespace-nowrap">
          <span class="zd-speed-number text-[var(--zd-text)]">{{ download.value }}</span>
          <span class="text-[10.5px] font-medium text-[var(--zd-text-3)]">{{ download.unit }}</span>
        </div>
      </div>

      <div class="min-w-0">
        <div class="flex items-center gap-1.5 text-[11px] font-medium text-[var(--zd-violet)]">
          <span class="zd-speed-icon grid size-5 place-items-center rounded-full">
            <ArrowUp
              class="size-3"
              aria-hidden="true"
            />
          </span>
          <span>上传</span>
        </div>
        <div class="mt-1 flex min-w-0 items-baseline gap-1 whitespace-nowrap">
          <span class="zd-speed-number text-[var(--zd-text)]">{{ upload.value }}</span>
          <span class="text-[10.5px] font-medium text-[var(--zd-text-3)]">{{ upload.unit }}</span>
        </div>
      </div>
    </div>

    <GlassTrafficChart
      class="mt-0.5"
      :download-history="downloadHistory"
      :upload-history="uploadHistory"
    />
  </section>
</template>
