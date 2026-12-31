<script setup lang="ts">
import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'
import { computed } from 'vue'
import { getLogConnection, getLogHost } from './logs'

type LogTone = 'good' | 'violet' | 'info' | 'medium' | 'high'

const props = defineProps<{
  log: LogWithSeq
  nested?: boolean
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

const connection = computed(() => getLogConnection(props.log))
const host = computed(() => (props.nested ? getLogHost(props.log) : ''))
const body = computed(() => {
  const text = connection.value?.details ?? (props.log.payload || '—')
  // Only omit a verbatim title. Keep ports, rules and policy chains intact.
  return host.value && text.trim().toLowerCase() === host.value ? '' : text
})
</script>

<template>
  <article
    class="zd-log-row"
    :class="{ 'is-nested': nested }"
    :data-tone="levelMeta.tone"
  >
    <div
      v-if="nested"
      class="zd-log-title"
    >
      <strong>{{ host || '其他日志' }}</strong>
      <span class="zd-log-time zd-mobile-numeric">{{ log.time }}</span>
    </div>
    <header class="zd-log-row-head">
      <div class="zd-log-row-tags">
        <span class="zd-log-seq zd-mobile-numeric">{{ seqLabel }}</span>
        <span
          class="zd-mobile-pill"
          :data-tone="levelMeta.tone"
        >
          {{ levelMeta.label }}
        </span>
        <template v-if="connection">
          <span class="zd-log-source zd-mobile-numeric">
            <span
              class="zd-log-source-text"
              :class="{ 'zd-log-process': connection.isProcess }"
              :title="connection.source"
            >
              {{ connection.source }}
            </span>
            <span v-if="connection.port">:{{ connection.port }}</span>
          </span>
          <span class="zd-log-network">{{ connection.network }}</span>
        </template>
      </div>
      <span
        v-if="!nested"
        class="zd-log-time zd-mobile-numeric"
      >
        {{ log.time }}
      </span>
    </header>

    <p
      v-if="body"
      class="zd-log-payload"
      :class="{ 'is-empty': !log.payload }"
    >
      {{ body }}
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
  font-size: 12.5px;
  line-height: 15px;
  white-space: nowrap;
}

.zd-log-row-tags {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}

.zd-log-row-tags .zd-mobile-pill {
  min-height: 20px;
  padding-inline: 6px;
  font-size: inherit;
  font-weight: inherit;
}

.zd-log-seq {
  color: var(--zd-text-3);
  font-size: 12px;
}

.zd-log-source {
  display: inline-flex;
  min-width: 0;
}

/* Only the process name or address scrolls; the protocol and time stay visible. */
.zd-log-source-text {
  min-width: 0;
  overflow-x: auto;
  text-overflow: ellipsis;
  scrollbar-width: none;
}

.zd-log-process {
  font-size: 13.5px;
}

.zd-log-network {
  color: var(--zd-text-2);
}

.zd-log-time {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}

.zd-log-payload {
  margin: 3px 0 0;
  color: var(--zd-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 13.5px;
  line-height: 17px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.zd-log-payload.is-empty {
  color: var(--zd-text-3);
}

.zd-log-row.is-nested {
  padding: 10px 10px 12px;
  border: 0;
  background: var(--zd-inset);
  box-shadow: none;
  font-weight: 600;
}

.zd-log-title {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--zd-divider);
  font-size: 11.5px;
  line-height: 18px;
}

.zd-log-title strong {
  min-width: 0;
  color: var(--zd-text);
  font-size: 13.5px;
  overflow-wrap: anywhere;
}

.is-nested .zd-log-row-head {
  flex-wrap: wrap;
  gap: 4px 8px;
  font-size: 11.5px;
  line-height: 16px;
}

.is-nested .zd-log-row-tags {
  flex-wrap: wrap;
}

.is-nested .zd-log-source {
  flex: 1 1 0;
}

.is-nested .zd-log-process {
  font-size: 12px;
}

.is-nested .zd-mobile-pill {
  background: var(--zd-glass);
}

.is-nested .zd-log-payload {
  margin-top: 6px;
  font-family: inherit;
  font-size: 13px;
  line-height: 19px;
  font-weight: 500;
}
</style>
