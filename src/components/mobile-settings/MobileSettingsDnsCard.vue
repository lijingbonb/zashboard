<script setup lang="ts">
import { can } from '@/assembly/backend'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSettingsConfirmSheet from '@/components/mobile-settings/MobileSettingsConfirmSheet.vue'
import MobileSettingsDnsQuerySheet from '@/components/mobile-settings/MobileSettingsDnsQuerySheet.vue'
import { Button } from '@/components/ui/button'
import { BACKEND_ITEM_KEYS } from '@/config/settings-items'
import { backendActions, type BackendAction } from '@/helper/backend-actions'
import { activeBackend } from '@/store/setup'
import { ArrowRight, Database, LoaderCircle, Radar, Search } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t } = useI18n()
const router = useRouter()
const k = BACKEND_ITEM_KEYS

const queryOpen = ref(false)
const confirmOpen = ref(false)
const confirmBusy = ref(false)
const pendingAction = ref<BackendAction | null>(null)

const queryAvailable = computed(() => can('dnsQuery'))
const extendedDnsAvailable = computed(() => can('dnsCache') || can('dnsLog') || can('dnsRules'))

const flushAction = computed(() =>
  backendActions.value.find((action) => action.key === k.flushDNSCache),
)

const fakeIpAction = computed(() =>
  backendActions.value.find((action) => action.key === k.flushFakeIP),
)

const hasDnsCapability = computed(
  () =>
    queryAvailable.value ||
    extendedDnsAvailable.value ||
    Boolean(flushAction.value) ||
    Boolean(fakeIpAction.value),
)

const emptyTitle = computed(() => (activeBackend.value ? 'DNS 诊断不可用' : '尚未配置后端'))

const emptyDescription = computed(() =>
  activeBackend.value
    ? '当前后端未声明 DNS 查询、缓存或清理能力。'
    : '添加并连接后端后，DNS 能力会按声明自动出现。',
)

const pendingActionLabel = computed(() => (pendingAction.value ? t(pendingAction.value.label) : ''))

const pendingActionDescription = computed(() => {
  if (!pendingAction.value) return ''
  if (pendingAction.value.key === k.flushFakeIP) {
    return '会清空 FakeIP 映射，使用 FakeIP 的现有连接可能受到影响。'
  }
  return '清理后，后续域名解析会重新请求上游 DNS。'
})

const pendingActionTone = computed<'default' | 'danger'>(() =>
  pendingAction.value?.key === k.flushFakeIP ? 'danger' : 'default',
)

const openExtendedDns = () => {
  router.push({
    path: '/mobile-settings/section/backend',
    query: { setting: k.dnsQuery },
  })
}

const requestAction = (action: BackendAction) => {
  if (action.running) return
  pendingAction.value = action
  confirmOpen.value = true
}

const confirmAction = async () => {
  const action = pendingAction.value
  if (!action || confirmBusy.value) return

  confirmBusy.value = true
  try {
    await action.run()
  } finally {
    confirmBusy.value = false
    confirmOpen.value = false
    pendingAction.value = null
  }
}

watch(confirmOpen, (isOpen) => {
  if (!isOpen && !confirmBusy.value) pendingAction.value = null
})
</script>

<template>
  <section class="zd-mobile-card zd-mobile-card-pad zd-mobile-settings-dns-card">
    <header class="zd-mobile-card-header">
      <h2 class="zd-mobile-card-title">DNS 与缓存</h2>
    </header>

    <template v-if="hasDnsCapability">
      <div class="zd-mobile-settings-dns-list">
        <button
          v-if="queryAvailable"
          type="button"
          class="zd-mobile-settings-row zd-mobile-settings-dns-link"
          @click="queryOpen = true"
        >
          <span class="zd-mobile-row-icon">
            <Search
              class="size-4"
              aria-hidden="true"
            />
          </span>
          <span class="zd-mobile-row-content">
            <span class="zd-mobile-row-title">DNS 查询</span>
            <span class="zd-mobile-row-description">查询 A / AAAA / HTTPS 记录</span>
          </span>
          <ArrowRight
            class="zd-mobile-settings-dns-link-arrow size-4"
            aria-hidden="true"
          />
        </button>

        <div
          v-if="flushAction"
          class="zd-mobile-settings-row zd-mobile-settings-dns-action"
        >
          <span class="zd-mobile-row-icon">
            <component
              :is="flushAction.icon"
              class="size-4"
              aria-hidden="true"
            />
          </span>
          <div class="zd-mobile-row-content">
            <p class="zd-mobile-row-title">{{ t(flushAction.label) }}</p>
            <p class="zd-mobile-row-description">下次解析将重新请求上游 DNS</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="zd-mobile-settings-action-button zd-mobile-button-soft"
            :disabled="flushAction.running"
            @click="requestAction(flushAction)"
          >
            <LoaderCircle
              v-if="flushAction.running"
              class="zd-spin size-3.5"
              aria-hidden="true"
            />
            {{ flushAction.running ? '清理中' : '清理' }}
          </Button>
        </div>

        <div
          v-if="fakeIpAction"
          class="zd-mobile-settings-row zd-mobile-settings-dns-action"
        >
          <span class="zd-mobile-row-icon">
            <component
              :is="fakeIpAction.icon"
              class="size-4"
              aria-hidden="true"
            />
          </span>
          <div class="zd-mobile-row-content">
            <p class="zd-mobile-row-title">{{ t(fakeIpAction.label) }}</p>
            <p class="zd-mobile-row-description">清空映射可能影响现有连接</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="zd-mobile-settings-action-button zd-mobile-button-soft"
            :disabled="fakeIpAction.running"
            @click="requestAction(fakeIpAction)"
          >
            <LoaderCircle
              v-if="fakeIpAction.running"
              class="zd-spin size-3.5"
              aria-hidden="true"
            />
            {{ fakeIpAction.running ? '清理中' : '清理' }}
          </Button>
        </div>

        <button
          v-if="extendedDnsAvailable"
          type="button"
          class="zd-mobile-settings-row zd-mobile-settings-dns-link"
          @click="openExtendedDns"
        >
          <span class="zd-mobile-row-icon">
            <Database
              class="size-4"
              aria-hidden="true"
            />
          </span>
          <span class="zd-mobile-row-content">
            <span class="zd-mobile-row-title">DAE DNS 详情</span>
            <span class="zd-mobile-row-description">查看缓存、日志和规则</span>
          </span>
          <ArrowRight
            class="zd-mobile-settings-dns-link-arrow size-4"
            aria-hidden="true"
          />
        </button>
      </div>
    </template>

    <MobileEmptyState
      v-else
      :icon="Radar"
      :title="emptyTitle"
      :description="emptyDescription"
    />

    <MobileSettingsDnsQuerySheet v-model:open="queryOpen" />

    <MobileSettingsConfirmSheet
      v-model:open="confirmOpen"
      :title="pendingActionLabel"
      :description="pendingActionDescription"
      :confirm-label="pendingActionLabel"
      :tone="pendingActionTone"
      :busy="confirmBusy"
      @confirm="confirmAction"
    />
  </section>
</template>

<style scoped>
.zd-mobile-settings-dns-card {
  background:
    radial-gradient(circle at 94% 0%, rgba(99, 230, 180, 0.1), transparent 34%),
    var(--zd-glass-strong);
}

.zd-mobile-settings-dns-link-arrow {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}
</style>
