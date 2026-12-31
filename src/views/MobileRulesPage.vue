<script setup lang="ts">
import { can } from '@/assembly/backend'
import { fetchRules, ruleProviderList, rules, updateRuleProvider } from '@/assembly/rules'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileFilterChips, {
  type MobileFilterOption,
} from '@/components/mobile-app/MobileFilterChips.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileSearchField from '@/components/mobile-app/MobileSearchField.vue'
import MobileVirtualList from '@/components/mobile-app/MobileVirtualList.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import { ruleTypeLabel } from '@/components/mobile-rules/format'
import MobileRuleCard from '@/components/mobile-rules/MobileRuleCard.vue'
import MobileRuleProviderCard from '@/components/mobile-rules/MobileRuleProviderCard.vue'
import { Button } from '@/components/ui/button'
import {
  isRuleDisabled,
  isUpdateableRuleSet,
  toggleRuleDisabledWithSideEffects,
} from '@/helper/rules'
import { notifyRequestError } from '@/helper/request-error'
import type { Rule, RuleProvider } from '@/types'
import { RefreshCw, ScrollText, SearchX } from '@lucide/vue'
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'

type RuleView = 'rules' | 'providers'
type RuleStatusFilter = 'all' | 'enabled' | 'disabled'
type RuleEntry = {
  key: string
  rule: Rule
  position: number
}
type ProviderEntry = {
  key: string
  provider: RuleProvider
  position: number
}

const ALL_TYPES = '__all__'
const EMPTY_TYPE = '__empty__'
const entryKey = (entry: RuleEntry | ProviderEntry) => entry.key

const query = ref('')
const view = ref<RuleView>('rules')
const typeFilter = ref(ALL_TYPES)
const statusFilter = ref<RuleStatusFilter>('all')
const refreshing = ref(false)
const loadFailed = ref(false)
const updatingAllProviders = ref(false)
const updatingProviders = ref(new Set<string>())
const togglingRules = ref(new Set<string>())

const isRuleToggleable = (rule: Rule) => Boolean(rule.uuid || rule.extra)
const isRuleEnabled = (rule: Rule) => isRuleToggleable(rule) && !isRuleDisabled(rule)
const isRuleDisabledEntry = (rule: Rule) => isRuleToggleable(rule) && Boolean(isRuleDisabled(rule))

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
const hasProviders = computed(() => ruleProviderList.value.length > 0)
const hasRuleState = computed(() => rules.value.some(isRuleToggleable))
const canUpdateProviders = computed(() => can('ruleProviders'))
const updatableProviders = computed(() =>
  ruleProviderList.value.filter((provider) => provider.vehicleType !== 'Inline'),
)
const canUpdateAllProviders = computed(
  () => canUpdateProviders.value && updatableProviders.value.length > 0,
)
const isAnyProviderUpdating = computed(
  () => updatingAllProviders.value || updatingProviders.value.size > 0,
)

const ruleEntries = computed<RuleEntry[]>(() =>
  rules.value.map((rule, index) => ({
    key: `${index}:${rule.index}:${rule.uuid || `${rule.type}:${rule.proxy}`}`,
    rule,
    position: index + 1,
  })),
)

const matchesType = (rule: Rule) => {
  if (typeFilter.value === ALL_TYPES) return true
  if (typeFilter.value === EMPTY_TYPE) return !rule.type
  return rule.type === typeFilter.value.slice('type:'.length)
}

const matchesStatus = (rule: Rule) => {
  if (statusFilter.value === 'all') return true
  if (!isRuleToggleable(rule)) return false
  const disabled = Boolean(isRuleDisabled(rule))
  return statusFilter.value === 'disabled' ? disabled : !disabled
}

const matchesRuleQuery = (rule: Rule) => {
  const keyword = normalizedQuery.value
  if (!keyword) return true
  return [rule.type, rule.payload, rule.proxy].some((value) =>
    value.toLowerCase().includes(keyword),
  )
}

