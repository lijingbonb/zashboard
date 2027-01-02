<script setup lang="ts">
import { can } from '@/assembly/backend'
import { configs, updateConfigs } from '@/assembly/config'
import {
  proxyProviderHealthCheck,
  proxyProviederList,
  testProxyProviderNode,
  updateProxyProvider,
} from '@/assembly/proxies'
import SelectInput from '@/components/common/SelectInput.vue'
import MobileAlert from '@/components/mobile-app/MobileAlert.vue'
import MobileBadge from '@/components/mobile-app/MobileBadge.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSearchField from '@/components/mobile-app/MobileSearchField.vue'
import { Button } from '@/components/ui/button'
import { useMobileProxies } from '@/composables/use-mobile-proxies'
import { useMobileReadingState } from '@/composables/use-mobile-reading'
import { notifyRequestError } from '@/helper/request-error'
import type { ProxyProvider } from '@/types'
import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CloudDownload,
  Layers3,
  LoaderCircle,
  RefreshCw,
  Settings2,
  Zap,
} from '@lucide/vue'
import { computed, ref } from 'vue'
import MobileNodeNameSheet from './MobileNodeNameSheet.vue'
import MobileProxyProviderCard from './MobileProxyProviderCard.vue'
import MobileProxySettingsSheet from './MobileProxySettingsSheet.vue'

const {
  refreshProxies,
  refreshing,
  loadError,
  proxySettingsOpen,
  selectionClass,
  guardTextSelection,
} = useMobileProxies()
const { providerQuery: query, expandedProviders: expanded } = useMobileReadingState().dashboard
const nodeNameOpen = ref(false)
const nodeName = ref<string | null>(null)
const openNodeName = (name: string) => {
  nodeName.value = name
  nodeNameOpen.value = true
}

const modes: Record<string, string> = { direct: '直连', rule: '规则', global: '全局' }
const modeOptions = computed(() => {
  const config = configs.value
  const list = config['mode-list']?.length ? config['mode-list'] : config.modes
  const options = new Set(list?.length ? list : Object.keys(modes))
  if (config.mode) options.add(config.mode)
  return Array.from(options, (value) => ({ value, label: modes[value.toLowerCase()] ?? value }))
})
const changingMode = ref(false)
const setMode = async (mode: string) => {
  if (changingMode.value || !can('configPatch')) return
  changingMode.value = true
  try {
    await updateConfigs({ mode })
  } catch (error) {
    notifyRequestError(error)
  } finally {
    changingMode.value = false
  }
}

const matches = computed(() => {
  const text = query.value.trim()
  if (!text) return () => true
  try {
    const pattern = new RegExp(text, 'i')
    return (name: string) => pattern.test(name)
  } catch {
    return (name: string) => name.toLowerCase().includes(text.toLowerCase())
  }
})
const visible = computed(() =>
  proxyProviederList.value.flatMap((provider) => {
    const nodes = matches.value(provider.name)
      ? provider.proxies
      : provider.proxies.filter((node) => matches.value(node.name))
    if (!nodes.length && !matches.value(provider.name)) return []
    return [{ provider, nodes, key: provider.id ?? provider.name }]
  }),
)
const hasExpanded = computed(() => visible.value.some(({ key }) => expanded.has(key)))
const toggle = (key: string) => {
  if (expanded.has(key)) expanded.delete(key)
  else expanded.add(key)
}
const toggleAll = () => {
  const collapse = hasExpanded.value
  for (const { key } of visible.value) {
    if (collapse) expanded.delete(key)
    else expanded.add(key)
  }
}

const canUpdate = (provider: ProxyProvider) =>
  provider.vehicleType !== 'Inline' && can('proxyProviderUpdate')
const updatable = computed(() => proxyProviederList.value.filter(canUpdate))
type Action = 'update' | 'check' | 'test'
const pending = ref<{ action: Action; providers: Set<string>; node?: string; batch: boolean }>()
const busy = computed(() => refreshing.value || !!pending.value)

// A batch shares one reload, including when only some providers succeeded.
const run = async (action: Action, provider?: ProxyProvider, node?: string) => {
  if (busy.value) return
  if (action === 'check' && !can('proxyProviderHealthCheck')) return
  if (action === 'test' && (!can('latencyTest') || !provider || !node)) return
  const targets = provider ? [provider] : proxyProviederList.value
  const list = action === 'update' ? targets.filter(canUpdate) : targets
  if (!list.length) return

  pending.value = {
    action,
    providers: new Set(list.map((p) => p.id ?? p.name)),
    node,
    batch: !provider,
  }
  try {
    const results = await Promise.allSettled(
      list.map(async (item) => {
        if (action === 'update') return updateProxyProvider(item)
        if (action === 'check') return proxyProviderHealthCheck(item.name)
        return testProxyProviderNode(item.name, node!)
      }),
    )
    const failed = results.find((result) => result.status === 'rejected')
    if (failed) notifyRequestError(failed.reason)
    await refreshProxies()
  } finally {
    pending.value = undefined
  }
}
</script>

