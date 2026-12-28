<script setup lang="ts">
import { can } from '@/assembly/backend'
import { daeCapabilities } from '@/assembly/capabilities'
import { configs, updateConfigs } from '@/assembly/config'
import { backendProbe } from '@/assembly/version'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import MobileSettingsConfirmSheet from '@/components/mobile-settings/MobileSettingsConfirmSheet.vue'
import MobileSettingsPortsSheet from '@/components/mobile-settings/MobileSettingsPortsSheet.vue'
import { Button } from '@/components/ui/button'
import { BACKEND_ITEM_KEYS } from '@/config/settings-items'
import { TUN_STACK } from '@/constant'
import { backendActions, type BackendAction } from '@/helper/backend-actions'
import { notifyActionPending, showNotification } from '@/helper/notification'
import { notifyRequestError } from '@/helper/request-error'
import { activeBackend } from '@/store/setup'
import {
  Activity,
  ArrowRight,
  Database,
  Info,
  LoaderCircle,
  Route,
  Server,
  ShieldOff,
  Wrench,
} from '@lucide/vue'
import { computed, nextTick, ref, watch, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

type PortKey = 'mixed-port' | 'port' | 'socks-port' | 'redir-port' | 'tproxy-port'

type PortValues = Record<PortKey, number>

type ConfigPatch = Record<string, string | boolean | number | object>

type ConfirmRequest = {
  title: string
  description: string
  confirmLabel: string
  tone?: 'default' | 'danger'
  run: () => void | Promise<void>
}

type CapabilityLink = {
  key: string
  title: string
  description: string
  icon: Component
  run: () => void
}

const { t } = useI18n()
const router = useRouter()

const k = BACKEND_ITEM_KEYS
const DEFAULT_MODES = ['direct', 'rule', 'global']

const ports = [
  { key: 'mixed-port', label: '混合', short: 'Mixed' },
  { key: 'port', label: 'HTTP', short: 'HTTP' },
  { key: 'socks-port', label: 'SOCKS', short: 'SOCKS' },
  { key: 'redir-port', label: '重定向', short: 'Redir' },
  { key: 'tproxy-port', label: 'TProxy', short: 'TProxy' },
] as const satisfies ReadonlyArray<{ key: PortKey; label: string; short: string }>

const MODE_LABELS: Record<string, string> = {
  rule: '规则',
  global: '全局',
  direct: '直连',
}

const portsOpen = ref(false)
const confirmOpen = ref(false)
const confirmBusy = ref(false)
const configBusy = ref(false)
const pendingConfirm = ref<ConfirmRequest | null>(null)

const connected = computed(() => {
  const backend = activeBackend.value
  const probe = backendProbe.value
  return !!backend && probe?.uuid === backend.uuid && probe.status === 'connected'
})

const configPatchAvailable = computed(() => can('configPatch'))
const tunDisabled = computed(() => Boolean(activeBackend.value?.disableTunMode))
const daeGeodataAvailable = computed(
  () => daeCapabilities.value?.resources.geodata?.available === true,
)

const currentMode = computed(() => (configs.value?.mode ?? '').trim())

const modeOptions = computed(() => {
  const configuredModes = configs.value?.['mode-list']?.length
    ? configs.value['mode-list']
    : configs.value?.modes?.length
      ? configs.value.modes
      : DEFAULT_MODES
  const options = [...configuredModes]
  if (currentMode.value && !options.includes(currentMode.value)) {
    options.push(currentMode.value)
  }
  return options
})

const currentStack = computed(() => configs.value?.tun?.stack ?? '')

const stackOptions = computed(() => {
  const options = Object.values(TUN_STACK)
  if (currentStack.value && !options.includes(currentStack.value as TUN_STACK)) {
    options.push(currentStack.value as TUN_STACK)
  }
  return options
})

const portValues = computed<PortValues>(() => ({
  'mixed-port': configs.value?.['mixed-port'] ?? 0,
  port: configs.value?.port ?? 0,
  'socks-port': configs.value?.['socks-port'] ?? 0,
  'redir-port': configs.value?.['redir-port'] ?? 0,
  'tproxy-port': configs.value?.['tproxy-port'] ?? 0,
}))

const portSummary = computed(() =>
  ports.map((port) => ({
    ...port,
    value: portValues.value[port.key],
  })),
)

const coreStatusLabel = computed(() => {
  const backend = activeBackend.value
  if (!backend) return '未配置'
  const probe = backendProbe.value
  if (!probe || probe.uuid !== backend.uuid) return '连接中'
  if (probe.status === 'connected') return '在线'
  if (probe.status === 'failed') return '离线'
  return '连接中'
})

const subtitle = computed(() => {
  if (!activeBackend.value) return '添加后端后管理核心运行参数与操作'
  return configPatchAvailable.value
    ? '运行模式、TUN、监听与核心操作'
    : '按当前后端能力提供核心操作与专用入口'
})

const coreActions = computed(() =>
  backendActions.value.filter(
    (action) => action.key !== k.flushDNSCache && action.key !== k.flushFakeIP,
  ),
)

const openLegacySetting = (settingKey: string) => {
  router.push({
    path: '/mobile-settings/section/backend',
    query: { setting: settingKey },
  })
}

const capabilityLinks = computed<CapabilityLink[]>(() => {
  const links: CapabilityLink[] = []

  if (can('runtimeSettings') || can('lifecycleControl') || can('datapath')) {
    links.push({
      key: 'dae-runtime',
      title: 'Runtime 与生命周期',
      description: '查看运行状态、运行参数，并执行暂停或恢复',
      icon: Activity,
      run: () => openLegacySetting(k.daeRuntime),
    })
  }

  if (can('geodataSettings') || daeGeodataAvailable.value) {
    links.push({
      key: 'dae-geodata',
      title: 'Geo 数据',
      description: '查看资源状态，配置来源并执行更新',
      icon: Database,
      run: () => openLegacySetting(k.daeGeoData),
    })
  }

  if (can('routingTrace')) {
    links.push({
      key: 'dae-routing',
      title: '路由追踪',
      description: '进入规则页使用路由追踪诊断',
      icon: Route,
      run: () => router.push('/mobile-rules'),
    })
  }

  if (can('entryManage') || can('groupConfigPatch')) {
    links.push({
      key: 'dae-entries',
      title: '节点与供应商管理',
      description: '进入代理页管理条目与分组配置',
      icon: Wrench,
      run: () => router.push('/mobile-proxies'),
    })
  }

  return links
})

const modeLabel = (mode: string) => {
  const normalized = mode.trim().toLowerCase()
  if (!normalized) return '未设置'
  return MODE_LABELS[normalized] ?? mode
}

const actionLabel = (action: BackendAction) => t(action.label)

const actionDescription = (action: BackendAction) => {
  switch (action.key) {
    case k.upgradeCore:
      return '选择发布通道升级当前核心'
    case k.restartCore:
      return '重启核心进程，会短暂中断连接'
    case k.reloadConfigs:
      return '重新加载当前配置文件'
    case k.updateConfigs:
      return '通过路径或内容替换配置'
    case k.updateGeoDatabase:
      return '下载并更新 Geo 数据库'
    case k.flushSmartWeights:
      return '清除 Smart 分组已有权重'
    case k.daeConfigSources:
      return '查看、校验、保存并重载配置源'
    default:
      return '调用当前后端提供的操作'
  }
}

const actionButtonLabel = (action: BackendAction) => {
  if (action.running) return '执行中'
  switch (action.key) {
    case k.upgradeCore:
      return '升级'
    case k.restartCore:
      return '重启'
    case k.reloadConfigs:
      return '重载'
    case k.updateConfigs:
      return '替换'
    case k.updateGeoDatabase:
      return '更新'
    case k.flushSmartWeights:
      return '清空'
    case k.daeConfigSources:
      return '打开'
    default:
      return '执行'
  }
}

const applyConfigPatch = async (patch: ConfigPatch) => {
  if (configBusy.value) return
  configBusy.value = true
  const notifyKey = notifyActionPending('updateConfigs')

  try {
    await updateConfigs(patch)
    showNotification({
      key: notifyKey,
      content: 'updateConfigsSuccess',
      type: 'alert-success',
    })
  } catch (error) {
    notifyRequestError(error, notifyKey)
  } finally {
    configBusy.value = false
  }
}

const askConfirm = (request: ConfirmRequest) => {
  pendingConfirm.value = request
  confirmOpen.value = true
}

const confirmPending = async () => {
  const request = pendingConfirm.value
  if (!request || confirmBusy.value) return

  confirmBusy.value = true
  try {
    await request.run()
  } finally {
    confirmBusy.value = false
    confirmOpen.value = false
    pendingConfirm.value = null
  }
}

watch(confirmOpen, (isOpen) => {
  if (!isOpen && !confirmBusy.value) pendingConfirm.value = null
})

const askConfigChange = (
  title: string,
  description: string,
  confirmLabel: string,
  patch: ConfigPatch,
  tone: 'default' | 'danger' = 'default',
) => {
  askConfirm({
    title,
    description,
    confirmLabel,
    tone,
    run: () => applyConfigPatch(patch),
  })
}

const requestMode = (mode: string) => {
  if (configBusy.value || mode === currentMode.value) return
  askConfigChange(
    '切换运行模式',
    `将运行模式从「${modeLabel(currentMode.value)}」切换为「${modeLabel(mode)}」。`,
    `切换为${modeLabel(mode)}`,
    { mode },
  )
}

const requestTun = (enabled: boolean) => {
  if (configBusy.value || tunDisabled.value) return
  if (enabled === Boolean(configs.value?.tun?.enable)) return
  askConfigChange(
    enabled ? '启用 TUN' : '关闭 TUN',
    enabled
      ? '启用 TUN 可能创建虚拟网卡并接管系统流量，请确认当前运行环境允许。'
      : '关闭 TUN 后，将停止通过虚拟网卡接管流量。',
    enabled ? '启用 TUN' : '关闭 TUN',
    { tun: { enable: enabled } },
    enabled ? 'danger' : 'default',
  )
}

const requestTunStack = (stack: string) => {
  if (configBusy.value || tunDisabled.value || stack === currentStack.value) return
  askConfigChange(
    '切换 TUN 栈',
    `将 TUN 栈从「${currentStack.value || '未设置'}」切换为「${stack}」。`,
    '切换 TUN 栈',
    { tun: { enable: Boolean(configs.value?.tun?.enable), stack } },
  )
}

const requestAllowLan = (enabled: boolean) => {
  if (configBusy.value) return
  if (enabled === Boolean(configs.value?.['allow-lan'])) return
  askConfigChange(
    enabled ? '允许局域网访问' : '关闭局域网访问',
    enabled
      ? '开启后，同一局域网内的其他设备可能访问当前代理端口。'
      : '关闭后，其他设备将无法通过局域网连接这些端口。',
    enabled ? '允许局域网' : '关闭局域网',
    { 'allow-lan': enabled },
    enabled ? 'danger' : 'default',
  )
}

const requestPorts = (patch: Partial<PortValues>) => {
  portsOpen.value = false
  const configPatch: Record<string, number> = {}
  const changes: string[] = []

  for (const port of ports) {
    const value = patch[port.key]
    if (value === undefined) continue
    configPatch[port.key] = value
    changes.push(`${port.short} ${portValues.value[port.key]} → ${value}`)
  }

  if (!changes.length) return
  nextTick(() => {
    askConfigChange(
      '修改监听端口',
      `将修改：${changes.join('，')}。`,
      '保存端口',
      configPatch,
      'danger',
    )
  })
}

const actionConfirmDescription = (action: BackendAction) => {
  switch (action.key) {
    case k.reloadConfigs:
      return '重载会用当前配置文件重新初始化运行状态。'
    case k.updateConfigs:
      return '下一步会打开替换配置窗口；提交后将立即替换并重新加载当前配置。'
    case k.updateGeoDatabase:
      return '将下载并更新 Geo 数据库，完成后会重新加载数据。'
    case k.flushSmartWeights:
      return '将清空 Smart 分组已有权重，后续会重新学习。'
    case k.daeConfigSources:
      return '将打开配置源编辑器；保存并重载会立即影响当前运行配置。'
    default:
      return '该操作会立即作用于当前后端。'
  }
}

const handleAction = (action: BackendAction) => {
  if (action.running || configBusy.value) return

  if (action.key === k.upgradeCore || action.key === k.restartCore) {
    action.run()
    return
  }

  const danger =
    action.key === k.updateConfigs ||
    action.key === k.flushSmartWeights ||
    action.key === k.daeConfigSources

  askConfirm({
    title: actionLabel(action),
    description: actionConfirmDescription(action),
    confirmLabel: actionButtonLabel(action),
    tone: danger ? 'danger' : 'default',
    run: () => action.run(),
  })
}
</script>

<template>
  <section class="zd-mobile-card zd-mobile-card-pad zd-mobile-settings-core-card">
    <header class="zd-mobile-card-header">
      <div class="zd-mobile-card-heading">
        <p class="zd-mobile-card-kicker">Core Controls</p>
        <h2 class="zd-mobile-card-title">核心配置</h2>
        <p class="zd-mobile-card-subtitle">
          {{ subtitle }}
        </p>
      </div>
      <span
        class="zd-mobile-pill"
        :data-tone="connected ? 'good' : activeBackend ? 'info' : undefined"
      >
        {{ coreStatusLabel }}
      </span>
    </header>

    <template v-if="!activeBackend">
      <MobileEmptyState
        :icon="Server"
        title="尚未配置后端"
        description="添加后端后，这里会按核心能力显示配置项与操作入口。"
      />
    </template>

    <template v-else>
      <div
        v-if="!connected"
        class="zd-mobile-settings-notice"
      >
        <Info
          class="size-4"
          aria-hidden="true"
        />
        <div>
          <strong>等待后端连接</strong>
          <p>连接完成后会读取运行配置；部分操作可能暂时不可用。</p>
        </div>
      </div>

      <template v-if="configPatchAvailable && connected">
        <section class="zd-mobile-settings-group">
          <div class="zd-mobile-settings-group-heading">
            <span>运行模式</span>
            <small>当前 · {{ modeLabel(currentMode) }}</small>
          </div>
          <div class="zd-mobile-settings-chip-row">
            <button
              v-for="mode in modeOptions"
              :key="mode"
              type="button"
              class="zd-mobile-settings-chip"
              :class="{ 'is-active': mode === currentMode }"
              :disabled="configBusy || mode === currentMode"
              @click="requestMode(mode)"
            >
              {{ modeLabel(mode) }}
            </button>
          </div>
        </section>

        <section class="zd-mobile-settings-group">
          <div class="zd-mobile-settings-group-heading">
            <span>网络监听</span>
            <small v-if="tunDisabled">TUN 控制已禁用</small>
          </div>

          <div class="zd-mobile-settings-switch-row">
            <div class="min-w-0 flex-1">
              <p class="zd-mobile-settings-switch-title">TUN 模式</p>
              <p class="zd-mobile-settings-switch-description">
                {{
                  tunDisabled
                    ? '当前后端已禁用 TUN 控制。'
                    : '通过虚拟网卡接管流量，可能影响系统网络。'
                }}
              </p>
            </div>
            <MobileSwitch
              :model-value="Boolean(configs?.tun?.enable)"
              :disabled="tunDisabled || configBusy"
              ariaLabel="TUN 模式"
              @update:model-value="requestTun"
            />
          </div>

          <div
            v-if="!tunDisabled"
            class="zd-mobile-settings-stack-row"
          >
            <div class="zd-mobile-settings-switch-title">TUN 栈</div>
            <div class="zd-mobile-settings-chip-row">
              <button
                v-for="stack in stackOptions"
                :key="stack"
                type="button"
                class="zd-mobile-settings-chip is-compact"
                :class="{ 'is-active': stack === currentStack }"
                :disabled="configBusy || stack === currentStack"
                @click="requestTunStack(stack)"
              >
                {{ stack }}
              </button>
            </div>
          </div>

          <div class="zd-mobile-settings-switch-row">
            <div class="min-w-0 flex-1">
              <p class="zd-mobile-settings-switch-title">允许局域网访问</p>
              <p class="zd-mobile-settings-switch-description">
                允许同一局域网中的设备访问监听端口。
              </p>
            </div>
            <MobileSwitch
              :model-value="Boolean(configs?.['allow-lan'])"
              :disabled="configBusy"
              ariaLabel="允许局域网访问"
              @update:model-value="requestAllowLan"
            />
          </div>

          <div class="zd-mobile-settings-ports-block">
            <div class="zd-mobile-settings-ports-heading">
              <span>监听端口</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="zd-mobile-settings-inline-button zd-mobile-button-soft"
                :disabled="configBusy"
                @click="portsOpen = true"
              >
                编辑端口
              </Button>
            </div>
            <div class="zd-mobile-settings-port-chips">
              <span
                v-for="port in portSummary"
                :key="port.key"
                class="zd-mobile-settings-port-chip"
              >
                <small>{{ port.short }}</small>
                <strong class="zd-mobile-numeric">{{ port.value }}</strong>
              </span>
            </div>
          </div>
        </section>
      </template>

      <div
        v-else-if="connected && !configPatchAvailable"
        class="zd-mobile-settings-notice"
      >
        <Info
          class="size-4"
          aria-hidden="true"
        />
        <div>
          <strong>当前后端不支持通用配置 patch</strong>
          <p>请通过核心操作中的配置源入口，或下方专用能力入口管理运行参数。</p>
        </div>
      </div>

      <div
        v-if="tunDisabled"
        class="zd-mobile-settings-notice is-muted"
      >
        <ShieldOff
          class="size-4"
          aria-hidden="true"
        />
        <div>
          <strong>当前后端已禁用 TUN 控制</strong>
          <p>该限制来自后端配置，不会提供 TUN 开关。</p>
        </div>
      </div>

      <section
        v-if="coreActions.length"
        class="zd-mobile-settings-group"
      >
        <div class="zd-mobile-settings-group-heading">
          <span>核心操作</span>
          <small>{{ coreActions.length }} 项可用</small>
        </div>
        <div class="zd-mobile-settings-action-list">
          <div
            v-for="action in coreActions"
            :key="action.key"
            class="zd-mobile-row zd-mobile-settings-action-row"
          >
            <span class="zd-mobile-row-icon">
              <component
                :is="action.icon"
                class="size-[17px]"
                aria-hidden="true"
              />
            </span>
            <div class="zd-mobile-row-content">
              <p class="zd-mobile-row-title">
                {{ actionLabel(action) }}
              </p>
              <p class="zd-mobile-row-description">
                {{ actionDescription(action) }}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="zd-mobile-settings-action-button zd-mobile-button-soft"
              :disabled="action.running || configBusy"
              @click="handleAction(action)"
            >
              <LoaderCircle
                v-if="action.running"
                class="zd-spin size-3.5"
                aria-hidden="true"
              />
              {{ actionButtonLabel(action) }}
            </Button>
          </div>
        </div>
      </section>

      <section
        v-if="capabilityLinks.length"
        class="zd-mobile-settings-group"
      >
        <div class="zd-mobile-settings-group-heading">
          <span>DAE 扩展能力</span>
          <small>由能力接口动态提供</small>
        </div>
        <div class="zd-mobile-settings-link-list">
          <button
            v-for="link in capabilityLinks"
            :key="link.key"
            type="button"
            class="zd-mobile-settings-link-row"
            @click="link.run"
          >
            <span class="zd-mobile-row-icon">
              <component
                :is="link.icon"
                class="size-[17px]"
                aria-hidden="true"
              />
            </span>
            <span class="zd-mobile-settings-link-content">
              <span class="zd-mobile-settings-link-title">{{ link.title }}</span>
              <span class="zd-mobile-settings-link-description">{{ link.description }}</span>
            </span>
            <ArrowRight
              class="zd-mobile-settings-link-arrow size-4"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
    </template>

    <MobileSettingsPortsSheet
      v-model:open="portsOpen"
      :ports="portValues"
      @save="requestPorts"
    />

    <MobileSettingsConfirmSheet
      v-model:open="confirmOpen"
      :title="pendingConfirm?.title ?? ''"
      :description="pendingConfirm?.description ?? ''"
      :confirm-label="pendingConfirm?.confirmLabel ?? '确认'"
      :tone="pendingConfirm?.tone ?? 'default'"
      :busy="confirmBusy"
      @confirm="confirmPending"
    />
  </section>
</template>

<style scoped>
.zd-mobile-settings-core-card {
  background:
    radial-gradient(circle at 2% 0%, rgba(161, 132, 255, 0.12), transparent 34%),
    var(--zd-glass-strong);
}

.zd-mobile-settings-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-top: 13px;
  padding: 11px 12px;
  border: 1px solid rgba(102, 224, 255, 0.14);
  border-radius: 15px;
  color: var(--zd-cyan);
  background: rgba(102, 224, 255, 0.07);
}

