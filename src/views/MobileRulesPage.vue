<script setup lang="ts">
import { can } from '@/assembly/backend'
import { fetchRules, ruleProviderList, rules, updateRuleProvider } from '@/assembly/rules'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileSearchField from '@/components/mobile-app/MobileSearchField.vue'
import MobileVirtualList from '@/components/mobile-app/MobileVirtualList.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileRuleCard from '@/components/mobile-rules/MobileRuleCard.vue'
import MobileRuleProviderCard from '@/components/mobile-rules/MobileRuleProviderCard.vue'
import { Button } from '@/components/ui/button'
import {
  useMobileReadingPosition,
  useMobileReadingState,
  type ReadingList,
} from '@/composables/use-mobile-reading'
import {
  isRuleDisabled,
  isUpdateableRuleSet,
  toggleRuleDisabledWithSideEffects,
} from '@/helper/rules'
import { notifyRequestError } from '@/helper/request-error'
import type { Rule, RuleProvider } from '@/types'
import { RefreshCw, ScrollText, SearchX } from '@lucide/vue'
import { computed, onMounted, ref, useTemplateRef } from 'vue'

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

const entryKey = (entry: RuleEntry | ProviderEntry) => entry.key

const { query, expanded, position } = useMobileReadingState().rules
const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
const ruleList = useTemplateRef<ReadingList>('ruleList')
const providerList = useTemplateRef<ReadingList>('providerList')
useMobileReadingPosition(position, {
  root: () => readingPage.value?.scroller ?? null,
  lists: () => [ruleList.value, providerList.value],
})

const toggleExpanded = (key: string) => {
  if (expanded.has(key)) expanded.delete(key)
  else expanded.add(key)
}
const refreshing = ref(false)
const loadFailed = ref(false)
const updatingAllProviders = ref(false)
const updatingProviders = ref(new Set<string>())
const togglingRules = ref(new Set<string>())

const isRuleToggleable = (rule: Rule) => Boolean(rule.uuid || rule.extra)
const isRuleEnabled = (rule: Rule) => isRuleToggleable(rule) && !isRuleDisabled(rule)

const normalizedQuery = computed(() => query.value.trim().toLowerCase())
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

const ruleEntries = computed<RuleEntry[]>(() => {
  // Some backends omit UUIDs. Disambiguate identical rules before filtering.
  const occurrences = new Map<string, number>()
  return rules.value.map((rule, index) => {
    const identity = rule.uuid || JSON.stringify([rule.type, rule.payload, rule.proxy])
    const occurrence = occurrences.get(identity) ?? 0
    occurrences.set(identity, occurrence + 1)
    return { key: `rule:${identity}:${occurrence}`, rule, position: index + 1 }
  })
})

const filteredRuleEntries = computed(() => {
  const keyword = normalizedQuery.value
  if (!keyword) return ruleEntries.value
  return ruleEntries.value.filter(({ rule }) =>
    [rule.type, rule.payload, rule.proxy].some((value) => value.toLowerCase().includes(keyword)),
  )
})

