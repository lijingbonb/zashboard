<script setup lang="ts">
import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'
import { computed } from 'vue'

type LogTone = 'good' | 'violet' | 'info' | 'medium' | 'high'

const props = defineProps<{
  log: LogWithSeq
}>()

const levelMeta = computed<{ label: string; tone?: LogTone }>(() => {
  switch (props.log.type) {
    case LOG_LEVEL.Trace:
      return { label: 'TRACE', tone: 'good' }
    case LOG_LEVEL.Debug:
      return { label: 'DEBUG', tone: 'violet' }
    case LOG_LEVEL.Info:
      return { label: 'INFO', tone: 'info' }
    case LOG_LEVEL.Warning:
    case 'warn':
      return { label: 'WARN', tone: 'medium' }
    case LOG_LEVEL.Error:
      return { label: 'ERROR', tone: 'high' }
    case LOG_LEVEL.Fatal:
      return { label: 'FATAL', tone: 'high' }
    case LOG_LEVEL.Panic:
      return { label: 'PANIC', tone: 'high' }
    case LOG_LEVEL.Silent:
      return { label: 'SILENT' }
    default:
      return { label: props.log.type ? props.log.type.toUpperCase() : '—' }
  }
})
const seqLabel = computed(() => `#${String(props.log.seq).padStart(3, '0')}`)
</script>

<template>
  <article
    class="zd-log-row"
    :data-tone="levelMeta.tone"
  >
    <header class="zd-log-row-head">
      <div class="zd-log-row-tags">
        <span class="zd-log-seq zd-mobile-numeric">{{ seqLabel }}</span>
        <span
          class="zd-mobile-pill"
          :data-tone="levelMeta.tone"
        >
          {{ levelMeta.label }}
        </span>
      </div>
      <span class="zd-log-time zd-mobile-numeric">{{ log.time }}</span>
    </header>

    <p
      class="zd-log-payload"
      :class="{ 'is-empty': !log.payload }"
    >
      {{ log.payload || '—' }}
    </p>
  </article>
</template>

<style scoped>
.zd-log-row {
  min-width: 0;
  padding: 7px 10px 8px;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-glass);
  box-shadow: var(--zd-shadow-sm);
  font-weight: 700;
}

.zd-log-row[data-tone='high'] {
  border-inline-start-color: var(--zd-danger);
}

.zd-log-row[data-tone='medium'] {
  border-inline-start-color: var(--zd-border-strong);
}

.zd-log-row-head {
  display: flex;
  min-width: 0;
  min-height: 20px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.zd-log-row-tags {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
}

.zd-log-row-tags .zd-mobile-pill {
  min-height: 20px;
  padding-inline: 6px;
  font-weight: inherit;
}

.zd-log-seq {
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 15px;
}

.zd-log-time {
  flex: 0 0 auto;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-log-payload {
  margin: 3px 0 0;
  color: var(--zd-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 11.5px;
  line-height: 17px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.zd-log-payload.is-empty {
  color: var(--zd-text-3);
}
</style>
