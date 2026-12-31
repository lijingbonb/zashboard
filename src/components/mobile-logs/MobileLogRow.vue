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

const connection = computed(() => {
  const { payload } = props.log
  const match = payload.match(
    /^\[(TCP|UDP)\]\s+((?:\d{1,3}\.){3}\d{1,3}|\[[^\]]+\])(?:\s+\([^)]+\)\s*)?:(\d{1,5})(?=[\s(]|$)/i,
  )
  if (!match) {
    // Internal connections can start with just a process, e.g. "[TCP] mihomo --> …".
    const direct = payload.match(/^\[(TCP|UDP)\]\s+([\w.-]+)\s+-->\s*(\S[\s\S]*)$/i)
    if (!direct) return
    const [, network, source, details] = direct
    return { network, source, details }
  }
  const [prefix, network, ip, port] = match

  // Only lift a process immediately before the arrow. Parentheses in the
  // destination or rule belong to the original message.
  const process = payload.slice(prefix.length).match(/^\s*\(([^()]+)\)\s*-->\s*(\S[\s\S]*)$/)
  const name = process?.[1].replace(/(?:^|,)\s*uid\s*=\s*\d+\s*$/i, '').trim()
  if (process && name) return { network, source: name, details: process[2] }
  return { network, source: ip, port, details: payload }
})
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
        <template v-if="connection">
          <span class="zd-log-source zd-mobile-numeric">
            <span
              class="zd-log-source-text"
              :class="{ 'zd-log-process': !connection.port }"
              :title="connection.source"
            >
              {{ connection.source }}
            </span>
            <span v-if="connection.port">:{{ connection.port }}</span>
          </span>
          <span class="zd-log-network">{{ connection.network }}</span>
        </template>
      </div>
      <span class="zd-log-time zd-mobile-numeric">{{ log.time }}</span>
    </header>

    <p
      class="zd-log-payload"
      :class="{ 'is-empty': !log.payload }"
    >
      {{ connection?.details ?? (log.payload || '—') }}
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
</style>