const filteredProviderEntries = computed<ProviderEntry[]>(() => {
  const keyword = normalizedQuery.value
  return ruleProviderList.value
    .map((provider, index) => ({
      key: `provider:${provider.name}`,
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

onMounted(() => {
  void refreshRules()
})
</script>

<template>
  <MobileAppPage
    ref="readingPage"
    active="rules"
  >
    <MobileReveal :index="0">
      <MobilePageHeader
        title="规则"
        subtitle="查看规则匹配、出站策略与规则集"
        :icon="ScrollText"
      >
        <template #pill>{{ rules.length }} 条</template>
        <template #actions>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="zd-mobile-page-refresh zd-rules-refresh"
            :disabled="refreshing"
            :aria-label="refreshing ? '正在刷新规则' : '刷新规则'"
            @click="refreshRules"
          >
            <RefreshCw
              data-icon="inline-start"
              :class="{ 'zd-spin': refreshing }"
            />
          </Button>
        </template>
      </MobilePageHeader>
    </MobileReveal>

    <MobileReveal
      :index="1"
      class="zd-rules-controls"
    >
      <MobileSearchField
        v-model="query"
        placeholder="搜索类型、匹配内容或策略"
        aria-label="搜索规则"
      />
    </MobileReveal>

    <template v-if="filteredRuleEntries.length || !filteredProviderEntries.length">
      <div class="zd-mobile-section-label">
        <span>规则列表</span>
        <small>{{ filteredRuleEntries.length }} / {{ rules.length }}</small>
      </div>

      <MobileReveal
        :index="2"
        class="zd-rules-results"
      >
        <MobileVirtualList
          v-if="filteredRuleEntries.length"
          ref="ruleList"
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
            :expanded="expanded.has(entry.key)"
            :enabled="isRuleEnabled(entry.rule)"
            :can-toggle="isRuleToggleable(entry.rule)"
            :can-update="canUpdateRuleSet(entry.rule)"
            :toggling="togglingRules.has(entry.key)"
            :updating="updatingProviders.has(entry.rule.payload)"
            @toggle-expanded="toggleExpanded(entry.key)"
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
              variant="outline"
              size="sm"
              class="zd-mobile-button-soft"
              @click="refreshRules"
            >
              重新加载
            </Button>
          </MobileEmptyState>
          <MobileEmptyState
            v-else-if="!rules.length && !ruleProviderList.length"
            :icon="ScrollText"
            title="暂无规则"
            description="当前后端没有返回规则数据。"
          />
          <MobileEmptyState
            v-else
            :icon="SearchX"
            title="没有匹配的规则"
            description="换个关键词再试试。"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="zd-mobile-button-soft"
              @click="query = ''"
            >
              清空搜索
            </Button>
          </MobileEmptyState>
        </section>
      </MobileReveal>
    </template>

    <template v-if="filteredProviderEntries.length">
      <div class="zd-mobile-section-label zd-rules-provider-tools">
        <div class="zd-rules-provider-copy">
          <strong>
            规则集列表
            <small>{{ filteredProviderEntries.length }} / {{ ruleProviderList.length }}</small>
          </strong>
          <span>{{ providerToolDescription }}</span>
        </div>
        <Button
          v-if="canUpdateAllProviders"
          type="button"
          variant="primary"
          size="sm"
          class="zd-rules-update-all"
          :disabled="isAnyProviderUpdating"
          @click="updateAllProviders"
        >
          <RefreshCw
            data-icon="inline-start"
            :class="{ 'zd-spin': updatingAllProviders }"
          />
          {{ updatingAllProviders ? '更新中' : '全部更新' }}
        </Button>
      </div>

      <MobileReveal
        :index="3"
        class="zd-rules-results"
      >
        <MobileVirtualList
          ref="providerList"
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
            :expanded="expanded.has(entry.key)"
            :can-update="canUpdateProvider(entry.provider)"
            :updating="isProviderUpdating(entry.provider.name)"
            @toggle-expanded="toggleExpanded(entry.key)"
            @update="updateProvider(entry.provider.name)"
          />
        </MobileVirtualList>
      </MobileReveal>
    </template>
  </MobileAppPage>
</template>

<style scoped>
/* Only the standard rules page has a fixed light palette. */
:where(html:not([data-ui-style='miuix'])) .mobile-dashboard {
  --zd-bg: #fafafa;
  --zd-canvas: none;
}

/* Keep the shared floating navigation on its own theme. */
:where(html:not([data-ui-style='miuix'])) .mobile-dashboard :deep(.zd-dashboard-scroll) {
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

.mobile-dashboard :deep(.zd-mobile-page-header),
.mobile-dashboard :deep(.zd-mobile-search),
.mobile-dashboard :deep(.zd-mobile-empty),
.zd-rules-provider-tools {
  --zd-field: var(--zd-glass);
  --color-base-100: var(--zd-glass);
  --color-base-200: var(--zd-muted);
  --color-base-300: var(--zd-border);
  --color-base-border: var(--zd-border);
  --color-base-content: var(--zd-text);
  --color-primary: var(--zd-primary);
  --color-primary-content: var(--zd-on-primary);
}

.mobile-dashboard :deep(.zd-dashboard-scroll .zd-mobile-card) {
  border-color: var(--zd-border);
  border-radius: var(--zinc-radius);
}

.mobile-dashboard :deep(.zd-mobile-card::before) {
  content: none;
}

.zd-rules-results :deep(.zd-mobile-pill) {
  border-color: var(--zd-border);
  border-radius: var(--zinc-control);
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

.zd-rules-results :deep(.zd-rule-strip .zd-rule-update) {
  position: relative;
  height: 36px;
  margin-block: 4px;
  border: 0;
  border-radius: var(--zinc-control);
  color: var(--zd-text);
  background: transparent;
  box-shadow: none;
  font-size: 14px;
  line-height: 16px;
  font-weight: 500;
}

.zd-rules-results :deep(.zd-rule-update:active) {
  background: var(--zd-muted);
}

/* Keep the update button's full touch target. */
.zd-rules-results :deep(.zd-rule-update::after) {
  position: absolute;
  inset: -4px 0;
  content: '';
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

.zd-rules-results {
  min-width: 0;
}

.zd-rules-results :deep(.zd-rule-card-toggle .zd-mobile-switch::before) {
  border-color: var(--zd-border);
  border-radius: var(--zinc-radius);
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
