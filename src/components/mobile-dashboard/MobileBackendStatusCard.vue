<script setup lang="ts">
import { Server } from '@lucide/vue'
import { ref, watch } from 'vue'
import type { DashboardConnectionStatus } from './types'

const props = defineProps<{
  backendName: string
  coreName: string
  coreLogo: string
  version: string
  modeLabel: string
  backendTypeLabel: string
  status: DashboardConnectionStatus
  latency: number | null
}>()

const logoFailed = ref(false)

watch(
  () => props.coreLogo,
  () => {
    logoFailed.value = false
  },
)
</script>

<template>
  <section
    class="zd-glass zd-card rounded-[22px] px-4 py-3.5"
    aria-label="核心状态"
  >
    <div class="flex items-center gap-3">
      <div
        class="zd-core-logo grid size-10 shrink-0 place-items-center overflow-hidden rounded-[13px]"
      >
        <img
          v-if="coreLogo && !logoFailed"
          :src="coreLogo"
          alt=""
          class="size-full object-cover"
          @error="logoFailed = true"
        />
        <Server
          v-else
          class="size-[19px] text-[var(--zd-cyan)]"
          aria-hidden="true"
        />
      </div>

      <div class="min-w-0 flex-1">
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="text-[10px] font-semibold tracking-[0.08em] text-[var(--zd-text-3)]">
            核心状态
          </span>
          <span
            v-if="backendTypeLabel"
            class="zd-mini-badge shrink-0 rounded-full px-1.5 py-0.5 text-[9px] leading-none font-semibold"
          >
            {{ backendTypeLabel }}
          </span>
        </div>
        <p class="mt-1 truncate text-[14.5px] leading-5 font-semibold text-[var(--zd-text)]">
          {{ backendName }}
        </p>
        <p class="mt-0.5 truncate text-[11px] leading-4 text-[var(--zd-text-2)]">
          {{ coreName }}<span v-if="version"> · {{ version }}</span>
        </p>
      </div>

      <div class="max-w-[92px] shrink-0 text-right">
        <p
          v-if="latency !== null"
          class="text-[12px] leading-4 font-semibold text-[var(--zd-text)]"
        >
          {{ latency }} ms
        </p>
        <p
          v-else
          class="text-[11px] leading-4 font-medium text-[var(--zd-text-2)]"
        >
          {{ status === 'failed' ? '状态不可用' : status === 'probing' ? '正在探测' : '等待配置' }}
        </p>
        <p
          v-if="modeLabel"
          class="mt-1 truncate text-[10.5px] leading-4 text-[var(--zd-text-3)]"
        >
          模式 · {{ modeLabel }}
        </p>
      </div>
    </div>
  </section>
</template>
