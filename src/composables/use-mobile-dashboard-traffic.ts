import { downloadTotal, uploadTotal } from '@/assembly/connections'
import { backendProbe } from '@/assembly/version'
import { activeUuid } from '@/store/setup'
import { computed, onScopeDispose, ref, watch } from 'vue'

const dailyTrafficStorageId = 'mobileDashboardTrafficDailyV1'
const SAMPLE_INTERVAL = 15_000

type DailyTrafficRecord = {
  date: string
  download: number
  upload: number
  lastDownload: number
  lastUpload: number
}

type DailyTrafficStore = Record<string, DailyTrafficRecord>

const toNonNegativeNumber = (value: unknown) => {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const readStore = (): DailyTrafficStore => {
  try {
    const raw = localStorage.getItem(dailyTrafficStorageId)
    if (!raw) return {}

    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}

    const result: DailyTrafficStore = {}

    for (const [uuid, value] of Object.entries(parsed)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue

      const item = value as Record<string, unknown>
      const date = typeof item.date === 'string' ? item.date : ''
      const download = toNonNegativeNumber(item.download)
      const upload = toNonNegativeNumber(item.upload)
      const lastDownload = toNonNegativeNumber(item.lastDownload)
      const lastUpload = toNonNegativeNumber(item.lastUpload)

      if (
        !date ||
        download === undefined ||
        upload === undefined ||
        lastDownload === undefined ||
        lastUpload === undefined
      ) {
        continue
      }

      result[uuid] = { date, download, upload, lastDownload, lastUpload }
    }

    return result
  } catch {
    return {}
  }
}

export const useMobileDashboardTraffic = () => {
  const store = ref<DailyTrafficStore>(readStore())
  const dateKey = ref(getLocalDateKey())

  const currentRecord = computed(() =>
    activeUuid.value ? store.value[activeUuid.value] : undefined,
  )

  const todayReady = computed(() =>
    Boolean(currentRecord.value && currentRecord.value.date === dateKey.value),
  )

  const todayDownload = computed(() => (todayReady.value ? currentRecord.value!.download : 0))

  const todayUpload = computed(() => (todayReady.value ? currentRecord.value!.upload : 0))

  const todayTotal = computed(() => todayDownload.value + todayUpload.value)

  const totalTraffic = computed(() => {
    const download = toNonNegativeNumber(downloadTotal.value) ?? 0
    const upload = toNonNegativeNumber(uploadTotal.value) ?? 0
    return download + upload
  })

  const persist = () => {
    try {
      localStorage.setItem(dailyTrafficStorageId, JSON.stringify(store.value))
    } catch {}
  }

  const sample = () => {
    dateKey.value = getLocalDateKey()

    const uuid = activeUuid.value
    const probe = backendProbe.value
    if (!uuid || probe?.uuid !== uuid || probe.status !== 'connected') return

    const download = toNonNegativeNumber(downloadTotal.value)
    const upload = toNonNegativeNumber(uploadTotal.value)
    if (download === undefined || upload === undefined) return

    if (download === 0 && upload === 0) return

    const previous = store.value[uuid]
    const today = dateKey.value

    if (!previous || previous.date !== today) {
      store.value = {
        ...store.value,
        [uuid]: {
          date: today,
          download: 0,
          upload: 0,
          lastDownload: download,
          lastUpload: upload,
        },
      }
      persist()
      return
    }

    if (previous.lastDownload === download && previous.lastUpload === upload) return

    const downloadDropped = download < previous.lastDownload
    const uploadDropped = upload < previous.lastUpload

    if (downloadDropped || uploadDropped) {
      const looksLikeCounterReset =
        download <= previous.lastDownload * 0.5 && upload <= previous.lastUpload * 0.5

      if (!looksLikeCounterReset) return

      store.value = {
        ...store.value,
        [uuid]: {
          date: today,
          download: previous.download + download,
          upload: previous.upload + upload,
          lastDownload: download,
          lastUpload: upload,
        },
      }
      persist()
      return
    }

    const downloadDelta = download - previous.lastDownload
    const uploadDelta = upload - previous.lastUpload

    store.value = {
      ...store.value,
      [uuid]: {
        date: today,
        download: previous.download + downloadDelta,
        upload: previous.upload + uploadDelta,
        lastDownload: download,
        lastUpload: upload,
      },
    }
    persist()
  }

  watch(
    () =>
      [
        activeUuid.value,
        backendProbe.value?.uuid,
        backendProbe.value?.status,
        downloadTotal.value,
        uploadTotal.value,
      ] as const,
    sample,
    { immediate: true },
  )

  const timer = window.setInterval(sample, SAMPLE_INTERVAL)
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') sample()
  }
  document.addEventListener('visibilitychange', handleVisibility)

  onScopeDispose(() => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', handleVisibility)
  })

  return {
    todayReady,
    todayDownload,
    todayUpload,
    todayTotal,
    totalTraffic,
  }
}