const filteredRuleEntries = computed(() => {
  if (typeFilter.value === ALL_TYPES && statusFilter.value === 'all' && !normalizedQuery.value) {
    return ruleEntries.value
  }
  return ruleEntries.value.filter(({ rule }) => {
    return matchesType(rule) && matchesStatus(rule) && matchesRuleQuery(rule)
  })
})

const filteredProviderEntries = computed<ProviderEntry[]>(() => {
  const keyword = normalizedQuery.value
  return ruleProviderList.value
    .map((provider, index) => ({
      key: `${index}:${provider.name}`,
      provider,
      position: index + 1,
    }))
    .filter(({ provider }) => {
      if (!keyword) return true
      return [provider.name, provider.behavior, provider.vehicleType].some((value) =>
        value.toLowerCase().includes(keyword),
      )
    })
})

const viewOptions = computed<MobileFilterOption<RuleView>[]>(() => {
  const options: MobileFilterOption<RuleView>[] = [
    { value: 'rules', label: '规则', count: rules.value.length },
  ]
  if (hasProviders.value) {
    options.push({
      value: 'providers',
      label: '规则集',
      count: ruleProviderList.value.length,
    })
  }
  return options
})

const typeOptions = computed<MobileFilterOption<string>[]>(() => {
  const counts = new Map<string, number>()
  for (const rule of rules.value) {
    counts.set(rule.type, (counts.get(rule.type) ?? 0) + 1)
  }

  const options: MobileFilterOption<string>[] = [
    { value: ALL_TYPES, label: '全部类型', count: rules.value.length },
  ]
  for (const [type, count] of counts) {
    options.push({
      value: type ? `type:${type}` : EMPTY_TYPE,
      label: ruleTypeLabel(type),
      count,
    })
  }
  return options
})

const statusOptions = computed<MobileFilterOption<RuleStatusFilter>[]>(() => {
  const enabled = rules.value.filter(isRuleEnabled).length
  const disabled = rules.value.filter(isRuleDisabledEntry).length
  return [
    { value: 'all', label: '全部状态', count: rules.value.length },
    { value: 'enabled', label: '启用', count: enabled },
    { value: 'disabled', label: '停用', count: disabled },
  ]
})

const providerToolDescription = computed(() => {
  if (!canUpdateProviders.value) return '当前后端不支持更新规则集'
  if (!updatableProviders.value.length) return '当前规则集均为内联来源'
  return '更新所有非内联规则集'
})

const canUpdateProvider = (provider: RuleProvider) =>
  canUpdateProviders.value && provider.vehicleType !== 'Inline'
const canUpdateRuleSet = (rule: Rule) => canUpdateProviders.value && isUpdateableRuleSet(rule)
const isProviderUpdating = (name: string) =>
  updatingAllProviders.value || updatingProviders.value.has(name)

const setRulePending = (key: string, pending: boolean) => {
  const next = new Set(togglingRules.value)
  if (pending) next.add(key)
  else next.delete(key)
  togglingRules.value = next
}

const setProviderPending = (name: string, pending: boolean) => {
  const next = new Set(updatingProviders.value)
  if (pending) next.add(name)
  else next.delete(name)
  updatingProviders.value = next
}

const resetFilters = () => {
  query.value = ''
  typeFilter.value = ALL_TYPES
  statusFilter.value = 'all'
}

const refreshRules = async () => {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await fetchRules()
    loadFailed.value = false
  } catch (error) {
    loadFailed.value = true
    notifyRequestError(error)
  } finally {
    refreshing.value = false
  }
}

const toggleRule = async (entry: RuleEntry) => {
  if (!isRuleToggleable(entry.rule) || togglingRules.value.has(entry.key)) return
  setRulePending(entry.key, true)
  try {
    await toggleRuleDisabledWithSideEffects(entry.rule)
  } catch (error) {
    notifyRequestError(error)
  } finally {
    setRulePending(entry.key, false)
  }
}

