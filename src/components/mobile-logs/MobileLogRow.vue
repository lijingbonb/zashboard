<script setup lang="ts">
import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'
import { computed } from 'vue'
import { getLogConnection, getNestedLogDetails } from './logs'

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
const card = computed(() => (props.nested ? getNestedLogDetails(props.log) : null))
const body = computed(() => connection.value?.details ?? (props.log.payload || '—'))
</script>

<template>
  <article
    class="zd-log-row"
    :class="{ 'is-nested': nested }"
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
        <span
          v-if="!nested && connection"
          class="zd-log-source zd-mobile-numeric"
        >
          <span
            class="zd-log-source-text"
            :class="{ 'zd-log-process': connection.isProcess }"
            :title="connection.source"
          >
            {{ connection.source }}
          </span>
          <span v-if="connection.port">:{{ connection.port }}</span>
        </span>
        <span
          v-if="connection || card?.network"
          class="zd-log-network"
        >
          {{ connection?.network ?? card?.network }}
        </span>
      </div>
      <span class="zd-log-time zd-mobile-numeric">{{ log.time }}</span>
    </header>

    <template v-if="card">
      <strong
        class="zd-log-title"
        :title="card.title"
      >
        {{ card.title }}
      </strong>
      <div
        v-if="card.detail || card.policy"
        class="zd-log-footer"
      >
        <span
          v-if="card.detail"
          class="zd-log-rule"
          :title="card.detail"
        >
          {{ card.detail }}
        </span>
        <span
          v-if="card.policy"
          class="zd-log-policy"
          :title="card.policy"
        >
          {{ card.policy }}
        </span>
      </div>
    </template>
    <p
      v-else-if="body"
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
  /* Keep the 57px card: 3px + 16px + 18px + 17px + 3px. */
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 16px 18px 17px;
  padding-block: 3px;
  border: 0;
  background: var(--zd-inset);
  box-shadow: none;
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
}

.is-nested .zd-log-row-head {
  min-height: 0;
  gap: 6px;
  font-size: inherit;
  line-height: inherit;
}

.is-nested .zd-log-row-tags {
  flex: 1;
  gap: 4px;
}

.is-nested .zd-log-seq {
  font-size: inherit;
}

.is-nested .zd-mobile-pill {
  display: block;
  min-height: 0;
  padding-inline: 4px;
  background: var(--zd-glass);
  line-height: 14px;
}

.is-nested .zd-log-network {
  flex: 0 0 auto;
  max-width: 40%;
}

.is-nested .zd-log-time {
  max-width: 45%;
}

.is-nested .zd-log-seq,
.is-nested .zd-mobile-pill,
.is-nested .zd-log-network,
.is-nested .zd-log-time,
.is-nested .zd-log-title,
.is-nested .zd-log-rule,
.is-nested .zd-log-policy {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-nested .zd-log-title {
  display: block;
  color: var(--zd-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 15px;
  font-weight: 700;
  line-height: 18px;
}

.is-nested .zd-log-footer {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  color: var(--zd-text-2);
  font-weight: 500;
  line-height: 17px;
}

.is-nested .zd-log-policy {
  flex: none;
  max-width: 100%;
  margin-inline-start: auto;
  padding-inline: 6px;
  border: 1px solid var(--zd-border);
  border-radius: 999px;
  color: var(--zd-text);
  background: var(--zd-glass);
  font-size: 13px;
  font-weight: 600;
  line-height: 15px;
}

.is-nested .zd-log-rule + .zd-log-policy {
  max-width: 72%;
}
</style>
