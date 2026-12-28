<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { ChevronRight } from '@lucide/vue'
import { compactBytes, compactBytesShort } from './format'

defineProps<{
  todayReady: boolean
  todayDownload: number
  todayUpload: number
  todayTotal: number
  totalTraffic: number
  activeConnections: number
}>()

defineEmits<{
  openConnections: []
}>()
</script>

<template>
  <section
    class="zd-glass zd-card rounded-[22px] px-1 py-3"
    aria-label="流量与连接统计"
  >
    <div class="grid grid-cols-3">
      <div class="zd-metric min-w-0 px-3">
        <p
          class="flex items-center gap-1 text-[10px] leading-4 font-medium text-[var(--zd-text-3)]"
        >
          <span>今日流量</span>
          <span class="rounded-full bg-[rgba(137,165,255,0.09)] px-1 text-[8px] leading-3">
            本机
          </span>
        </p>
        <p
          class="mt-1 truncate text-[17px] leading-6 font-semibold tracking-[-0.02em] text-[var(--zd-text)] tabular-nums"
          :title="todayReady ? '本机按核心累计计数实时统计' : '本机尚未记录'"
        >
          {{ todayReady ? compactBytes(todayTotal) : '—' }}
        </p>
        <p
          v-if="todayReady"
          class="mt-0.5 truncate text-[9.5px] leading-3.5 font-medium text-[var(--zd-text-3)] tabular-nums"
        >
          ↓ {{ compactBytesShort(todayDownload) }} · ↑ {{ compactBytesShort(todayUpload) }}
        </p>
        <p
          v-else
          class="mt-0.5 truncate text-[9.5px] leading-3.5 text-[var(--zd-text-3)]"
        >
          本机尚未记录
        </p>
      </div>

      <div class="zd-metric min-w-0 border-l border-[var(--zd-border)] px-3">
        <p class="text-[10px] leading-4 font-medium text-[var(--zd-text-3)]">核心累计</p>
        <p
          class="mt-1 truncate text-[17px] leading-6 font-semibold tracking-[-0.02em] text-[var(--zd-text)] tabular-nums"
          title="核心连接累计计数器，核心重启后可能归零"
        >
          {{ compactBytes(totalTraffic) }}
        </p>
        <p class="mt-0.5 truncate text-[9.5px] leading-3.5 text-[var(--zd-text-3)]">本次运行累计</p>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="zd-metric zd-metric-button min-h-14 min-w-0 justify-start rounded-none border-0 border-l border-[var(--zd-border)] px-3 text-left"
        aria-label="查看活跃连接"
        @click="$emit('openConnections')"
      >
        <span class="flex min-w-0 flex-1 flex-col items-start">
          <span class="text-[10px] leading-4 font-medium text-[var(--zd-text-3)]">活跃连接</span>
          <span
            class="mt-1 text-[17px] leading-6 font-semibold tracking-[-0.02em] text-[var(--zd-text)] tabular-nums"
          >
            {{ activeConnections }}
          </span>
          <span
            class="mt-0.5 flex items-center gap-0.5 text-[9.5px] leading-3.5 text-[var(--zd-text-3)]"
          >
            实时连接
            <ChevronRight
              class="size-2.5"
              aria-hidden="true"
            />
          </span>
        </span>
      </Button>
    </div>
  </section>
</template>
