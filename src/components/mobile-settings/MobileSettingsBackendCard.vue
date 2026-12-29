<script setup lang="ts">
import { configs } from '@/assembly/config'
import { backendProbe, version } from '@/assembly/version'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import type { DashboardConnectionStatus } from '@/components/mobile-dashboard/types'
import MobileSettingsBackendSheet from '@/components/mobile-settings/MobileSettingsBackendSheet.vue'
import MobileSettingsConfirmSheet from '@/components/mobile-settings/MobileSettingsConfirmSheet.vue'
import { Button } from '@/components/ui/button'
import { getHostFromBackend, getLabelFromBackend } from '@/helper/utils'
import { activeBackend, backendList, openBackendManager, setActiveBackend } from '@/store/setup'
import type { Backend } from '@/types'
import { ChevronRight, Plus, Server, SquarePen } from '@lucide/vue'
import { computed, nextTick, ref } from 'vue'

const switchSheetOpen = ref(false)
const confirmOpen = ref(false)
const pendingSwitch = ref<Backend | null>(null)

const connectionStatus = computed<DashboardConnectionStatus>(() => {
  const backend = activeBackend.value
  if (!backend) return 'unconfigured'

  const probe = backendProbe.value
  if (!probe || probe.uuid !== backend.uuid) return 'probing'
  if (probe.status === 'connected') return 'connected'
  if (probe.status === 'failed') return 'failed'
  return 'probing'
})

const statusLabel = computed(() => {
  const probe = backendProbe.value
  switch (connectionStatus.value) {
    case 'connected':
      return probe ? `已连接 · ${Math.max(0, Math.round(probe.latency))} ms` : '已连接'
    case 'probing':
      return '连接中'
    case 'failed':
      return '离线'
    default:
      return '未配置'
  }
})

const statusTone = computed(() => {
  switch (connectionStatus.value) {
    case 'connected':
      return 'good'
    case 'probing':
      return 'info'
    case 'failed':
      return 'high'
    default:
      return undefined
  }
})

const backendName = computed(() =>
  activeBackend.value ? getLabelFromBackend(activeBackend.value) : '',
)

const modeLabel = computed(() => {
  const mode = (configs.value?.mode ?? '').trim().toLowerCase()
  if (mode === 'rule') return '规则模式'
  if (mode === 'global') return '全局模式'
  if (mode === 'direct') return '直连模式'
  return mode
})

const backendSummary = computed(() => {
  const backend = activeBackend.value
  if (!backend) return ''
  const host = getHostFromBackend(backend)
  const parts = [backend.type === 'dae' ? 'DAE' : 'Clash API']
  if (host !== backendName.value) parts.unshift(host)
  if (connectionStatus.value === 'connected') {
    if (typeof version.value === 'string' && version.value.trim()) parts.push(version.value.trim())
    if (modeLabel.value) parts.push(modeLabel.value)
  }
  return parts.join(' · ')
})

const pendingBackendName = computed(() =>
  pendingSwitch.value ? getLabelFromBackend(pendingSwitch.value) : '',
)

const addBackend = () => {
  switchSheetOpen.value = false
  openBackendManager({ mode: 'create' })
}

const editBackend = (uuid: string) => {
  switchSheetOpen.value = false
  openBackendManager({ mode: 'edit', uuid })
}

const editActiveBackend = () => {
  if (!activeBackend.value) return
  editBackend(activeBackend.value.uuid)
}

const openSwitchSheet = () => {
  switchSheetOpen.value = true
}

const requestSwitch = (backend: Backend) => {
  if (backend.uuid === activeBackend.value?.uuid) return
  pendingSwitch.value = backend
  switchSheetOpen.value = false
  nextTick(() => {
    confirmOpen.value = true
  })
}

const confirmSwitch = () => {
  if (!pendingSwitch.value) return
  setActiveBackend(pendingSwitch.value.uuid)
  pendingSwitch.value = null
  confirmOpen.value = false
}
</script>

