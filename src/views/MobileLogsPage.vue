<script setup lang="ts">
import { initLogs, isPaused, logLevel, logs, supportedLogLevels } from '@/assembly/logs'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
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
  type LogGroup,
} from '@/components/mobile-logs/logs'
import MobileLogProcessHeader from '@/components/mobile-logs/MobileLogProcessHeader.vue'
import MobileLogRow from '@/components/mobile-logs/MobileLogRow.vue'
import { Button } from '@/components/ui/button'
import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'
import { ArrowUpToLine, Download, Logs, Pause, Play, SearchX, Trash2 } from '@lucide/vue'
import dayjs from 'dayjs'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, useTemplateRef, watch } from 'vue'

type LogView = 'raw' | 'process'
type LogItem = LogWithSeq | LogGroup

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

const view = ref<LogView>('raw')
const byProcess = computed(() => view.value === 'process')
const query = ref('')
const controlsRef = ref<HTMLElement>()
const logList = useTemplateRef<{
  getVirtualRows: () => { key: string | number; start: number; end: number }[]
  getItemStart: (index: number) => number | undefined
}>('logList')
let page: HTMLElement | null = null
const pastLatest = ref(false)
const manuallyUnfollowed = ref(false)
const followLatest = computed(() => !pastLatest.value && !manuallyUnfollowed.value)
const showJumpToLatest = computed(
  () => pastLatest.value || (byProcess.value && manuallyUnfollowed.value),
)
let tapStart: Touch | undefined
let pinFrame: number | null = null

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
const latestTarget = computed(() => processGroups.value[0]?.targets[0])
const expandedProcesses = reactive(new Set<string>())
const expandedTargets = reactive(new Set<string>())
const manualExpansion = (group: LogGroup) =>
  group.kind === 'process' ? expandedProcesses : expandedTargets

// Search opens both levels. Temporary exceptions never overwrite the manual state.
const collapsedMatches = reactive(new Set<string>())
const isExpanded = (group: LogGroup) =>
  normalizedQuery.value ? !collapsedMatches.has(group.key) : manualExpansion(group).has(group.key)

const toggleGroup = (group: LogGroup) => {
  const toggled = normalizedQuery.value ? collapsedMatches : manualExpansion(group)
  if (toggled.has(group.key)) toggled.delete(group.key)
  else toggled.add(group.key)
}

const expandLatest = () => {
  const process = processGroups.value[0]
  const target = latestTarget.value
  if (!process || !target) return
  if (!isExpanded(process)) toggleGroup(process)
  if (!isExpanded(target)) toggleGroup(target)
}

// Card boundaries come from the full list, even when only the middle of an
// expanded target is mounted. Each header and log keeps its own key and size.
const groupedRows = computed(() => {
  const items: LogItem[] = []
  const processEnds = new Set<LogItem>()
  const targetEnds = new Set<LogItem>()
  for (const process of processGroups.value) {
    items.push(process)
    if (isExpanded(process)) {
      for (const target of process.targets) {
        items.push(target)
        if (isExpanded(target)) {
          for (const log of target.logs) items.push(log)
        }
        targetEnds.add(items[items.length - 1])
      }
    }
    processEnds.add(items[items.length - 1])
  }
  return { items, processEnds, targetEnds }
})
const listItems = computed<LogItem[]>(() =>
  byProcess.value ? groupedRows.value.items : filteredLogs.value,
)

const latestRowIndex = computed(() => {
  const process = processGroups.value[0]
  const target = latestTarget.value
  if (!process || !target || !isExpanded(process)) return -1
  return listItems.value.indexOf(isExpanded(target) ? target.logs[0] : target)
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
  pastLatest.value = page.scrollTop > getLatestOffset() + FOLLOW_THRESHOLD
}

const setFollowLatest = (value: boolean) => {
  manuallyUnfollowed.value = !value
  if (value) resetFollow()
  else if (byProcess.value) stopPinning()
}

// The virtualizer anchors the top edge. New rows can also appear between that
// edge and the first visible log, or the first target when all logs are folded.
const keepReadingPosition = async () => {
  const list = logList.value
  const scroller = page
  if (!list || !scroller || !byProcess.value || followLatest.value) return
  const top = scroller.scrollTop
  const bottom = top + scroller.clientHeight
  const visible = list.getVirtualRows().filter((row) => row.end > top && row.start < bottom)
  const anchor =
    visible.find((row) => typeof row.key === 'number') ??
    visible.find((row) => typeof row.key === 'string' && row.key.startsWith('target:'))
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
  page = controlsRef.value?.closest<HTMLElement>('.zd-dashboard-scroll') ?? null
  page?.addEventListener('scroll', handleScroll, { passive: true })
  handleScroll()
})

