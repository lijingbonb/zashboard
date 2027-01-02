<script setup lang="ts">
import { configs, fetchConfigs, updateConfigs } from '@/assembly/config'
import { initLogs, isPaused, logLevel, logs, supportedLogLevels } from '@/assembly/logs'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileAlert from '@/components/mobile-app/MobileAlert.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileFilterChips, {
  type MobileFilterOption,
} from '@/components/mobile-app/MobileFilterChips.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileSearchField from '@/components/mobile-app/MobileSearchField.vue'
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import MobileVirtualList from '@/components/mobile-app/MobileVirtualList.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import {
  groupLogsByProcess,
  logPriority,
  matchesLogGroup,
  type LogProcessGroup,
} from '@/components/mobile-logs/logs'
import MobileLogDetailSheet from '@/components/mobile-logs/MobileLogDetailSheet.vue'
import MobileLogProcessHeader from '@/components/mobile-logs/MobileLogProcessHeader.vue'
import MobileLogRow from '@/components/mobile-logs/MobileLogRow.vue'
import { Button } from '@/components/ui/button'
import {
  useMobileReadingPosition,
  useMobileReadingState,
  type ReadingList,
} from '@/composables/use-mobile-reading'
import { useMobileLogPersistence } from '@/composables/use-mobile-log-persistence'
import { MOBILE_ROUTES } from '@/composables/use-mobile-tab-navigation'
import { LOG_LEVEL } from '@/constant'
import { getRequestErrorMessage } from '@/helper/request-error'
import type { LogWithSeq } from '@/types'
import {
  ArrowUpToLine,
  CircleAlert,
  Download,
  Logs,
  Pause,
  Play,
  SearchX,
  Trash2,
} from '@lucide/vue'
import dayjs from 'dayjs'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'

type LogView = 'raw' | 'process'
type LogItem = LogWithSeq | LogProcessGroup

const viewOptions: MobileFilterOption<LogView>[] = [
  { value: 'raw', label: '原始' },
  { value: 'process', label: '按进程' },
]
const FOLLOW_THRESHOLD = 8
const TOP_PIN_MS = 400
const logKey = (item: LogItem) => ('seq' in item ? item.seq : item.key)
const LEVEL_LABELS: Record<string, string> = {
  [LOG_LEVEL.Trace]: 'TRACE',
  [LOG_LEVEL.Debug]: 'DEBUG',
  [LOG_LEVEL.Info]: 'INFO',
  [LOG_LEVEL.Warning]: 'WARN',
  [LOG_LEVEL.Error]: 'ERROR',
  [LOG_LEVEL.Silent]: 'SILENT',
}

const logsReading = useMobileReadingState().logs
const logLevelSyncError = ref('')
const router = useRouter()
const viewingLogs = computed(() => router.currentRoute.value.path === MOBILE_ROUTES.logs)

const syncCoreLogLevel = async () => {
  logLevelSyncError.value = ''

  try {
    await fetchConfigs()
    if (!viewingLogs.value) return

    const coreLogLevel = configs.value['log-level']?.toLowerCase()
    if (coreLogLevel !== LOG_LEVEL.Silent || logLevel.value === LOG_LEVEL.Silent) return

    await updateConfigs({ 'log-level': logLevel.value })
  } catch (error) {
    logLevelSyncError.value = `无法同步核心日志级别：${getRequestErrorMessage(error)}`
  }
}

// Clearing or reconnecting a backend restarts seq numbering; drop anchors that
// could otherwise resolve to a different feed's log with the same seq.
const currentMaxSeq = logs.value[0]?.seq ?? -1
if (logsReading.session > 0 && currentMaxSeq >= 0 && currentMaxSeq < logsReading.session) {
  logsReading.position.anchors = []
  logsReading.position.top = 0
}
const {
  view,
  query,
  expandedProcesses,
  collapsedMatches,
  manuallyUnfollowed,
  pastLatest,
  position: readingPosition,
} = logsReading
const byProcess = computed(() => view.value === 'process')
const controlsRef = ref<HTMLElement>()
const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
const logList = useTemplateRef<
  ReadingList & { getItemStart: (index: number) => number | undefined }