.zd-mobile-settings-notice.is-muted {
  border-color: rgba(166, 188, 255, 0.11);
  color: var(--zd-text-2);
  background: rgba(137, 165, 255, 0.055);
}

.zd-mobile-settings-notice > svg {
  flex: 0 0 auto;
  margin-top: 1px;
}

.zd-mobile-settings-notice strong {
  display: block;
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 620;
}

.zd-mobile-settings-notice p {
  margin: 2px 0 0;
  color: var(--zd-text-2);
  font-size: 10.5px;
  line-height: 16px;
}

.zd-mobile-settings-group {
  margin-top: 15px;
  padding-top: 14px;
  border-top: 1px solid var(--zd-divider);
}

.zd-mobile-settings-group-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 9px;
  color: var(--zd-text);
  font-size: 12px;
  line-height: 17px;
  font-weight: 620;
}

.zd-mobile-settings-group-heading small {
  color: var(--zd-text-3);
  font-size: 10px;
  font-weight: 500;
}

.zd-mobile-settings-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.zd-mobile-settings-chip {
  min-height: 36px;
  padding: 0 13px;
  border: 1px solid var(--zd-border);
  border-radius: 12px;
  color: var(--zd-text-2);
  background: rgba(137, 165, 255, 0.055);
  font-size: 11.5px;
  font-weight: 570;
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background 160ms ease,
    transform 140ms ease;
}