onUnmounted(() => {
  stopPinning()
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
  () => latestTarget.value?.key,
  () => {
    // Either level can move ahead of the previous jump target during a new batch.
    if (!byProcess.value || !followLatest.value) return
    if (pinFrame !== null) expandLatest()
    else resetFollow()
  },
)
watch(logs, (batch) => {
  if (!batch.length) {
    if (byProcess.value) stopPinning()
    expandedProcesses.clear()
    expandedTargets.clear()
    collapsedMatches.clear()
    return
  }
  void keepReadingPosition()
})
</script>

<template>
  <MobileAppPage active="logs">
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
        class="zd-mobile-card zd-logs-controls"
      >
        <div class="zd-logs-topline">
          <div class="zd-logs-summary">
            <strong class="zd-mobile-numeric zd-logs-count">
              {{ filteredLogs.length }} / {{ logs.length }}
            </strong>
            <span>最新在顶部</span>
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
            variant="glass"
            size="sm"
            class="zd-log-action"
            :class="isPaused ? 'zd-mobile-button-primary' : 'zd-mobile-button-soft'"
            @click="togglePause"
          >
            <Play v-if="isPaused" />
            <Pause v-else />
            {{ isPaused ? '继续' : '暂停' }}
          </Button>
          <Button
            type="button"
            variant="glass"
            size="sm"
            class="zd-mobile-button-soft zd-log-action"
            :disabled="!logs.length"
            @click="clearLogs"
          >
            <Trash2 />
            清空
          </Button>
          <Button
            type="button"
            variant="glass"
            size="sm"
            class="zd-mobile-button-soft zd-log-action"
            :disabled="!logs.length"
            @click="downloadLogs"
          >
            <Download />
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
          byProcess ? '按进程和目标分组的实时日志，最近活跃的在顶部' : '实时日志列表，最新日志在顶部'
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
            'is-process-start': 'kind' in item && item.kind === 'process',
            'is-process-end': groupedRows.processEnds.has(item),
            'is-target-start': 'kind' in item && item.kind !== 'process',
            'is-target-end': groupedRows.targetEnds.has(item),
          }"
        >
          <div class="zd-log-tree-content">
            <MobileLogRow
              v-if="'seq' in item"
              class="is-nested"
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
            variant="glass"
            size="sm"
            class="zd-mobile-button-soft"
            @click="query = ''"
          >
            清空搜索
          </Button>
        </MobileEmptyState>
      </section>
    </MobileReveal>

    <button
      v-if="filteredLogs.length && showJumpToLatest"
      type="button"
      class="zd-log-jump zd-mobile-button-primary"
      @touchstart="startJumpTap"
      @touchcancel="tapStart = undefined"
      @touchend="endJumpTap"
      @click="jumpToLatest"
    >
      <ArrowUpToLine class="size-3.5" />
      回到最新
    </button>
  </MobileAppPage>
</template>

<style scoped>
.zd-logs-controls {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 10px;
}

.zd-logs-controls :deep(.zd-mobile-search) {
  min-height: 40px;
  border-radius: var(--zinc-control);
}

.zd-logs-topline {
  display: flex;
  min-width: 0;
  min-height: 26px;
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
  gap: 5px;
  padding: 1px 4px 1px 8px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  background: var(--zd-muted);
  font-size: 10px;
  line-height: 14px;
  white-space: nowrap;
}

.zd-logs-follow :deep(.zd-mobile-switch) {
  width: 40px;
  height: 24px;
  padding: 2px;
}

.zd-logs-follow :deep(.zd-mobile-switch-thumb) {
  width: 18px;
  height: 18px;
}

.zd-logs-follow :deep(.zd-mobile-switch[data-state='checked'] .zd-mobile-switch-thumb) {
  transform: translateX(16px);
}

.zd-logs-view {
  margin-bottom: 6px;
}

.zd-logs-segments {
  min-width: 0;
}

.zd-logs-segments :deep(.zd-mobile-chip-scroll) {
  gap: 2px;
  margin-inline: 0;
  padding: 2px;
  border-radius: var(--zinc-control);
  scroll-padding-inline: 2px;
}

.zd-logs-segments :deep(.zd-mobile-chip) {
  position: relative;
  min-height: 24px;
  flex: 1 0 auto;
  justify-content: center;
  padding-inline: 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}

/* Include the inset above and below each segment in its tap target. */
.zd-logs-segments :deep(.zd-mobile-chip::after) {
  position: absolute;
  inset: -3px 0;
  content: '';
}

.zd-logs-segments :deep(.zd-mobile-chip.is-active) {
  box-shadow: none;
}

.zd-logs-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.zd-log-action {
  min-height: 32px;
  padding: 0 4px;
  border-radius: var(--zinc-control);
  font-size: 10.5px;
}

.zd-logs-results {
  min-width: 0;
}

/* Adjacent virtual rows share the two card surfaces. Space belongs only
   between targets or processes, never between a header and its logs. */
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
  background: var(--zd-inset);
}

.is-target-start .zd-log-tree-content {
  border-top-left-radius: var(--zinc-radius);
  border-top-right-radius: var(--zinc-radius);
}

.is-target-start .zd-log-tree-content::before {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-end: 100%;
  width: calc(var(--tree-indent) - var(--tree-line));
  height: 1px;
  background: var(--zd-border);
  content: '';
}

.zd-log-tree-row.is-target-end {
  padding-bottom: var(--tree-gap);
}

.is-target-end .zd-log-tree-content {
  border-bottom-right-radius: var(--zinc-radius);
  border-bottom-left-radius: var(--zinc-radius);
}

.zd-log-jump {
  position: fixed;
  touch-action: none;
  right: max(16px, calc((100vw - 460px) / 2 + 16px));
  bottom: calc(86px + env(safe-area-inset-bottom, 0px));
  z-index: 2;
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 5px;
  padding: 0 12px;
  border-width: 1px;
  border-radius: var(--zinc-control);
  font-size: 11px;
  line-height: 16px;
  font-weight: 650;
}

.zd-log-jump:active {
  transform: scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .zd-log-jump:active {
    transform: none;
  }
}
</style>
