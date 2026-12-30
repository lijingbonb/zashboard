<script setup lang="ts">
import { can } from '@/assembly/backend'
import { fetchRules, ruleProviderList, updateRuleProvider } from '@/assembly/rules'
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSearchField from '@/components/mobile-app/MobileSearchField.vue'
import MobileVirtualList from '@/components/mobile-app/MobileVirtualList.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileRuleProviderCard from '@/components/mobile-rules/MobileRuleProviderCard.vue'
import { Button } from '@/components/ui/button'
import { notifyRequestError } from '@/helper/request-error'
import type { RuleProvider } from '@/types'
import { ScrollText, SearchX } from '@lucide/vue'
import { computed, onMounted, reactive, ref } from 'vue'

type ProviderEntry = {
  key: string
  provider: RuleProvider
  position: number
}

const entryKey = (entry: ProviderEntry) => entry.key
const query = ref('')
const refreshing = ref(false)
const loadFailed = ref(false)
const updatingProviders = reactive(new Set<string>())

const filteredProviderEntries = computed<ProviderEntry[]>(() => {
  const keyword = query.value.trim().toLowerCase()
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

const canUpdateProvider = (provider: RuleProvider) =>
  can('ruleProviders') && provider.vehicleType !== 'Inline'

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

const updateProvider = async (provider: RuleProvider) => {
  const { name } = provider
  if (!canUpdateProvider(provider) || updatingProviders.has(name)) return

  updatingProviders.add(name)
  try {
    await updateRuleProvider(name)
    await fetchRules()
  } catch (error) {
    notifyRequestError(error)
  } finally {
    updatingProviders.delete(name)
  }
}

onMounted(refreshRules)
</script>

<template>
  <MobileAppPage
    active="rules"
    class="zd-rules-page"
  >
    <MobileReveal :index="0">
      <MobileSearchField
        v-model="query"
        placeholder="搜索规则集、行为或来源"
        aria-label="搜索规则集"
      />
    </MobileReveal>

    <div class="zd-mobile-section-label">
      <span>规则集列表</span>
      <small>{{ filteredProviderEntries.length }} / {{ ruleProviderList.length }}</small>
    </div>

    <MobileReveal :index="1">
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
          :updating="updatingProviders.has(entry.provider.name)"
          @update="updateProvider(entry.provider)"
        />
      </MobileVirtualList>

      <section
        v-else
        class="zd-mobile-card"
      >
        <MobileEmptyState
          v-if="refreshing && !ruleProviderList.length"
          :icon="ScrollText"
          title="正在读取规则集"
          description="正在从当前后端同步规则集数据。"
        />
        <MobileEmptyState
          v-else-if="loadFailed && !ruleProviderList.length"
          :icon="ScrollText"
          title="规则集读取失败"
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
          v-else-if="!ruleProviderList.length"
          :icon="ScrollText"
          title="暂无规则集"
          description="当前后端没有返回规则集数据。"
        />
        <MobileEmptyState
          v-else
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
    </MobileReveal>
  </MobileAppPage>
</template>

<style scoped>
/* Read the WebView's Monet tokens directly, so late palette changes also apply. */
.zd-rules-page {
  --zd-bg: var(--primaryContainer, #e0f2f4);
  --zd-canvas: linear-gradient(165deg, var(--zd-bg), var(--secondaryContainer, #e2f0f3));
  --zd-cyan: var(--primary, #11666d);
  --zd-selected: var(--zd-bg);
  --zd-selected-text: var(--onPrimaryContainer, var(--zd-cyan));
  --zd-selected-border: color-mix(in srgb, var(--zd-cyan) 55%, transparent);
  --zd-border: color-mix(in srgb, var(--zd-cyan) 16%, transparent);
  --zd-muted: color-mix(in srgb, var(--zd-cyan) 8%, transparent);
}

[data-mobile-scheme='dark'] .zd-rules-page {
  --zd-bg: #091416;
  --zd-cyan: var(--primary, #a1e0e3);
  --zd-canvas: linear-gradient(165deg, var(--zd-muted), transparent);
  --zd-selected: color-mix(in srgb, var(--zd-cyan) 16%, transparent);
  --zd-selected-text: var(--zd-cyan);
}

.zd-rules-page :deep(.zd-mobile-search-icon) {
  color: var(--zd-cyan);
}

.zd-rules-page :deep(.zd-mobile-search:focus-within) {
  box-shadow: 0 0 0 3px var(--zd-muted);
}

.zd-rules-page :deep(.zd-mobile-search-clear),
.zd-rules-page :deep(.zd-provider-card .zd-provider-update) {
  border-color: var(--zd-border);
  color: var(--zd-cyan);
  background: var(--zd-selected);
}
</style>