const updateProvider = async (name: string) => {
  if (
    !canUpdateProviders.value ||
    updatingAllProviders.value ||
    updatingProviders.value.has(name)
  ) {
    return
  }

  setProviderPending(name, true)
  try {
    await updateRuleProvider(name)
    await fetchRules()
  } catch (error) {
    notifyRequestError(error)
  } finally {
    setProviderPending(name, false)
  }
}

const updateAllProviders = async () => {
  if (!canUpdateAllProviders.value || isAnyProviderUpdating.value) return

  const names = updatableProviders.value.map((provider) => provider.name)
  if (!names.length) return

  updatingAllProviders.value = true
  const pending = new Set(updatingProviders.value)
  for (const name of names) pending.add(name)
  updatingProviders.value = pending

  try {
    const results = await Promise.allSettled(names.map((name) => updateRuleProvider(name)))

    try {
      await fetchRules()
      loadFailed.value = false
    } catch (error) {
      loadFailed.value = true
      notifyRequestError(error)
    }

    const failed = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    )
    if (failed) notifyRequestError(failed.reason)
  } finally {
    const remaining = new Set(updatingProviders.value)
    for (const name of names) remaining.delete(name)
    updatingProviders.value = remaining
    updatingAllProviders.value = false
  }
}

watch(typeOptions, (options) => {
  if (!options.some((option) => option.value === typeFilter.value)) {
    typeFilter.value = ALL_TYPES
  }
})

// Snap aligns one end of the row. At the other end, fade the chip background
// and reveal its label and count together only when they fit.
const typeBar = useTemplateRef('typeBar')
watch(
  [typeBar, typeOptions],
  ([bar], _, onCleanup) => {
    const row = bar?.querySelector('[role="tablist"]')
    if (!row) return
    // A pressed chip scales slightly; a fully visible ratio can round below 1.
    const threshold = 0.999
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.toggleAttribute('data-visible', entry.intersectionRatio >= threshold)
        }
      },
      // At the end of the strip the leading chip can lose some of its 8px padding.
      { root: row, rootMargin: '0px 0px 0px 7px', threshold },
    )
    row.querySelectorAll('[role="tab"]').forEach((tab) => observer.observe(tab))
    onCleanup(() => observer.disconnect())
  },
  { flush: 'post' },
)

watch(hasRuleState, (value) => {
  if (!value) statusFilter.value = 'all'
})

watch(hasProviders, (value) => {
  if (!value && view.value === 'providers') view.value = 'rules'
})

onMounted(() => {
  void refreshRules()
})
</script>