>('logList')
let page: HTMLElement | null = null
const followLatest = computed(() => !pastLatest.value && !manuallyUnfollowed.value)
const showJumpToLatest = computed(
  () => pastLatest.value || (byProcess.value && manuallyUnfollowed.value),
)
let tapStart: Touch | undefined
let pinFrame: number | null = null

// Full-detail sheet for compact process-view rows only.
const detailLog = ref<LogWithSeq | null>(null)
const detailOpen = ref(false)
const openLogDetail = (log: LogWithSeq) => {
  detailLog.value = log
  detailOpen.value = true
}

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
const levelOptions = computed<MobileFilterOption<string>[]>(() =>
  supportedLogLevels.value.map((level) => ({
    value: level,
    label: LEVEL_LABELS[level] ?? level.toUpperCase(),
  })),
)
const filteredLogs = computed(() => {
  if (logLevel.value === LOG_LEVEL.Silent) return []
  const minimum = logPriority(logLevel.value)
  const keyword = normalizedQuery.value
  return logs.value.filter((log) => {
    if (logPriority(log.type) < minimum) return false
    if (!keyword) return true
    return (
      log.payload.toLowerCase().includes(keyword) ||
      log.type.toLowerCase().includes(keyword) ||
      log.time.toLowerCase().includes(keyword) ||
      `#${log.seq}`.includes(keyword) ||
      (byProcess.value && matchesLogGroup(log, keyword))
    )
  })
})

const processGroups = computed(() =>
  byProcess.value ? groupLogsByProcess(filteredLogs.value) : [],
)
// The first filtered log is still the newest, even when its group sorts last.
const latestProcess = computed(() =>
  processGroups.value.find((group) => group.logs[0] === filteredLogs.value[0]),
)
// Collapsing a search match never changes the manual expansion state.
const isExpanded = (group: LogProcessGroup) =>
  normalizedQuery.value ? !collapsedMatches.has(group.key) : expandedProcesses.has(group.key)

const toggleGroup = (group: LogProcessGroup) => {
  const toggled = normalizedQuery.value ? collapsedMatches : expandedProcesses
  if (toggled.has(group.key)) toggled.delete(group.key)
  else toggled.add(group.key)
}

const expandLatest = () => {
  const process = latestProcess.value
  if (process && !isExpanded(process)) toggleGroup(process)
}

// Mark card boundaries before virtualization so scrolling through a long
// process keeps each log independently measured and the tree continuous.
const groupedRows = computed(() => {
  const items: LogItem[] = []
  const processEnds = new Set<LogItem>()
  for (const process of processGroups.value) {
    items.push(process)
    if (isExpanded(process)) {
      for (const log of process.logs) items.push(log)
    }
    processEnds.add(items[items.length - 1])
  }
  return { items, processEnds }
})
const listItems = computed<LogItem[]>(() =>
  byProcess.value ? groupedRows.value.items : filteredLogs.value,
)

const latestRowIndex = computed(() => {
  const process = latestProcess.value
  if (!process) return -1
  return listItems.value.indexOf(isExpanded(process) ? process.logs[0] : process)
})

const getLogListOffset = () => {
  const list = page?.querySelector<HTMLElement>('.zd-logs-list')
  if (!page || !list) return 0
  return list.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop
}

const getLatestOffset = () => {
  const index = latestRowIndex.value
  if (index >= 0) return logList.value?.getItemStart(index) ?? getLogListOffset()
  return getLogListOffset()
}

