<script setup lang="ts">
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { useBackendListProbe } from '@/composables/use-backend-list-probe'
import { getHostFromBackend, getLabelFromBackend } from '@/helper/utils'
import { activeUuid, backendList } from '@/store/setup'
import type { Backend } from '@/types'
import { Plus, RefreshCw, Server, SquarePen } from '@lucide/vue'
import { computed } from 'vue'

type ProbeStatus = 'online' | 'offline' | 'checking' | 'idle'

const STATUS_COPY: Record<ProbeStatus, { label: string; tone?: string }> = {
  online: { label: '在线', tone: 'good' },
  offline: { label: '离线', tone: 'high' },
  checking: { label: '探测中', tone: 'info' },
  idle: { label: '未探测' },
}

const open = defineModel<boolean>('open', { default: false })

defineEmits<{
  select: [backend: Backend]
  create: []
  edit: [uuid: string]
}>()

const { stateOf, refresh } = useBackendListProbe(open)

const isProbing = computed(() =>
  backendList.value.some((backend) => stateOf.value(backend.uuid).status === 'checking'),
)

const backendLabel = (backend: Backend) => getLabelFromBackend(backend)

const backendTypeLabel = (backend: Backend) => (backend.type === 'dae' ? 'DAE' : 'Clash API')

const stateCopy = (status: ProbeStatus) => STATUS_COPY[status]

const latencyLabel = (latency: number) => `${Math.max(0, Math.round(latency))} ms`

const handleRefresh = () => {
  if (isProbing.value) return
  refresh()
}
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="切换后端"
    description="切换后会重建当前会话，实时连接与统计会重新加载。"
  >
    <div
      v-if="backendList.length"
      class="zd-mobile-settings-backend-sheet"
    >
      <div class="zd-mobile-settings-backend-list">
        <article
          v-for="backend in backendList"
          :key="backend.uuid"
          class="zd-mobile-settings-backend-option"
          :class="{ 'is-active': backend.uuid === activeUuid }"
        >
          <span
            class="zd-mobile-settings-status-dot"
            :data-status="stateOf(backend.uuid).status"
            aria-hidden="true"
          />

          <div class="min-w-0 flex-1">
            <div class="zd-mobile-settings-backend-option-heading">
              <p class="zd-mobile-settings-backend-option-name">
                {{ backendLabel(backend) }}
              </p>
              <span class="zd-mobile-pill">
                {{ backendTypeLabel(backend) }}
              </span>
            </div>
            <p class="zd-mobile-settings-backend-option-meta">
              {{ getHostFromBackend(backend) }}
            </p>
            <div class="zd-mobile-settings-backend-option-status">
              <span
                class="zd-mobile-pill"
                :data-tone="stateCopy(stateOf(backend.uuid).status).tone"
              >
                {{ stateCopy(stateOf(backend.uuid).status).label }}
              </span>
              <span
                v-if="stateOf(backend.uuid).status === 'online'"
                class="zd-mobile-settings-backend-latency zd-mobile-numeric"
              >
                {{ latencyLabel(stateOf(backend.uuid).latency) }}
              </span>
            </div>
          </div>

          <div class="zd-mobile-settings-backend-option-actions">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              class="zd-mobile-settings-icon-button"
              :aria-label="`编辑 ${backendLabel(backend)}`"
              @click="$emit('edit', backend.uuid)"
            >
              <SquarePen
                class="size-4"
                aria-hidden="true"
              />
            </Button>

            <span
              v-if="backend.uuid === activeUuid"
              class="zd-mobile-pill"
              data-tone="good"
            >
              当前
            </span>
            <Button
              v-else
              type="button"
              variant="ghost"
              size="sm"
              class="zd-mobile-settings-small-button zd-mobile-button-soft"
              @click="$emit('select', backend)"
            >
              切换
            </Button>
          </div>
        </article>
      </div>

      <div class="zd-mobile-settings-backend-sheet-actions">
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-sheet-button zd-mobile-button-soft"
          :disabled="isProbing"
          @click="handleRefresh"
        >
          <RefreshCw
            class="size-4"
            :class="{ 'zd-spin': isProbing }"
            aria-hidden="true"
          />
          {{ isProbing ? '探测中' : '刷新状态' }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-sheet-button zd-mobile-button-primary"
          @click="$emit('create')"
        >
          <Plus
            class="size-4"
            aria-hidden="true"
          />
          添加后端
        </Button>
      </div>
    </div>

    <div v-else>
      <MobileEmptyState
        :icon="Server"
        title="还没有后端"
        description="添加一个 Clash API 或 DAE 后端后再开始使用。"
      >
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-empty-button zd-mobile-button-primary"
          @click="$emit('create')"
        >
          <Plus
            class="size-4"
            aria-hidden="true"
          />
          添加后端
        </Button>
      </MobileEmptyState>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-mobile-settings-backend-sheet {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zd-mobile-settings-backend-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.zd-mobile-settings-backend-option {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
  padding: 11px;
  border: 1px solid var(--zd-border);
  border-radius: 17px;
  background: var(--zd-muted);
}

.zd-mobile-settings-backend-option.is-active {
  border-color: var(--zd-selected-border);
  background: var(--zd-selected);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.zd-mobile-settings-status-dot {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--zd-text-3);
}

.zd-mobile-settings-status-dot[data-status='online'] {
  background: var(--zd-success);
  box-shadow:
    0 0 0 4px rgba(99, 230, 180, 0.1),
    0 0 10px rgba(99, 230, 180, 0.55);
}

.zd-mobile-settings-status-dot[data-status='offline'] {
  background: var(--zd-danger);
}

.zd-mobile-settings-status-dot[data-status='checking'] {
  background: var(--zd-cyan);
  animation: zd-breathe 1.5s ease-in-out infinite;
}

.zd-mobile-settings-backend-option-heading {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}

.zd-mobile-settings-backend-option-name {
  overflow: hidden;
  margin: 0;
  color: var(--zd-text);
  font-size: 13px;
  line-height: 18px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-backend-option-meta {
  overflow: hidden;
  margin: 2px 0 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-backend-option-status {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 7px;
}

.zd-mobile-settings-backend-latency {
  color: var(--zd-text-2);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-mobile-settings-backend-option-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
}

.zd-mobile-settings-icon-button {
  width: 36px;
  height: 36px;
  border: 1px solid var(--zd-border);
  border-radius: 12px;
  color: var(--zd-text-2);
  background: rgba(137, 165, 255, 0.06);
}

.zd-mobile-settings-small-button {
  min-width: 54px;
  height: 36px;
  padding: 0 11px;
  border-radius: 12px;
  font-size: 11.5px;
}

.zd-mobile-settings-backend-sheet-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.zd-mobile-settings-sheet-button,
.zd-mobile-settings-empty-button {
  min-height: 46px;
  border-radius: 15px;
  font-size: 13px;
  font-weight: 620;
}

.zd-mobile-settings-empty-button {
  min-width: 144px;
}

@media (max-width: 360px) {
  .zd-mobile-settings-backend-option {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .zd-mobile-settings-backend-option-actions {
    width: 100%;
    justify-content: flex-end;
    padding-left: 18px;
  }
}
</style>