<template>
  <MobileAppPage active="rules">
    <MobileReveal :index="0">
      <MobilePageHeader
        title="规则"
        subtitle="查看规则匹配、出站策略与规则集"
        :icon="ScrollText"
      >
        <template #actions>
          <span
            class="zd-mobile-pill"
            data-tone="info"
          >
            {{ rules.length }} 条
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="zd-rules-refresh"
            :disabled="refreshing"
            :aria-label="refreshing ? '正在刷新规则' : '刷新规则'"
            @click="refreshRules"
          >
            <RefreshCw :class="{ 'zd-spin': refreshing }" />
          </Button>
        </template>
      </MobilePageHeader>
    </MobileReveal>

    <MobileReveal :index="1">
      <section class="zd-mobile-card zd-rules-controls">
        <MobileSearchField
          v-model="query"
          :placeholder="view === 'rules' ? '搜索类型、匹配内容或策略' : '搜索规则集、行为或来源'"
          :aria-label="view === 'rules' ? '搜索规则' : '搜索规则集'"
        />

        <MobileFilterChips
          v-if="hasProviders"
          v-model="view"
          class="zd-rules-segments"
          :options="viewOptions"
          ariaLabel="规则视图切换"
        />

        <template v-if="view === 'rules'">
          <div
            ref="typeBar"
            class="zd-rules-types"
          >
            <MobileFilterChips
              v-model="typeFilter"
              :options="typeOptions"
              ariaLabel="规则类型筛选"
            />
          </div>
          <MobileFilterChips
            v-if="hasRuleState"
            v-model="statusFilter"
            class="zd-rules-segments"
            :options="statusOptions"
            ariaLabel="规则状态筛选"
          />
        </template>

        <div
          v-else
          class="zd-rules-provider-tools"
        >
          <div class="zd-rules-provider-copy">
            <strong>规则集来源</strong>
            <span>{{ providerToolDescription }}</span>
          </div>
          <Button
            v-if="canUpdateAllProviders"
            type="button"
            variant="glass"
            size="sm"
            class="zd-mobile-button-soft zd-rules-update-all"
            :disabled="isAnyProviderUpdating"
            @click="updateAllProviders"
          >
            <RefreshCw :class="{ 'zd-spin': updatingAllProviders }" />
            {{ updatingAllProviders ? '更新中' : '全部更新' }}
          </Button>
        </div>
      </section>
    </MobileReveal>

    <div class="zd-mobile-section-label">
      <span>{{ view === 'rules' ? '规则列表' : '规则集列表' }}</span>
      <small v-if="view === 'rules'"> {{ filteredRuleEntries.length }} / {{ rules.length }} </small>
      <small v-else> {{ filteredProviderEntries.length }} / {{ ruleProviderList.length }} </small>
    </div>

    <MobileReveal
      :index="2"
      class="zd-rules-results"
    >
      <template v-if="view === 'rules'">
        <MobileVirtualList
          v-if="filteredRuleEntries.length"
          v-slot="{ item: entry }"
          class="zd-rules-list"
          :items="filteredRuleEntries"
          :item-key="entryKey"
          :estimate-size="62"
          :gap="8"
        >
          <MobileRuleCard
            :rule="entry.rule"
            :position="entry.position"
            :enabled="isRuleEnabled(entry.rule)"
            :can-toggle="isRuleToggleable(entry.rule)"
            :can-update="canUpdateRuleSet(entry.rule)"
            :toggling="togglingRules.has(entry.key)"
            :updating="updatingProviders.has(entry.rule.payload)"
            @toggle="toggleRule(entry)"
            @update="updateProvider(entry.rule.payload)"
          />
        </MobileVirtualList>

        <section
          v-else
          class="zd-mobile-card"
        >
          <MobileEmptyState
            v-if="refreshing && !rules.length && !loadFailed"
            :icon="ScrollText"
            title="正在读取规则"
            description="正在从当前后端同步规则数据。"
          />
          <MobileEmptyState
            v-else-if="loadFailed && !rules.length"
            :icon="ScrollText"
            title="规则读取失败"
            description="检查后端连接后重试。"
          >
            <Button
              type="button"
              variant="glass"
              size="sm"
              class="zd-mobile-button-soft"
              @click="refreshRules"
            >
              重新加载
            </Button>
          </MobileEmptyState>
          <MobileEmptyState
            v-else-if="!rules.length"
            :icon="ScrollText"
            title="暂无规则"
            description="当前后端没有返回规则数据。"
          />
          <MobileEmptyState
            v-else
            :icon="SearchX"
            title="没有匹配的规则"
            description="换个关键词或筛选条件再试试。"
          >
            <Button
              type="button"
              variant="glass"
              size="sm"
              class="zd-mobile-button-soft"
              @click="resetFilters"
            >
              重置筛选
            </Button>
          </MobileEmptyState>
        </section>
      </template>

      <template v-else>
        <MobileVirtualList
          v-if="filteredProviderEntries.length"
          v-slot="{ item: entry }"
          class="zd-rules-list"
          :items="filteredProviderEntries"
          :item-key="entryKey"
          :estimate-size="62"
          :gap="8"
        >
          <MobileRuleProviderCard
            :provider="entry.provider"
            :position="entry.position"
            :can-update="canUpdateProvider(entry.provider)"
            :updating="isProviderUpdating(entry.provider.name)"
            @update="updateProvider(entry.provider.name)"
          />
        </MobileVirtualList>

        <section
          v-else
          class="zd-mobile-card"
        >
          <MobileEmptyState
            :icon="SearchX"
            title="没有匹配的规则集"
            description="换个关键词再试试。"
          >
            <Button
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
      </template>
    </MobileReveal>
  </MobileAppPage>
