<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Gauge, RefreshCw, ScrollText, Server } from '@lucide/vue'

defineProps<{
  latencyTestEnabled: boolean
  testing: boolean
  refreshing: boolean
}>()

defineEmits<{
  latencyTest: []
  openLogs: []
  openBackend: []
  refresh: []
}>()
</script>

<template>
  <section
    class="zd-glass zd-card rounded-[22px] px-2.5 py-3"
    aria-label="快捷入口"
  >
    <div class="flex items-center justify-between px-1.5">
      <h2 class="text-[12px] leading-4 font-semibold text-[var(--zd-text)]">快捷入口</h2>
      <span class="text-[10px] font-medium text-[var(--zd-text-3)]">常用操作</span>
    </div>

    <div class="mt-2 grid grid-cols-4 gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="zd-quick-action h-auto min-h-[68px] min-w-0 flex-col gap-1.5 rounded-2xl px-1 py-1.5 text-[11px] leading-4 font-medium"
        :disabled="testing || !latencyTestEnabled"
        @click="$emit('latencyTest')"
      >
        <span
          class="zd-quick-icon"
          data-tone="cyan"
        >
          <Gauge
            class="size-[18px]"
            :class="{ 'zd-spin': testing }"
            aria-hidden="true"
          />
        </span>
        <span>{{ testing ? '测速中' : '全量测速' }}</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="zd-quick-action h-auto min-h-[68px] min-w-0 flex-col gap-1.5 rounded-2xl px-1 py-1.5 text-[11px] leading-4 font-medium"
        @click="$emit('openLogs')"
      >
        <span
          class="zd-quick-icon"
          data-tone="violet"
        >
          <ScrollText
            class="size-[18px]"
            aria-hidden="true"
          />
        </span>
        <span>实时日志</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="zd-quick-action h-auto min-h-[68px] min-w-0 flex-col gap-1.5 rounded-2xl px-1 py-1.5 text-[11px] leading-4 font-medium"
        @click="$emit('openBackend')"
      >
        <span
          class="zd-quick-icon"
          data-tone="blue"
        >
          <Server
            class="size-[18px]"
            aria-hidden="true"
          />
        </span>
        <span>后端管理</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="zd-quick-action h-auto min-h-[68px] min-w-0 flex-col gap-1.5 rounded-2xl px-1 py-1.5 text-[11px] leading-4 font-medium"
        :disabled="refreshing"
        @click="$emit('refresh')"
      >
        <span
          class="zd-quick-icon"
          data-tone="green"
        >
          <RefreshCw
            class="size-[18px]"
            :class="{ 'zd-spin': refreshing }"
            aria-hidden="true"
          />
        </span>
        <span>{{ refreshing ? '刷新中' : '刷新数据' }}</span>
      </Button>
    </div>
  </section>
</template>
