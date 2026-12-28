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
import MobileLogRow from '@/components/mobile-logs/MobileLogRow.vue'
import { Button } from '@/components/ui/button'
import { LOG_LEVEL } from '@/constant'
import type { LogWithSeq } from '@/types'
import { ArrowUpToLine, Download, Logs, Pause, Play, SearchX, Trash2 } from '@lucide/vue'
import dayjs from 'dayjs'
import { computed, ref, watch } from 'vue'

const FOLLOW_THRESHOLD = 8
const logKey = (log: LogWithSeq) => log.seq
const LEVEL_LABELS: Record<string, string> = {
  [LOG_LEVEL.Trace]: 'TRACE',
  [LOG_LEVEL.Debug]: 'DEBUG',
  [LOG_LEVEL.Info]: 'INFO',
  [LOG_LEVEL.Warning]: 'WARN',
  [LOG_LEVEL.Error]: 'ERROR',
  [LOG_LEVEL.Silent]: 'SILENT',
}

const query = ref('')
const listRef = ref<HTMLElement | null>(null)
const followLatest = ref(true)
const showJumpToLatest = ref(false)

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
const levelOptions = computed<MobileFilterOption<string>[]>(() =>
  supportedLogLevels.value.map((level) => ({
    value: level,
    label: LEVEL_LABELS[level] ?? level.toUpperCase(),
  })),
)
const filteredLogs = computed(() => {
  const keyword = normalizedQuery.value
  if (!keyword) return logs.value
  return logs.value.filter((log) => {
    return (
      log.payload.toLowerCase().includes(keyword) ||
      log.type.toLowerCase().includes(keyword) ||
      log.time.toLowerCase().includes(keyword) ||
      `#${log.seq}`.includes(keyword)
    )
  })
})

const scrollToLatest = () => {
  followLatest.value = true
  showJumpToLatest.value = false
  if (listRef.value) listRef.value.scrollTop = 0
}

const handleScroll = () => {
  const element = listRef.value
  if (!element) return
  const atLatest = element.scrollTop <= FOLLOW_THRESHOLD
  followLatest.value = atLatest
  showJumpToLatest.value = !atLatest
}

const setFollowLatest = (value: boolean) => {
  followLatest.value = value
  if (value) {
    scrollToLatest()
    return
  }
  showJumpToLatest.value = (listRef.value?.scrollTop ?? 0) > FOLLOW_THRESHOLD
}

const changeLevel = (level: string) => {
  if (level === logLevel.value) return
  logLevel.value = level
  initLogs()
  scrollToLatest()
}

const togglePause = () => {
  isPaused.value = !isPaused.value
}

const clearLogs = () => {
  logs.value = []
  initLogs()
  scrollToLatest()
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

watch(query, scrollToLatest)
</script>

<template>
  <MobileAppPage active="logs">
    <MobileReveal :index="0">
      <MobilePageHeader
        title="实时日志"
        subtitle="查看后端实时输出，支持暂停、筛选与下载"
        :icon="Logs"
      >
        <template #actions>
          <span
            class="zd-mobile-pill"
            :data-tone="isPaused ? 'medium' : 'info'"
          >
            <span
              class="zd-live-dot size-1.5 rounded-full"
              :class="isPaused ? 'is-idle' : 'is-live'"
            />
            {{ isPaused ? 'PAUSED' : 'LIVE' }}
          </span>
        </template>
      </MobilePageHeader>
    </MobileReveal>

    <MobileReveal :index="1">
      <section class="zd-mobile-card zd-logs-controls">
        <div class="zd-logs-controls-head">
          <div class="min-w-0">
            <p class="zd-mobile-card-kicker">Stream Controls</p>
            <h2 class="zd-mobile-card-title">筛选与操作</h2>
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

        <div class="zd-logs-level">
          <span class="zd-logs-filter-label">最低日志级别</span>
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

    <div class="zd-mobile-section-label">
      <span>实时日志</span>
      <small>{{ filteredLogs.length }} / {{ logs.length }} · 最新在顶部</small>
    </div>

    <MobileReveal
      :index="2"
      class="zd-logs-results"
    >
      <section
        v-if="filteredLogs.length"
        class="zd-mobile-card zd-log-viewport-card"
      >
        <div
          ref="listRef"
          class="zd-log-viewport"
          tabindex="0"
          aria-label="实时日志列表，最新日志在顶部"
          @scroll.passive="handleScroll"
        >
          <MobileVirtualList
            v-slot="{ item }"
            :items="filteredLogs"
            :item-key="logKey"
            :estimate-size="88"
            :scroll-element="listRef"
            :keep-position="!followLatest"
          >
            <MobileLogRow :log="item" />
          </MobileVirtualList>
        </div>

        <button
          v-if="showJumpToLatest"
          type="button"
          class="zd-log-jump zd-mobile-button-primary"
          @click="scrollToLatest"
        >
          <ArrowUpToLine class="size-3.5" />
          回到最新
        </button>
      </section>

      <section
        v-else
        class="zd-mobile-card"
      >
        <MobileEmptyState
          :icon="logs.length ? SearchX : Logs"
          :title="logs.length ? '没有匹配的日志' : '暂无实时日志'"
          :description="logs.length ? '换个关键词再试试。' : '后端产生新日志后会实时显示在这里。'"
        >
          <Button
            v-if="logs.length"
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
  </MobileAppPage>
</template>

<style scoped>
.zd-logs-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
}

.zd-logs-controls-head {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.zd-logs-follow {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  padding: 4px 5px 4px 10px;
  border: 1px solid var(--zd-border);
  border-radius: 15px;
  color: var(--zd-text-2);
  background: var(--zd-muted);
  font-size: 10.5px;
  line-height: 16px;
  white-space: nowrap;
}

.zd-logs-level {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}

.zd-logs-filter-label {
  padding-left: 2px;
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 14px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.zd-logs-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.zd-log-action {
  min-height: 40px;
  padding: 0 8px;
  border-radius: 14px;
  font-size: 11.5px;
}

.zd-logs-results {
  min-width: 0;
}

.zd-log-viewport-card {
  position: relative;
  overflow: hidden;
}

.zd-log-viewport {
  height: clamp(300px, 52dvh, 560px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-color: var(--zd-border-strong) transparent;
  scrollbar-width: thin;
}

.zd-log-viewport::-webkit-scrollbar {
  width: 5px;
}

.zd-log-viewport::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: var(--zd-border-strong);
}

.zd-log-viewport:focus-visible {
  outline: 2px solid var(--zd-cyan);
  outline-offset: -2px;
}

.zd-log-jump {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 5px;
  padding: 0 12px;
  border-width: 1px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 16px;
  font-weight: 650;
}

.zd-log-jump:active {
  transform: scale(0.97);
}

@media (max-width: 340px) {
  .zd-logs-controls-head {
    flex-direction: column;
  }

  .zd-logs-follow {
    align-self: stretch;
    justify-content: space-between;
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-log-jump:active {
    transform: none;
  }
}
</style>