</template>

<style scoped>
.mobile-dashboard {
  --zd-bg: #fafafa;
  --zd-canvas: none;
}

/* Keep the shared floating navigation on its own theme. */
.mobile-dashboard :deep(.zd-dashboard-scroll) {
  --zd-glass: #ffffff;
  --zd-glass-strong: var(--zd-glass);
  --zd-text: #09090b;
  --zd-muted: #f4f4f5;
  --zd-text-2: #71717a;
  --zd-text-3: var(--zd-text-2);
  --zd-border: #e4e4e7;
  --zd-divider: var(--zd-border);
  --zd-primary: #18181b;
  --zd-on-primary: var(--zd-bg);
  --zd-cyan: var(--zd-primary);
  --zd-danger: #dc2626;
  --zd-shadow-sm: 0 1px 2px rgb(0 0 0 / 5%);
  --zd-shadow: var(--zd-shadow-sm);
  color-scheme: light;
  color: var(--zd-text);
}

.mobile-dashboard :deep(.zd-dashboard-scroll .zd-mobile-card) {
  border-color: var(--zd-border);
  border-radius: 8px;
}

.mobile-dashboard :deep(.zd-mobile-card::before) {
  content: none;
}

.mobile-dashboard :deep(.zd-mobile-page-mark) {
  border-radius: 8px;
  box-shadow: none;
}

.mobile-dashboard :deep(.zd-mobile-empty-icon) {
  border-color: var(--zd-border);
  border-radius: 8px;
  background: var(--zd-muted);
}

.mobile-dashboard :deep(.zd-mobile-pill) {
  border-color: var(--zd-border);
  border-radius: 6px;
  color: var(--zd-primary);
  background: transparent;
}

.zd-rules-results :deep(.zd-rule-type) {
  border-color: transparent;
  background: var(--zd-muted);
}

.mobile-dashboard :deep(.zd-dashboard-scroll button:focus-visible) {
  outline: 2px solid var(--zd-text-2);
  outline-offset: 1px;
}

.zd-rules-refresh,
.zd-rules-results :deep(.zd-rule-strip .zd-rule-update),
.mobile-dashboard :deep(.zd-mobile-button-soft) {
  height: 36px;
  border-radius: 6px;
  color: var(--zd-text);
  background: transparent;
  box-shadow: none;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
}

/* Preserve the original 42px header and 44px row action footprints. */
.zd-rules-refresh {
  position: relative;
  width: 36px;
  margin: 3px;
  border: 0;
}

.zd-rules-results :deep(.zd-rule-strip .zd-rule-update) {
  position: relative;
  margin-block: 4px;
  border: 0;
  line-height: 16px;
}

.mobile-dashboard :deep(.zd-mobile-button-soft) {
  margin-block: -2px;
  padding-inline: 8px;
  border: 1px solid var(--zd-border);
  background: var(--zd-glass);
}

.zd-rules-refresh:active,
.zd-rules-results :deep(.zd-rule-update:active),
.zd-rules-results :deep(.zd-mobile-button-soft:active),
.zd-rules-controls :deep(.zd-mobile-search-clear:active) {
  background: var(--zd-muted);
}

.zd-rules-controls {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px 14px;
}

.zd-rules-controls :deep(.zd-mobile-search) {
  min-width: 0;
  min-height: 36px;
  border-radius: 6px;
  box-shadow: none;
}

.zd-rules-controls :deep(.zd-mobile-search:focus-within) {
  border-color: var(--zd-primary);
  box-shadow: 0 0 0 2px var(--zd-border);
}

.zd-rules-controls :deep(.zd-mobile-search-clear) {
  border-radius: 6px;
  background: transparent;
}

.zd-rules-controls :deep(.zd-mobile-chip-scroll) {
  min-width: 0;
  margin-inline: 0;
  padding: 4px;
  border-radius: 8px;
}