// Restore the exact log/process row the reader left at. The page's own follow,
// jump-to-latest and live anchor logic below keep working while mounted; this
// only covers the remount after switching bottom-nav tabs.
useMobileReadingPosition(readingPosition, {
  root: () => readingPage.value?.scroller ?? null,
  lists: () => [logList.value],
  // Prefer a concrete log seq over a process header as the primary anchor.
  preferRow: (key) => typeof key === 'number',
})

const { persistEnabled, setPersistEnabled, clearPersistedLogs } = useMobileLogPersistence()

const resetFollow = () => {
  // 搜索和切换级别时，首条日志已在视野内就保留控件的位置。
  const offset = getLogListOffset()
  if (page && page.scrollTop > offset + FOLLOW_THRESHOLD) page.scrollTop = offset
  pastLatest.value = false
}

const stopPinning = () => {
  if (pinFrame !== null) cancelAnimationFrame(pinFrame)
  pinFrame = null
}

const jumpToLatest = () => {
  // A synthetic click after touchend must not start a second animation loop.
  if (!page || pinFrame !== null) return
  const scroller = page
  expandLatest()
  manuallyUnfollowed.value = false
  pastLatest.value = false

  // A compositor fling can write another offset after the first scroll.
  const until = performance.now() + TOP_PIN_MS
  const pinTop = () => {
    scroller.scrollTop = byProcess.value ? getLatestOffset() : 0
    pinFrame = performance.now() < until ? requestAnimationFrame(pinTop) : null
  }
  if (byProcess.value) {
    // Let the virtual list receive the expanded rows before reading their offsets.
    scroller.scrollTop = getLogListOffset()
    pinFrame = requestAnimationFrame(pinTop)
  } else {
    pinTop()
  }
}

// During momentum scrolling Chrome can deliver a tap without a click.
// Only a single-finger tap should trigger the jump, never a drag.
const startJumpTap = (event: TouchEvent) => {
  tapStart = event.touches.length === 1 ? event.touches[0] : undefined
  if (tapStart && event.cancelable) event.preventDefault()
}

const endJumpTap = (event: TouchEvent) => {
  const start = tapStart
  tapStart = undefined
  const end = event.changedTouches[0]
  if (!start || !end || end.identifier !== start.identifier || event.touches.length) return
  if (Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > 10) return
  if (event.cancelable) event.preventDefault()
  jumpToLatest()
}

const handleScroll = () => {
  if (!page || pinFrame !== null) return
  if (byProcess.value && latestRowIndex.value >= 0) {
    // A name-sorted jump can land mid-list or hit the scroll limit near the end.
    const target = Math.min(getLatestOffset(), page.scrollHeight - page.clientHeight)
    pastLatest.value =
      page.scrollTop > getLogListOffset() + FOLLOW_THRESHOLD &&
      Math.abs(page.scrollTop - target) > FOLLOW_THRESHOLD
    return
  }
  pastLatest.value = page.scrollTop > getLatestOffset() + FOLLOW_THRESHOLD
}

const setFollowLatest = (value: boolean) => {
  manuallyUnfollowed.value = !value
  if (value) resetFollow()
  else if (byProcess.value) stopPinning()
}

// The virtualizer anchors the top edge. New rows can also appear between that
// edge and the first visible log when the edge is inside a process header.
const keepReadingPosition = async () => {
  const list = logList.value
  const scroller = page
  if (!list || !scroller || !byProcess.value || followLatest.value) return
  const top = scroller.scrollTop
  const bottom = top + scroller.clientHeight
  const anchor = list
    .getVirtualRows()
    .find((row) => typeof row.key === 'number' && row.end > top && row.start < bottom)
  if (!anchor || anchor.start <= top) return
  const key = anchor.key
  const offset = anchor.start - top
  await nextTick()
  if (logList.value !== list || followLatest.value || !byProcess.value) return
  const index = listItems.value.findIndex((item) => logKey(item) === key)
  if (index < 0) return
  const start = list.getItemStart(index)
  if (start !== undefined && Math.abs(start - offset - scroller.scrollTop) > 1) {
    scroller.scrollTop = start - offset
  }
}

