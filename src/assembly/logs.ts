import { useStorage } from '@/composables/use-storage'
import { LOG_LEVEL } from '@/constant'
import { logRetentionLimit, sourceIPLabelList } from '@/store/settings'
import { activeBackend } from '@/store/setup'
import type { Log, LogWithSeq } from '@/types'
import dayjs from 'dayjs'
import { throttle } from 'lodash'
import { computed, ref, shallowRef, watch } from 'vue'
import { can, core, Core } from './backend'
import { driver } from './driver'

export const logs = shallowRef<LogWithSeq[]>([])
export const isPaused = ref(false)
export const logLevel = useStorage<string>('config/log-level', LOG_LEVEL.Info)

export const supportedLogLevels = computed(() => {
  const levels = [LOG_LEVEL.Debug, LOG_LEVEL.Info, LOG_LEVEL.Warning, LOG_LEVEL.Error]

  if (can('traceLogLevel')) levels.unshift(LOG_LEVEL.Trace)
  if (can('silentLogLevel')) levels.push(LOG_LEVEL.Silent)

  return levels
})

watch(supportedLogLevels, (levels) => {
  if (!activeBackend.value || core.value === Core.Unknown) return
  if (levels.includes(logLevel.value as LOG_LEVEL)) return

  logLevel.value = LOG_LEVEL.Info
})

const createSourceIPMatchers = () => {
  const matchers: [RegExp, string][] = []

  for (const { key, label, scope } of sourceIPLabelList.value) {
    if (scope && !scope.includes(activeBackend.value?.uuid as string)) continue
    if (key.startsWith('/')) continue

    if (key.includes(':')) {
      matchers.push([new RegExp(`${key}]:`, 'ig'), `${key}] (${label}) :`])
    } else {
      matchers.push([new RegExp(`${key}:`, 'ig'), `${key} (${label}) :`])
    }
  }

  return matchers
}

let cancel: (() => void) | undefined

// Sequence counter lives at module scope so an externally restored history can
// move it above every cached row and avoid virtual-list key collisions.
let logSeq = 1

// Optional local-history restorer. Only the mobile log page registers one;
// desktop and the default mobile setting leave this undefined (no behavior change).
export type LogHistoryRestorer = () => LogWithSeq[] | null | undefined
let historyRestorer: LogHistoryRestorer | undefined

export const setLogHistoryRestorer = (restorer?: LogHistoryRestorer) => {
  historyRestorer = restorer
}

// Merge an already-running session with restored history and keep the internal
// sequence above every row. Used when restore happens after initLogs subscribed.
export const replaceLogs = (next: LogWithSeq[]) => {
  logs.value = next
  logSeq = next.reduce((max, item) => Math.max(max, Number(item.seq) || 0), 0) + 1
}

export const initLogs = () => {
  stopLogs()
  logSeq = 1

  // Restore optional local history before subscribing so the first live batch is
  // appended after cached rows and sequence numbers stay unique and descending.
  const history = historyRestorer?.()
  if (history?.length) {
    logs.value = history
    logSeq = history.reduce((max, item) => Math.max(max, Number(item.seq) || 0), 0) + 1
  }

  let pending: LogWithSeq[] = []
  let matchers = createSourceIPMatchers()

  const flush = throttle(() => {
    logs.value = pending.concat(logs.value).slice(0, logRetentionLimit.value)
    pending = []
  }, 500)

  const stopWatch = watch(
    () => [sourceIPLabelList.value, activeBackend.value],
    () => (matchers = createSourceIPMatchers()),
    { deep: true },
  )

  const onBatch = (batch: Log[]) => {
    for (const data of batch) {
      if (isPaused.value) {
        logSeq++
        continue
      }

      let payload = data.payload
      for (const [regex, label] of matchers) {
        payload = payload.replace(regex, label)
      }

      pending.unshift({
        ...data,
        payload,
        time: dayjs().format('HH:mm:ss'),
        seq: logSeq++,
      })
    }

    flush()
  }

  // A level change replaces only the feed. The queue and sequence belong to the session.
  const stopSubscription = watch(
    logLevel,
    (level, _, onCleanup) => {
      const subscription = driver().logs.subscribe(level, onBatch)
      onCleanup(() => subscription.close())
    },
    { immediate: true },
  )

  cancel = () => {
    stopWatch()
    flush.cancel()
    stopSubscription()
  }
}

export const stopLogs = () => {
  cancel?.()
  cancel = undefined
  logs.value = []
}
