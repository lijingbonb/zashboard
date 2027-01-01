import { logs, replaceLogs, setLogHistoryRestorer } from '@/assembly/logs'
import {
  clearLogCache,
  hasRestoredHistory,
  loadLogCache,
  mergeHistoryIntoLive,
  saveLogCache,
  type PersistedLog,
} from '@/components/mobile-logs/log-cache'
import { logRetentionLimit } from '@/store/settings'
import { activeUuid } from '@/store/setup'
import { useStorage } from '@vueuse/core'
import { onBeforeUnmount, watch } from 'vue'

// Mobile-only switch. Defaults off; the desktop UI never exposes this control.
const persistEnabled = useStorage<boolean>('config/mobile-log-persist', false)

const currentUuid = () => activeUuid.value || 'default'

let restorerInstalled = false
let saveTimer: number | undefined
// Stable first-seen timestamps for live rows that do not carry a cache timestamp.
const seenAt = new WeakMap<object, number>()

const stampEntries = (list: typeof logs.value): PersistedLog[] => {
  const now = Date.now()
  return list.map((log) => {
    const carried = (log as PersistedLog).t
    let t = typeof carried === 'number' ? carried : seenAt.get(log)
    if (!t) {
      t = now
      seenAt.set(log, t)
    }
    return { ...log, t }
  })
}

const saveNow = () => {
  window.clearTimeout(saveTimer)
  if (!persistEnabled.value) return
  // Never overwrite a backend cache with the transient empty list produced by
  // stopLogs() during a backend switch or reconnect.
  if (!logs.value.length) return
  saveLogCache(currentUuid(), stampEntries(logs.value), logRetentionLimit.value)
}

const scheduleSave = () => {
  if (!persistEnabled.value) return
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(saveNow, 600)
}

const installRestorer = () => {
  if (restorerInstalled) return
  restorerInstalled = true
  // Called by the shared store inside initLogs(), before the live subscription.
  setLogHistoryRestorer(() =>
    persistEnabled.value ? loadLogCache(currentUuid()) : null,
  )
}

export const useMobileLogPersistence = () => {
  installRestorer()

  // The backend this page instance was opened for. App.vue keys the mobile logs
  // route by activeUuid, so a backend switch remounts this component; by unmount
  // time the global activeUuid may already be the new backend while the shared
  // log store is cleared or refilling. Flush only to this bound bucket.
  const boundUuid = currentUuid()

  // Covers a page refresh that lands on another mobile route and enters Logs
  // after the store's initial initLogs() already ran without a restorer.
  const restoreNow = () => {
    if (!persistEnabled.value) return
    // The initLogs restorer may already have seeded this exact cache.
    if (hasRestoredHistory(logs.value)) return
    const cached = loadLogCache(currentUuid())
    if (!cached.length) return
    replaceLogs(mergeHistoryIntoLive(logs.value, cached))
  }
  restoreNow()

  // Component-scoped: caching follows the Logs page being active. The store and
  // its restorer stay global, but writes stop when the page unmounts.
  watch(logs, scheduleSave)

  const flushOnHide = () => {
    if (document.visibilityState === 'hidden') saveNow()
  }
  window.addEventListener('pagehide', saveNow)
  document.addEventListener('visibilitychange', flushOnHide)

  onBeforeUnmount(() => {
    window.removeEventListener('pagehide', saveNow)
    document.removeEventListener('visibilitychange', flushOnHide)
    window.clearTimeout(saveTimer)

    // Flush the last sub-600ms batch on an ordinary route leave in the same
    // backend. After a backend switch currentUuid() differs from the bucket this
    // page was bound to, and the shared store may be empty/refilling, so skip to
    // avoid writing one backend's logs into the other's cache key.
    if (!persistEnabled.value) return
    if (currentUuid() !== boundUuid) return
    saveNow()
  })

  const setPersistEnabled = (value: boolean) => {
    persistEnabled.value = value
    if (value) {
      saveNow()
    } else {
      window.clearTimeout(saveTimer)
      clearLogCache(currentUuid())
    }
  }

  // The existing 清空 action calls this before initLogs() so the re-initialized
  // store cannot immediately re-seed the just-deleted cache.
  const clearPersistedLogs = () => {
    window.clearTimeout(saveTimer)
    clearLogCache(currentUuid())
  }

  return {
    persistEnabled,
    setPersistEnabled,
    clearPersistedLogs,
  }
}
