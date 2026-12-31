<script setup lang="ts">
import MobileBadge from '@/components/mobile-app/MobileBadge.vue'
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
              <MobileBadge>
                {{ backendTypeLabel(backend) }}
              </MobileBadge>
            </div>
            <p class="zd-mobile-settings-backend-option-meta">
              {{ getHostFromBackend(backend) }}
            </p>
            <div class="zd-mobile-settings-backend-option-status">
              <MobileBadge
                :variant="stateCopy(stateOf(backend.uuid).status).tone === 'high' ? 'destructive' : 'secondary'"
              >
                {{ stateCopy(stateOf(backend.uuid).status).label }}
              </MobileBadge>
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
              variant="outline"
              size="icon"
              :aria-label="`编辑 ${backendLabel(backend)}`"
              @click="$emit('edit', backend.uuid)"
            >
              <SquarePen
                data-icon="inline-start"
                aria-hidden="true"
              />
            </Button>

            <MobileBadge
              v-if="backend.uuid === activeUuid"
              variant="secondary"
            >
              当前
            </MobileBadge>
            <Button
              v-else
              type="button"
              variant="outline"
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
          variant="outline"
          :disabled="isProbing"
          @click="handleRefresh"
        >
          <RefreshCw
            data-icon="inline-start"
            :class="{ 'zd-spin': isProbing }"
            aria-hidden="true"
          />
          {{ isProbing ? '探测中' : '刷新状态' }}
        </Button>
        <Button
          type="button"
          variant="primary"
          @click="$emit('create')"
        >
          <Plus
            data-icon="inline-start"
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
          variant="primary"
          @click="$emit('create')"
        >
          <Plus
            data-icon="inline-start"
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
  gap: 16px;
}

.zd-mobile-settings-backend-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.zd-mobile-settings-backend-option {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-mobile-settings-backend-option.is-active {
  border-color: var(--zd-selected-border);
  background: var(--zd-selected);
  box-shadow: var(--zd-shadow-sm);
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
  gap: 8px;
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
  gap: 8px;
  margin-top: 8px;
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
  gap: 8px;
}

.zd-mobile-settings-backend-sheet-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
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