<template>
  <section class="zd-mobile-card zd-mobile-card-pad zd-mobile-settings-backend-card">
    <header class="zd-mobile-card-header">
      <div class="zd-mobile-card-heading">
        <h2 class="zd-mobile-card-title">后端配置</h2>
        <span class="zd-mobile-settings-hint">已保存 {{ backendList.length }} 个后端</span>
      </div>
      <span
        class="zd-mobile-pill"
        :data-tone="statusTone"
      >
        {{ statusLabel }}
      </span>
    </header>

    <template v-if="activeBackend">
      <div class="zd-mobile-settings-backend-hero">
        <span class="zd-mobile-row-icon">
          <Server
            class="size-[18px]"
            aria-hidden="true"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p
            class="zd-mobile-settings-backend-name"
            :title="backendName"
          >
            {{ backendName }}
          </p>
          <p class="zd-mobile-settings-backend-subtitle">{{ backendSummary }}</p>
        </div>
      </div>

      <div class="zd-mobile-settings-backend-actions">
        <Button
          v-if="backendList.length > 1"
          type="button"
          variant="ghost"
          class="zd-mobile-settings-card-button zd-mobile-button-primary"
          @click="openSwitchSheet"
        >
          <ChevronRight
            class="size-4"
            aria-hidden="true"
          />
          切换后端
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-card-button zd-mobile-button-soft"
          @click="editActiveBackend"
        >
          <SquarePen
            class="size-4"
            aria-hidden="true"
          />
          编辑当前
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-card-button zd-mobile-button-soft"
          @click="addBackend"
        >
          <Plus
            class="size-4"
            aria-hidden="true"
          />
          添加后端
        </Button>
      </div>
    </template>

    <template v-else>
      <MobileEmptyState
        :icon="Server"
        title="尚未配置后端"
        :description="
          backendList.length
            ? '可以从已保存的后端中选择，也可以新建一个。'
            : '添加一个 Clash API 或 DAE 后端后再开始使用。'
        "
      >
        <div class="zd-mobile-settings-empty-actions">
          <Button
            v-if="backendList.length"
            type="button"
            variant="ghost"
            class="zd-mobile-settings-card-button zd-mobile-button-soft"
            @click="openSwitchSheet"
          >
            选择后端
          </Button>
          <Button
            type="button"
            variant="ghost"
            class="zd-mobile-settings-card-button zd-mobile-button-primary"
            @click="addBackend"
          >
            <Plus
              class="size-4"
              aria-hidden="true"
            />
            添加后端
          </Button>
        </div>
      </MobileEmptyState>
    </template>

    <MobileSettingsBackendSheet
      v-model:open="switchSheetOpen"
      @select="requestSwitch"
      @create="addBackend"
      @edit="editBackend"
    />

    <MobileSettingsConfirmSheet
      v-model:open="confirmOpen"
      title="切换后端"
      :description="`切换到 ${pendingBackendName} 后会重建当前会话，实时连接与统计将重新加载。`"
      confirm-label="切换后端"
      @confirm="confirmSwitch"
    />
  </section>
</template>

<style scoped>
.zd-mobile-settings-backend-card {
  background:
    radial-gradient(circle at 96% 0%, rgba(102, 224, 255, 0.11), transparent 35%),
    var(--zd-glass-strong);
}

.zd-mobile-card-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
}

.zd-mobile-settings-backend-hero {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  padding: 2px 0;
}

.zd-mobile-settings-backend-hero .zd-mobile-row-icon {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: var(--zd-selected);
}

.zd-mobile-settings-backend-name {
  overflow: hidden;
  margin: 0;
  color: var(--zd-text);
  font-size: 14px;
  line-height: 19px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-backend-subtitle {
  margin: 1px 0 0;
  color: var(--zd-text-2);
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 550;
  overflow-wrap: anywhere;
}

.zd-mobile-settings-backend-actions {
  display: flex;
  gap: 6px;
  margin: 7px 0 2px;
}

.zd-mobile-settings-card-button {
  min-width: 0;
  height: 36px;
  flex: 1;
  gap: 5px;
  padding: 0 4px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 650;
}

.zd-mobile-settings-card-button svg {
  width: 15px;
  height: 15px;
}

.zd-mobile-button-soft svg {
  color: var(--zd-cyan);
}

.zd-mobile-settings-empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}

@media (max-width: 340px) {
  .zd-mobile-settings-card-button {
    font-size: 11.5px;
  }
}
</style>