.zd-mobile-settings-chip.is-compact {
  min-height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 10.5px;
}

.zd-mobile-settings-chip.is-active {
  border-color: var(--zd-selected-border);
  color: var(--zd-selected-text);
  background: var(--zd-selected);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.zd-mobile-settings-chip:active:not(:disabled) {
  transform: scale(0.97);
}

.zd-mobile-settings-chip:disabled {
  cursor: default;
  opacity: 0.55;
}

.zd-mobile-settings-chip.is-active:disabled {
  opacity: 0.9;
}

.zd-mobile-settings-switch-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--zd-divider);
}

.zd-mobile-settings-switch-row:first-of-type {
  border-top: 0;
  padding-top: 2px;
}

.zd-mobile-settings-switch-title {
  margin: 0;
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 580;
}

.zd-mobile-settings-switch-description {
  margin: 2px 0 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.zd-mobile-settings-stack-row {
  padding: 11px 0 12px;
  border-top: 1px solid var(--zd-divider);
}

.zd-mobile-settings-stack-row .zd-mobile-settings-chip-row {
  margin-top: 8px;
}

.zd-mobile-settings-ports-block {
  margin-top: 4px;
  padding: 11px;
  border: 1px solid var(--zd-divider);
  border-radius: 16px;
  background: rgba(137, 165, 255, 0.05);
}

.zd-mobile-settings-ports-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--zd-text);
  font-size: 12px;
  line-height: 17px;
  font-weight: 580;
}

