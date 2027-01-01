<script setup lang="ts">
import MobileCopyButton from '@/components/mobile-app/MobileCopyButton.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { getLogDetailFields } from '@/components/mobile-logs/logs'
import type { LogWithSeq } from '@/types'
import { ScrollText } from '@lucide/vue'
import { computed } from 'vue'

const props = defineProps<{
  log: LogWithSeq | null
}>()

const open = defineModel<boolean>('open', { default: false })

const fields = computed(() => (props.log ? getLogDetailFields(props.log) : []))
const raw = computed(() => props.log?.payload ?? '')
const headline = computed(
  () =>
    fields.value.find((field) => field.label === '域名 / IP')?.value ||
    fields.value.find((field) => field.label === '目标地址')?.value ||
    '日志详情',
)
const levelLabel = computed(() => (props.log?.type ? String(props.log.type).toUpperCase() : '—'))
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="日志详情"
    description="完整字段与原始日志，可逐项复制"
  >
    <div
      v-if="log"
      class="zd-log-detail"
    >
      <div class="zd-log-detail-hero">
        <span class="zd-log-detail-icon">
          <ScrollText class="size-5" />
        </span>
        <div class="min-w-0">
          <p class="zd-log-detail-host">{{ headline }}</p>
          <p class="zd-log-detail-sub">
            #{{ String(log.seq).padStart(3, '0') }} · {{ levelLabel }} · {{ log.time }}
          </p>
        </div>
      </div>

      <section
        v-if="fields.length"
        class="zd-log-detail-section"
      >
        <h3>解析字段</h3>
        <div class="zd-log-detail-list">
          <div
            v-for="field in fields"
            :key="field.label"
            class="zd-log-detail-row"
          >
            <span class="zd-log-detail-label">{{ field.label }}</span>
            <span class="zd-log-detail-value">{{ field.value }}</span>
            <MobileCopyButton
              icon-only
              :text="field.value"
              :label="field.label"
              :aria-label="`复制${field.label}`"
            />
          </div>
        </div>
      </section>

      <section class="zd-log-detail-section">
        <h3>原始日志</h3>
        <pre class="zd-log-detail-raw">{{ raw }}</pre>
      </section>

      <MobileCopyButton
        block
        :text="raw"
        label="复制原始日志"
        copied-label="原始日志已复制"
      />
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-log-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zd-log-detail-hero {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
  padding: 12px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-log-detail-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: var(--zinc-control);
  color: var(--zd-cyan);
  background: var(--zd-glass);
}

.zd-log-detail-host {
  overflow: hidden;
  margin: 0;
  color: var(--zd-text);
  font-size: 13.5px;
  line-height: 19px;
  font-weight: 610;
  overflow-wrap: anywhere;
}

.zd-log-detail-sub {
  overflow: hidden;
  margin: 2px 0 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-log-detail-section h3 {
  margin: 0 0 7px 2px;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 16px;
  font-weight: 600;
}

.zd-log-detail-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-inset);
}

.zd-log-detail-row {
  display: grid;
  grid-template-columns: minmax(64px, 0.55fr) minmax(0, 1fr) 26px;
  align-items: center;
  gap: 8px;
  padding: 9px 10px 9px 12px;
  border-top: 1px solid var(--zd-divider);
  font-size: 12px;
  line-height: 18px;
}

.zd-log-detail-row:first-child {
  border-top: 0;
}

.zd-log-detail-label {
  color: var(--zd-text-3);
}

.zd-log-detail-value {
  min-width: 0;
  color: var(--zd-text);
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
}

.zd-log-detail-raw {
  max-height: 260px;
  margin: 0;
  padding: 12px;
  overflow: auto;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  color: var(--zd-text-2);
  background: var(--zd-inset);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 10.5px;
  line-height: 17px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
}
</style>
