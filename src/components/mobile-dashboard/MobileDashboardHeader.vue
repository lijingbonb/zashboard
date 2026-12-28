<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { ChevronRight, Sparkles } from '@lucide/vue'
import type { DashboardConnectionStatus } from './types'

defineProps<{
  status: DashboardConnectionStatus
  statusLabel: string
}>()

defineEmits<{
  openBackend: []
}>()
</script>

<template>
  <header class="flex min-h-11 items-center justify-between gap-3">
    <div class="flex min-w-0 items-center gap-3">
      <div
        class="zd-brand-mark grid size-10 shrink-0 place-items-center rounded-[14px]"
        aria-hidden="true"
      >
        <Sparkles class="size-[19px]" />
      </div>
      <div class="min-w-0">
        <p
          class="truncate text-[17px] leading-5 font-semibold tracking-[-0.025em] text-[var(--zd-text)]"
        >
          Zashboard
        </p>
        <p
          class="mt-0.5 text-[10px] leading-3 font-medium tracking-[0.15em] text-[var(--zd-text-3)] uppercase"
        >
          Mobile Console
        </p>
      </div>
    </div>

    <Button
      type="button"
      variant="glass"
      size="sm"
      class="zd-status-pill min-h-11 rounded-full px-3.5 text-[11.5px] font-semibold"
      :data-status="status"
      :aria-label="`后端状态：${statusLabel}，点击管理后端`"
      @click="$emit('openBackend')"
    >
      <span
        class="zd-status-dot size-2 rounded-full"
        aria-hidden="true"
      />
      <span>{{ statusLabel }}</span>
      <ChevronRight
        class="size-3.5 opacity-50"
        aria-hidden="true"
      />
    </Button>
  </header>
</template>
