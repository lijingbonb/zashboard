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
  switch (connectionStatus.value) {
    case 'connected':
      return '已连接'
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

const backendTypeLabel = computed(() => {
  if (!activeBackend.value) return ''
  return activeBackend.value.type === 'dae' ? 'DAE' : 'Clash API'
})

const versionText = computed(() => {
  if (connectionStatus.value !== 'connected') return ''
  return typeof version.value === 'string' ? version.value.trim() : ''
})

const modeLabel = computed(() => {
  const mode = (configs.value?.mode ?? '').trim().toLowerCase()
  if (!mode) return ''
  if (mode === 'rule') return '规则'
  if (mode === 'global') return '全局'
  if (mode === 'direct') return '直连'
  return mode
})

const latencyLabel = computed(() => {
  if (connectionStatus.value === 'connected' && backendProbe.value) {
    return `${Math.max(0, Math.round(backendProbe.value.latency))} ms`
  }
  if (connectionStatus.value === 'probing') return '探测中'
  if (connectionStatus.value === 'failed') return '不可用'
  return '等待配置'
})

const subtitle = computed(() => {
  if (!activeBackend.value) {
    return backendList.value.length
      ? `已保存 ${backendList.value.length} 个后端，选择一个或添加新的后端。`
      : '添加后端后即可连接并管理核心。'
  }
  return `已保存 ${backendList.value.length} 个后端 · 切换会重建实时会话`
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
        <p class="zd-mobile-card-kicker">Backend</p>
        <h2 class="zd-mobile-card-title">后端配置</h2>
        <p class="zd-mobile-card-subtitle">
          {{ subtitle }}
        </p>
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
          <div class="zd-mobile-settings-backend-title-row">
            <p class="zd-mobile-settings-backend-name">
              {{ backendName }}
            </p>
            <span class="zd-mobile-pill">
              {{ backendTypeLabel }}
            </span>
          </div>
          <p class="zd-mobile-settings-backend-subtitle">
            {{
              versionText || (connectionStatus === 'probing' ? '正在识别核心版本' : '等待核心响应')
            }}
          </p>
        </div>
      </div>

      <div class="zd-mobile-detail-list zd-mobile-settings-backend-details">
        <div class="zd-mobile-detail-row">
          <span class="zd-mobile-detail-label">后端地址</span>
          <span class="zd-mobile-detail-value">
            {{ getHostFromBackend(activeBackend) }}
          </span>
        </div>
        <div class="zd-mobile-detail-row">
          <span class="zd-mobile-detail-label">核心版本</span>
          <span class="zd-mobile-detail-value">
            {{ versionText || '未读取' }}
          </span>
        </div>
        <div class="zd-mobile-detail-row">
          <span class="zd-mobile-detail-label">运行模式</span>
          <span class="zd-mobile-detail-value">
            {{ modeLabel || '等待配置' }}
          </span>
        </div>
        <div class="zd-mobile-detail-row">
          <span class="zd-mobile-detail-label">接口响应</span>
          <span class="zd-mobile-detail-value zd-mobile-numeric">
            {{ latencyLabel }}
          </span>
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

.zd-mobile-settings-backend-hero {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
  margin-top: 14px;
  padding: 12px;
  border: 1px solid var(--zd-divider);
  border-radius: 17px;
  background: var(--zd-muted);
}

.zd-mobile-settings-backend-title-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
}

.zd-mobile-settings-backend-name {
  overflow: hidden;
  margin: 0;
  color: var(--zd-text);
  font-size: 14px;
  line-height: 20px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-backend-subtitle {
  overflow: hidden;
  margin: 2px 0 0;
  color: var(--zd-text-3);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-backend-details {
  margin-top: 10px;
}

.zd-mobile-settings-backend-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.zd-mobile-settings-card-button {
  min-width: 104px;
  min-height: 42px;
  flex: 1 1 104px;
  padding: 0 12px;
  border-radius: 14px;
  font-size: 12px;
  font-weight: 600;
}

.zd-mobile-settings-empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
</style>