<template>
  <section
    class="zd-providers"
    :class="selectionClass"
    aria-label="代理提供商"
    @click.capture="guardTextSelection"
  >
    <header class="zd-providers-header">
      <h2 class="zd-mobile-card-title">代理提供商</h2>
      <MobileBadge class="zd-mobile-numeric">{{ proxyProviederList.length }}</MobileBadge>
      <Button
        variant="secondary"
        size="icon-sm"
        class="zd-proxies-refresh ml-auto"
        :disabled="busy"
        aria-label="刷新代理提供商"
        @click="refreshProxies"
      >
        <RefreshCw :class="{ 'zd-spin': refreshing }" />
      </Button>
      <Button
        v-if="updatable.length"
        variant="ghost"
        size="icon-sm"
        :disabled="busy"
        aria-label="更新全部代理提供商"
        title="更新全部代理提供商"
        @click="run('update')"
      >
        <LoaderCircle
          v-if="pending?.batch && pending.action === 'update'"
          class="zd-spin"
        />
        <CloudDownload v-else />
      </Button>
    </header>

    <div class="zd-provider-tools">
      <SelectInput
        v-if="can('configPatch')"
        class="zd-provider-mode"
        aria-label="运行模式"
        :model-value="configs.mode"
        :options="modeOptions"
        :disabled="changingMode"
        @update:model-value="setMode"
      />
      <MobileSearchField
        v-model="query"
        placeholder="搜索节点 | Regex"
        aria-label="搜索提供商或节点，支持正则表达式"
      />
      <Button
        class="zd-proxies-settings"
        variant="secondary"
        size="icon-sm"
        :aria-label="$t('proxySettings')"
        @click="proxySettingsOpen = true"
      >
        <Settings2 />
      </Button>
      <Button
        variant="secondary"
        size="icon-sm"
        :disabled="!visible.length"
        :aria-label="hasExpanded ? '收起全部提供商' : '展开全部提供商'"
        @click="toggleAll"
      >
        <ChevronUp v-if="hasExpanded" />
        <ChevronDown v-else />
      </Button>
      <Button
        v-if="can('proxyProviderHealthCheck') && proxyProviederList.length"
        variant="secondary"
        size="icon-sm"
        :disabled="busy"
        aria-label="全部提供商健康检查"
        title="全部提供商健康检查"
        @click="run('check')"
      >
        <LoaderCircle
          v-if="pending?.batch && pending.action === 'check'"
          class="zd-spin"
        />
        <Zap v-else />
      </Button>
    </div>

    <MobileAlert
      v-if="loadError"
      :icon="CircleAlert"
      destructive
    >
      {{
        proxyProviederList.length ? '刷新失败，当前显示上次同步的数据。' : '代理提供商读取失败。'
      }}
      <template #action>
        <Button
          variant="outline"
          size="sm"
          :disabled="busy"
          @click="refreshProxies"
          >重试</Button
        >
      </template>
    </MobileAlert>
    <MobileProxyProviderCard
      v-for="{ provider, key, nodes } in visible"
      :key="key"
      :data-provider-key="key"
      :provider="provider"
      :nodes="nodes"
      :expanded="expanded.has(key)"
      :can-update="canUpdate(provider)"
      :busy="busy"
      :pending="pending?.providers.has(key) ? pending : undefined"
      @toggle="toggle(key)"
      @check="run('check', provider)"
      @update="run('update', provider)"
      @test="run('test', provider, $event)"
      @view-node="openNodeName"
    />
    <MobileEmptyState
      v-if="!visible.length && proxyProviederList.length"
      :icon="Layers3"
      title="未找到匹配的提供商或节点"
      description="换个关键词或清空搜索。"
    />
    <MobileEmptyState
      v-else-if="!proxyProviederList.length && !loadError"
      :icon="Layers3"
      :title="refreshing ? '正在读取代理提供商' : '暂无代理提供商'"
      :description="refreshing ? '正在同步订阅与节点。' : '当前后端没有返回代理提供商。'"
    />
    <MobileProxySettingsSheet v-model:open="proxySettingsOpen" />
    <MobileNodeNameSheet
      v-model:open="nodeNameOpen"
      :name="nodeName"
    />
  </section>
</template>

<style scoped>
.zd-providers {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 12px;
}

.zd-providers-header,
.zd-provider-tools {
  display: flex;
  align-items: center;
  gap: clamp(4px, 1.6vw, 8px);
}

.zd-provider-tools {
  margin: -5px 0 4px;
}

.zd-providers :deep([data-slot='button'].size-8) {
  border-radius: 50%;
}

.zd-provider-tools .zd-provider-mode {
  width: clamp(66px, 19vw, 92px);
  flex: none;
  padding-inline-start: 9px;
}

.zd-provider-tools .zd-mobile-search {
  flex: 1;
  gap: 5px;
  /* The shared clear button uses a -10px end margin. */
  padding-inline: 8px 10px;
}

.zd-provider-tools :deep(input::placeholder) {
  font-size: 12px;
}

@media (max-width: 355px) {
  .zd-provider-tools :deep(.zd-mobile-search-icon) {
    display: none;
  }
}
</style>