.zd-mobile-settings-inline-button {
  height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 10.5px;
}

.zd-mobile-settings-port-chips {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 9px;
}

.zd-mobile-settings-port-chip {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 1px;
  padding: 7px 8px;
  border: 1px solid var(--zd-divider);
  border-radius: 11px;
  background: var(--zd-inset);
}

.zd-mobile-settings-port-chip small {
  color: var(--zd-text-3);
  font-size: 9px;
  line-height: 13px;
}

.zd-mobile-settings-port-chip strong {
  overflow: hidden;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-action-list,
.zd-mobile-settings-link-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: 17px;
  background: var(--zd-inset);
}

.zd-mobile-settings-action-row {
  padding: 10px 11px;
}

.zd-mobile-settings-action-row .zd-mobile-row-description {
  white-space: normal;
}

.zd-mobile-settings-action-button {
  min-width: 58px;
  height: 34px;
  padding: 0 10px;
  border-radius: 11px;
  font-size: 10.5px;
}

.zd-mobile-settings-link-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 10px 11px;
  border: 0;
  border-top: 1px solid var(--zd-divider);
  color: inherit;
  background: transparent;
  text-align: left;
}

.zd-mobile-settings-link-row:first-child {
  border-top: 0;
}

.zd-mobile-settings-link-row:active {
  background: rgba(137, 165, 255, 0.07);
}

.zd-mobile-settings-link-content {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.zd-mobile-settings-link-title {
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 580;
}

.zd-mobile-settings-link-description {
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-mobile-settings-link-arrow {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}

@media (max-width: 360px) {
  .zd-mobile-settings-port-chips {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
