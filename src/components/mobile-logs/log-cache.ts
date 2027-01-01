import type { LogWithSeq } from '@/types'

// Mobile-only optional log retention. The feature is off by default; this module
// only reads/writes its own localStorage keys and never touches the live store.

export type PersistedLog = LogWithSeq & { t: number }

type LogCacheFile = {
  version: 1
  entries: PersistedLog[]
}

const KEY_PREFIX = 'cache/mobile-logs:'
export const MOBILE_LOG_MAX_AGE_MS = 24 * 60 * 60 * 1000

export const logCacheKey = (uuid: string) => `${KEY_PREFIX}${uuid || 'default'}`

const isPersistedLog = (value: unknown): value is PersistedLog => {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return (
    typeof entry.payload === 'string' &&
    typeof entry.seq === 'number' &&
    Number.isFinite(entry.seq) &&
    typeof entry.time === 'string' &&
    typeof entry.type === 'string' &&
    (entry.t === undefined ||
      (typeof entry.t === 'number' && Number.isFinite(entry.t)))
  )
}

// Newest-first entries with expired rows removed; repeated identical lines kept.
export const loadLogCache = (uuid: string): PersistedLog[] => {
  try {
    const raw = localStorage.getItem(logCacheKey(uuid))
    if (!raw) return []
    const parsed = JSON.parse(raw) as LogCacheFile | PersistedLog[]
    const entries = Array.isArray(parsed) ? parsed : parsed?.entries
    if (!Array.isArray(entries)) return []

    const now = Date.now()
    // Preserve repeated identical lines: only validate and drop expired rows.
    return entries.filter(
      (entry): entry is PersistedLog =>
        isPersistedLog(entry) && (!entry.t || now - entry.t <= MOBILE_LOG_MAX_AGE_MS),
    )
  } catch {
    // Corrupt JSON or storage access failure: treat as no cache.
    return []
  }
}

// Writes newest-first. Age and count are enforced here; quota errors degrade by
// dropping the oldest rows instead of throwing into the live log pipeline.
export const saveLogCache = (uuid: string, entries: PersistedLog[], limit: number): boolean => {
  const now = Date.now()
  const fresh = entries
    .filter(isPersistedLog)
    .filter((entry) => !entry.t || now - entry.t <= MOBILE_LOG_MAX_AGE_MS)
    .slice(0, Math.max(1, limit))

  const write = (rows: PersistedLog[]) => {
    const file: LogCacheFile = { version: 1, entries: rows }
    localStorage.setItem(logCacheKey(uuid), JSON.stringify(file))
  }

  try {
    write(fresh)
    return true
  } catch {
    for (const ratio of [0.5, 0.25, 0.1]) {
      try {
        write(fresh.slice(0, Math.max(20, Math.floor(limit * ratio))))
        return true
      } catch {
        // Keep shrinking.
      }
    }
    try {
      localStorage.removeItem(logCacheKey(uuid))
    } catch {
      // Storage unavailable; retention stays disabled for this write only.
    }
    return false
  }
}

export const clearLogCache = (uuid: string) => {
  try {
    localStorage.removeItem(logCacheKey(uuid))
  } catch {
    // Ignore removal failures.
  }
}

// Append a previous-session cache (older) behind current live rows (newer).
// The caller only invokes this when the store contains no restored rows yet, so
// there is no overlap; repeated identical lines are intentionally preserved.
// The concatenated newest-first list is re-sequenced so virtual-list keys stay
// unique and seq remains descending (the newest row gets the highest number).
export const mergeHistoryIntoLive = (
  live: LogWithSeq[],
  cached: PersistedLog[],
): LogWithSeq[] => {
  if (!cached.length) return live
  const combined: LogWithSeq[] = [...live, ...cached]
  const total = combined.length
  return combined.map((entry, index) => ({ ...entry, seq: total - index }))
}

// Restored cache rows carry their original save timestamp `t`; live rows do not.
export const hasRestoredHistory = (rows: LogWithSeq[]): boolean =>
  rows.some((row) => typeof (row as PersistedLog).t === 'number')