.zd-rules-controls .zd-rules-segments {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 2px;
  overflow: visible;
  scroll-snap-type: none;
}

.zd-rules-types :deep(.zd-mobile-chip-scroll) {
  gap: 6px;
  background: transparent;
  scroll-padding-inline: 4px;
  scroll-snap-type: x mandatory;
}

.zd-rules-types :deep(.zd-mobile-chip-scroll:has(> :last-child:not([data-visible]))) {
  mask-image: linear-gradient(to right, black calc(100% - 14px), transparent);
}

.zd-rules-controls :deep(.zd-mobile-chip) {
  position: relative;
  min-width: 0;
  min-height: 24px;
  justify-content: center;
  gap: 3px;
  padding-inline: 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-weight: 500;
}

.zd-rules-types :deep(.zd-mobile-chip) {
  max-width: 100%;
  padding-inline: 8px;
  background: var(--zd-muted);
}

.zd-rules-types :deep(.zd-mobile-chip span:first-child) {
  overflow: hidden;
  text-overflow: ellipsis;
}

.zd-rules-types :deep(.zd-mobile-chip:not([data-visible])) {
  pointer-events: none;
  mask-image: linear-gradient(to right, black, transparent 36px);
}

.zd-rules-types :deep(.zd-mobile-chip:not([data-visible]):has(+ [data-visible])) {
  mask-image: linear-gradient(to left, black, transparent 36px);
}

.zd-rules-types :deep(.zd-mobile-chip:not([data-visible]) span) {
  opacity: 0;
}

.zd-rules-controls :deep(.zd-mobile-chip.is-active) {
  color: var(--zd-text);
  background: var(--zd-glass);
  box-shadow: var(--zd-shadow-sm);
}

.zd-rules-types :deep(.zd-mobile-chip.is-active) {
  outline: 1px solid var(--zd-border);
}

.zd-rules-controls :deep(.zd-mobile-chip-count) {
  padding-inline: 4px;
  flex: none;
  border-radius: 4px;
  color: var(--zd-primary);
  background: var(--zd-border);
}

.zd-rules-controls :deep(.zd-mobile-chip.is-active .zd-mobile-chip-count) {
  background: var(--zd-muted);
}

@media (max-width: 360px) {
  .zd-rules-controls :deep(.zd-mobile-chip) {
    gap: 2px;
    font-size: 11px;
  }

  .zd-rules-segments :deep(.zd-mobile-chip) {
    padding-inline: 2px;
  }

  .zd-rules-controls :deep(.zd-mobile-chip-count) {
    min-width: 16px;
    padding-inline: 2px;
  }
}

/* Keep the full touch targets around the inset tabs and ghost buttons. */
.zd-rules-refresh::after,
.zd-rules-results :deep(.zd-rule-update::after),
.zd-rules-controls :deep(.zd-mobile-chip::after) {
  position: absolute;
  inset: -4px 0;
  content: '';
}

.zd-rules-refresh::after {
  inset: -3px;
}

.zd-rules-provider-tools {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.zd-rules-provider-copy {
  min-width: 0;
}

.zd-rules-provider-copy strong {
  display: block;
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 16px;
  font-weight: 600;
}

.zd-rules-provider-copy span {
  display: block;
  margin-top: 1px;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-rules-controls .zd-rules-update-all {
  flex: 0 0 auto;
  border-color: var(--zd-primary);
  color: var(--zd-on-primary);
  background: var(--zd-primary);
}

.zd-rules-results {
  min-width: 0;
}

.zd-rules-results :deep(.zd-rule-card-toggle .zd-mobile-switch::before) {
  border-color: var(--zd-border);
  border-radius: 8px;
  background: var(--zd-border);
}

.zd-rules-results :deep(.zd-rule-card-toggle .zd-mobile-switch[data-state='checked']::before) {
  border-color: var(--zd-primary);
  background: var(--zd-primary);
}

.zd-rules-results :deep(.zd-mobile-switch-thumb) {
  background: var(--zd-glass);
  box-shadow: var(--zd-shadow-sm);
}
</style>
