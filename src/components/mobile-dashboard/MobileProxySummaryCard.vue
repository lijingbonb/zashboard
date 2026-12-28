<script setup lang="ts">
import { Button } from '@/components/ui/button'
import ProxyIcon from '@/components/proxies/ProxyIcon.vue'
import { mediumLatency, lowLatency } from '@/store/settings'
import { ChevronRight, ShieldCheck } from '@lucide/vue'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  groupName: string
  nodeName: string
  groupType: string
  latency: number
  chain: string[]
  icon: string
}>()

defineEmits<{
  openProxies: []
}>()

const iconFailed = ref(false)

watch(
  () => props.icon,
  () => {
    iconFailed.value = false
  },
)

const latencyTone = computed(() => {
  if (!props.latency || props.latency <= 0) return 'none'
  if (props.latency < lowLatency.value) return 'good'
  if (props.latency < mediumLatency.value) return 'medium'
  return 'high'
})

const chainLabel = computed(() => {
  if (props.chain.length > 1) return props.chain.join(' → ')
  return props.nodeName || '尚未选择节点'
})

const detailLabel = computed(() => {
  if (!props.groupName) return '点击进入代理页查看可用节点'
  if (props.chain.length > 1) return chainLabel.value
  return props.nodeName ? `→ ${props.nodeName}` : '尚未选择节点'
})
</script>

<template>
  <Button
    type="button"
    variant="glass"
    size="lg"
    class="zd-glass zd-card zd-proxy-card min-h-[94px] w-full justify-start rounded-[22px] px-4 py-3.5 text-left"
    :aria-label="groupName ? `当前代理组 ${groupName}，节点 ${chainLabel}` : '尚未发现代理组'"
    @click="$emit('openProxies')"
  >
    <span
      class="zd-proxy-icon grid size-11 shrink-0 place-items-center overflow-hidden rounded-[15px]"
    >
      <ProxyIcon
        v-if="icon && !iconFailed"
        :icon="icon"
        :size="25"
        :margin="0"
        fill="fill-[var(--zd-cyan)]"
      />
      <ShieldCheck
        v-else
        class="size-[21px] text-[var(--zd-cyan)]"
        aria-hidden="true"
      />
    </span>

    <span class="ml-3 flex min-w-0 flex-1 flex-col">
      <span class="flex min-w-0 items-center gap-2">
        <span class="text-[10px] font-semibold tracking-[0.07em] text-[var(--zd-text-3)]">
          {{ groupName ? '主策略组' : '代理状态' }}
        </span>
        <span
          v-if="groupType"
          class="zd-mini-badge max-w-[92px] truncate rounded-full px-1.5 py-0.5 text-[9px] leading-none font-semibold"
        >
          {{ groupType }}
        </span>
      </span>
      <span
        class="mt-1 truncate text-[14px] leading-5 font-semibold text-[var(--zd-text)]"
        :title="groupName"
      >
        {{ groupName || '尚未发现代理组' }}
      </span>
      <span
        class="mt-0.5 truncate text-[11px] leading-4 text-[var(--zd-text-2)]"
        :title="chainLabel"
      >
        {{ detailLabel }}
      </span>
    </span>

    <span class="ml-2 flex shrink-0 items-center gap-1">
      <span
        v-if="groupName"
        class="zd-latency-pill rounded-full px-2 py-1 text-[10px] leading-none font-semibold tabular-nums"
        :data-tone="latencyTone"
      >
        {{ latency > 0 ? `${latency} ms` : '未测速' }}
      </span>
      <ChevronRight
        class="size-4 text-[var(--zd-text-3)]"
        aria-hidden="true"
      />
    </span>
  </Button>
</template>