const changeLevel = (level: string) => {
  if (level === logLevel.value) return
  logLevel.value = level
  resetFollow()
}

const togglePause = () => {
  isPaused.value = !isPaused.value
}

const clearLogs = () => {
  // Remove this backend's retained cache first; initLogs() then re-seeds nothing.
  clearPersistedLogs()
  initLogs()
  resetFollow()
}

const downloadLogs = () => {
  if (!logs.value.length) return

  const content = logs.value
    .map((log) =>
      [log.seq.toString().padEnd(5, ' '), log.time, log.type.padEnd(7, ' '), log.payload].join(
        '\t',
      ),
    )
    .join('\n')
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${dayjs().format('YYYY-MM-DD HH-mm-ss')}.log`
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

onMounted(() => {
  page =
    readingPage.value?.scroller ??
    controlsRef.value?.closest<HTMLElement>('.zd-dashboard-scroll') ??
    null
  page?.addEventListener('scroll', handleScroll, { passive: true })
  handleScroll()
})

// Mounting a swipe preview must not change the backend's log level.
watch(
  viewingLogs,
  (active) => {
    if (active) void syncCoreLogLevel()
  },
  { immediate: true },
)

onUnmounted(() => {
  stopPinning()
  // The next feed starts from seq 1 after a clear/reconnect; remember this feed's top seq.
  logsReading.session = logs.value[0]?.seq ?? -1
  page?.removeEventListener('scroll', handleScroll)
  page = null
})

watch([query, view], resetFollow)
watch([normalizedQuery, logLevel], () => {
  // A jump inside search must not open a manual group after the query is cleared.
  if (byProcess.value) stopPinning()
  collapsedMatches.clear()
})
watch(
  () => latestProcess.value?.key,
  () => {
    // A new batch may change the jump destination without reordering the groups.
    if (!byProcess.value || !followLatest.value) return
    if (pinFrame !== null) expandLatest()
    else if (page && page.scrollTop > getLogListOffset() + FOLLOW_THRESHOLD) {
      // Continue following a jump without forcing open manually collapsed groups.
      page.scrollTop = getLatestOffset()
    }
  },
  { flush: 'post' },
)
watch(logs, (batch) => {
  if (!batch.length) {
    if (byProcess.value) stopPinning()
    expandedProcesses.clear()
    collapsedMatches.clear()
    // The feed was cleared; old seq anchors no longer identify the same entries.
    readingPosition.anchors = []
    readingPosition.top = 0
    return
  }
  void keepReadingPosition()
})
</script>

<template>
  <MobileAppPage
    ref="readingPage"
    active="logs"
  >
    <MobileReveal :index="0">
      <MobilePageHeader
        title="实时日志"
        subtitle="查看后端实时输出，支持暂停、筛选与下载"
        :icon="Logs"
      >
        <template #pill>
          <span
            class="zd-live-dot size-1.5 rounded-full"
            :class="isPaused ? 'is-idle' : 'is-live'"
          />
          {{ isPaused ? 'PAUSED' : 'LIVE' }}
        </template>
      </MobilePageHeader>
    </MobileReveal>

    <MobileReveal :index="1">
      <div class="zd-logs-view zd-logs-segments">
        <MobileFilterChips
          v-model="view"
          :options="viewOptions"
          ariaLabel="日志视图"
        />
      </div>

      <section
        ref="controlsRef"
        class="zd-mobile-card zd-mobile-card-pad zd-logs-controls"
      >
        <MobileAlert
          v-if="logLevelSyncError"
          :icon="CircleAlert"
          title="日志级别同步失败"
          destructive
        >
          {{ logLevelSyncError }}
        </MobileAlert>

        <div class="zd-logs-topline">
          <div class="zd-logs-summary">
            <strong class="zd-mobile-numeric zd-logs-count">
              {{ filteredLogs.length }} / {{ logs.length }}
            </strong>
            <span>{{ byProcess ? '组内最新在前' : '最新在顶部' }}</span>
          </div>
          <div class="zd-logs-follow">
            <span>自动跟随最新</span>
            <MobileSwitch
              :model-value="followLatest"
              ariaLabel="自动跟随最新日志"
              @update:model-value="setFollowLatest"
            />
          </div>
        </div>

        <div
          class="zd-logs-persist"
          title="仅保存在本设备当前后端，最多保留 24 小时、1000 条"
        >
          <span>刷新后保留本机日志</span>
          <MobileSwitch
            :model-value="persistEnabled"
            ariaLabel="刷新后保留本机日志"
            @update:model-value="setPersistEnabled"
          />
        </div>

        <MobileSearchField
          v-model="query"
          placeholder="搜索时间、级别或日志内容"
          aria-label="搜索日志"
        />

        <div class="zd-logs-level zd-logs-segments">
          <MobileFilterChips
            :model-value="logLevel"
            :options="levelOptions"
            ariaLabel="日志级别筛选"
            @update:model-value="changeLevel"
          />
        </div>

        <div class="zd-logs-actions">
          <Button
            type="button"
            :variant="isPaused ? 'primary' : 'outline'"
            size="sm"
            class="zd-log-action"
            @click="togglePause"
          >
            <Play
              v-if="isPaused"
              data-icon="inline-start"
            />
            <Pause
              v-else
              data-icon="inline-start"
            />
            {{ isPaused ? '继续' : '暂停' }}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="zd-log-action"
            :disabled="!logs.length"
            @click="clearLogs"
          >
            <Trash2 data-icon="inline-start" />
            清空
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="zd-log-action"
            :disabled="!logs.length"
            @click="downloadLogs"
          >
            <Download data-icon="inline-start" />
            下载
          </Button>
        </div>
      </section>
    </MobileReveal>

    <MobileReveal
      :index="2"
      class="zd-logs-results"
    >
      <MobileVirtualList
        v-if="filteredLogs.length"
        ref="logList"
        v-slot="{ item }"
        class="zd-logs-list"
        :items="listItems"
        :item-key="logKey"
        :estimate-size="57"
        :gap="byProcess ? 0 : 8"
        :keep-position="!followLatest"
        :aria-label="
          byProcess ? '按进程名称升序分组的实时日志，组内最新在前' : '实时日志列表，最新日志在顶部'
        "
      >
        <MobileLogRow
          v-if="!byProcess && 'seq' in item"
          :log="item"
        />
        <div
          v-else
          class="zd-log-tree-row"
          :class="{
            'is-process-start': !('seq' in item),
            'is-process-end': groupedRows.processEnds.has(item),
            'is-log-row': 'seq' in item,
          }"
          :role="'seq' in item ? 'button' : undefined"
          :tabindex="'seq' in item ? 0 : undefined"
          :aria-label="'seq' in item ? `查看日志 #${item.seq} 的完整信息` : undefined"
          @click="'seq' in item && openLogDetail(item)"
          @keydown.enter.prevent="'seq' in item && openLogDetail(item)"
        >
          <div class="zd-log-tree-content">
            <MobileLogRow
              v-if="'seq' in item"
              nested
              :log="item"
            />
            <MobileLogProcessHeader
              v-else
              :group="item"
              :expanded="isExpanded(item)"
              @toggle="toggleGroup"
            />
          </div>
        </div>
      </MobileVirtualList>

      <section
        v-else
        class="zd-mobile-card"
      >
        <MobileEmptyState
          :icon="logs.length ? SearchX : Logs"
          :title="logs.length ? '没有匹配的日志' : '暂无实时日志'"
          :description="
            logs.length ? '换个日志级别或关键词再试试。' : '后端产生新日志后会实时显示在这里。'
          "
        >
          <Button
            v-if="logs.length && normalizedQuery"
            type="button"
            variant="outline"
            size="sm"
            @click="query = ''"
          >
            清空搜索
          </Button>
        </MobileEmptyState>
      </section>
    </MobileReveal>

    <Button
      v-if="filteredLogs.length && showJumpToLatest"
      type="button"
      variant="primary"
      class="zd-log-jump"
      @touchstart="startJumpTap"
      @touchcancel="tapStart = undefined"
      @touchend="endJumpTap"
      @click="jumpToLatest"
    >
      <ArrowUpToLine data-icon="inline-start" />
      回到最新
    </Button>

    <MobileLogDetailSheet
      v-model:open="detailOpen"
      :log="detailLog"
    />
  </MobileAppPage>
</template>

<style scoped>
.zd-logs-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.zd-logs-topline {
  display: flex;
  min-width: 0;
  min-height: var(--zd-control-height);
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.zd-logs-summary {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 6px;
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 14px;
  white-space: nowrap;
}

.zd-logs-count {
  color: var(--zd-text-2);
  font-size: 11px;
  font-weight: 600;
}

.zd-logs-follow {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  color: var(--zd-text-2);
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
}

/* Compact second switch row; reuses the same Zinc switch and text scale. */
.zd-logs-persist {
  display: flex;
  min-height: 24px;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--zd-text-2);
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
}

.zd-logs-view {
  margin-bottom: 8px;
}

.zd-logs-segments {
  min-width: 0;
}

.zd-logs-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.zd-logs-results {
  min-width: 0;
}

/* Adjacent virtual rows form one process card with an inset log list. */
.zd-log-tree-row {
  --tree-indent: 30px;
  --tree-line: 20px;
  --tree-gap: 10px;
  position: relative;
  min-width: 0;
  border-inline: 1px solid var(--zd-border);
  background: var(--zd-glass);
}

.zd-log-tree-row.is-process-start {
  border-top: 1px solid var(--zd-border);
  border-top-left-radius: 12px;
  border-top-right-radius: 12px;
}

.zd-log-tree-row.is-process-end {
  margin-bottom: var(--tree-gap);
  border-bottom: 1px solid var(--zd-border);
  border-bottom-right-radius: 12px;
  border-bottom-left-radius: 12px;
  box-shadow: var(--zd-shadow-sm);
}

.zd-log-tree-row:not(.is-process-start) {
  padding-inline: var(--tree-indent) 12px;
  padding-bottom: var(--tree-gap);
}

/* Only sibling logs use the raw list's gap; keep the process card's bottom inset. */
.zd-log-tree-row:not(.is-process-start, .is-process-end) {
  --tree-gap: 8px;
}

.zd-log-tree-row:not(.is-process-start)::before {
  position: absolute;
  inset-block: 0;
  inset-inline-start: var(--tree-line);
  width: 1px;
  background: var(--zd-border);
  content: '';
}

.zd-log-tree-row.is-process-end::before {
  inset-block-end: var(--tree-gap);
}

.zd-log-tree-row:not(.is-process-start) .zd-log-tree-content {
  position: relative;
}

.zd-log-tree-row:not(.is-process-start) .zd-log-tree-content::before {
  position: absolute;
  inset-block-start: 20px;
  inset-inline-end: 100%;
  width: calc(var(--tree-indent) - var(--tree-line));
  height: 1px;
  background: var(--zd-border);
  content: '';
}

/* Compact process-view rows open the detail sheet without changing their size. */
.zd-log-tree-row.is-log-row {
  cursor: pointer;
}

.zd-log-tree-row.is-log-row:focus-visible {
  outline: 2px solid var(--zd-cyan);
  outline-offset: 2px;
}

.zd-log-tree-row.is-log-row:active .zd-log-row.is-nested {
  background: var(--zd-border);
}

.zd-log-jump {
  position: fixed;
  touch-action: none;
  right: max(16px, calc((100vw - 460px) / 2 + 16px));
  bottom: calc(86px + env(safe-area-inset-bottom, 0px));
  z-index: 2;
}
</style>
