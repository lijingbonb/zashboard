<script setup lang="ts">
import { queryDNS } from '@/assembly/config'
import MobileAlert from '@/components/mobile-app/MobileAlert.vue'
import MobileBadge from '@/components/mobile-app/MobileBadge.vue'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { useStorage } from '@/composables/use-storage'
import { getRequestErrorMessage, notifyRequestError } from '@/helper/request-error'
import type { DNSQuery } from '@/types'
import { LoaderCircle, Search } from '@lucide/vue'
import { Separator, ToggleGroupItem, ToggleGroupRoot } from 'reka-ui'
import { computed, reactive, ref } from 'vue'

const DNS_TYPES = ['A', 'AAAA', 'HTTPS'] as const

const DNS_TYPE_LABELS: Record<number, string> = {
  1: 'A',
  5: 'CNAME',
  28: 'AAAA',
  65: 'HTTPS',
}

const open = defineModel<boolean>('open', { default: false })

const form = reactive({
  name: '',
  type: 'A',
})

const querying = ref(false)
const errorMessage = ref('')
const result = ref<DNSQuery | null>(null)
const queryHistory = useStorage<string[]>('cache/dns-query-name-history', [])

const answerList = computed(() => result.value?.Answer ?? [])
const question = computed(() => result.value?.Question?.[0])

const recordTypeLabel = (type: number) => DNS_TYPE_LABELS[type] ?? `TYPE ${type}`

const saveHistory = (name: string) => {
  const next = queryHistory.value.filter((item) => item !== name)
  next.unshift(name)
  queryHistory.value = next.slice(0, 8)
}

const runQuery = async () => {
  if (querying.value) return

  const name = form.name.trim()
  if (!name) {
    errorMessage.value = '请输入要查询的域名。'
    result.value = null
    return
  }

  saveHistory(name)
  querying.value = true
  errorMessage.value = ''
  result.value = null

  try {
    result.value = await queryDNS({ name, type: form.type })
  } catch (error) {
    errorMessage.value = getRequestErrorMessage(error)
    notifyRequestError(error)
  } finally {
    querying.value = false
  }
}

const useHistoryName = (name: string) => {
  form.name = name
}
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="DNS 查询"
    description="查询结果直接来自当前后端，不会生成模拟结果。"
  >
    <div class="zd-mobile-settings-dns-query">
      <form
        class="zd-mobile-settings-dns-form"
        data-slot="field-group"
        @submit.prevent="runQuery"
      >
        <label
          class="zd-mobile-field"
          data-slot="field"
          for="mobile-dns-query-name"
        >
          <span data-slot="field-label">域名</span>
          <input
            id="mobile-dns-query-name"
            v-model="form.name"
            class="zd-mobile-input"
            type="text"
            inputmode="url"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="search"
            placeholder="example.com"
          />
        </label>

        <div
          class="zd-mobile-field"
          data-slot="field"
        >
          <span data-slot="field-label">记录类型</span>
          <ToggleGroupRoot
            class="zd-mobile-toggle-group"
            type="single"
            :roving-focus="false"
            :model-value="form.type"
            aria-label="记录类型"
          >
            <ToggleGroupItem
              v-for="type in DNS_TYPES"
              :key="type"
              :value="type"
              @click="form.type = type"
            >
              {{ type }}
            </ToggleGroupItem>
          </ToggleGroupRoot>
        </div>

        <div
          v-if="queryHistory.length"
          class="zd-mobile-field"
          data-slot="field"
        >
          <span data-slot="field-label">最近查询</span>
          <div class="zd-mobile-settings-history-list">
            <Button
              v-for="item in queryHistory"
              :key="item"
              type="button"
              size="sm"
              :variant="form.name === item ? 'secondary' : 'outline'"
              @click="useHistoryName(item)"
            >
              {{ item }}
            </Button>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          :disabled="querying"
        >
          <LoaderCircle
            v-if="querying"
            class="zd-spin"
            data-icon="inline-start"
            aria-hidden="true"
          />
          <Search
            v-else
            data-icon="inline-start"
            aria-hidden="true"
          />
          {{ querying ? '查询中…' : '开始查询' }}
        </Button>
      </form>

      <MobileAlert
        v-if="errorMessage"
        destructive
      >
        {{ errorMessage }}
      </MobileAlert>

      <section
        v-else-if="result"
        class="zd-mobile-settings-dns-result"
      >
        <Separator
          decorative
          class="zd-mobile-separator"
        />
        <div class="zd-mobile-settings-dns-summary">
          <MobileBadge variant="secondary">状态码 {{ result.status }}</MobileBadge>
          <MobileBadge>{{ answerList.length }} 条 Answer</MobileBadge>
        </div>

        <p
          v-if="question"
          class="zd-mobile-settings-dns-question"
        >
          {{ question.Name }} · {{ recordTypeLabel(question.Qtype) }}
        </p>

        <div
          v-if="answerList.length"
          class="zd-mobile-settings-dns-answer-list"
        >
          <article
            v-for="(answer, index) in answerList"
            :key="`${answer.name}-${answer.type}-${answer.data}-${index}`"
            class="zd-mobile-settings-dns-answer"
          >
            <div class="zd-mobile-settings-dns-answer-heading">
              <MobileBadge>{{ recordTypeLabel(answer.type) }}</MobileBadge>
              <span class="zd-mobile-settings-dns-ttl zd-mobile-numeric">
                TTL {{ answer.TTL }}
              </span>
            </div>
            <p class="zd-mobile-settings-dns-answer-name">
              {{ answer.name }}
            </p>
            <p class="zd-mobile-settings-dns-answer-data">
              {{ answer.data }}
            </p>
          </article>
        </div>

        <MobileEmptyState
          v-else
          :icon="Search"
          title="没有解析记录"
          description="后端返回了空 Answer。"
        />
      </section>

      <MobileAlert
        v-else
        :icon="Search"
      >
        输入域名并选择记录类型，结果会按后端原始响应展示。
      </MobileAlert>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-mobile-settings-dns-query,
.zd-mobile-settings-dns-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.zd-mobile-settings-history-list {
  display: flex;
  gap: 8px;
  margin: 0 -16px;
  padding: 4px 16px;
  overflow-x: auto;
  scrollbar-width: none;
}

.zd-mobile-settings-history-list::-webkit-scrollbar {
  display: none;
}

.zd-mobile-settings-dns-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.zd-mobile-settings-dns-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.zd-mobile-settings-dns-question {
  margin: 0;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 17px;
  overflow-wrap: anywhere;
}

.zd-mobile-settings-dns-answer-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.zd-mobile-settings-dns-answer {
  padding: 12px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-mobile-settings-dns-answer-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.zd-mobile-settings-dns-ttl {
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 15px;
}

.zd-mobile-settings-dns-answer-name {
  margin: 7px 0 0;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}

.zd-mobile-settings-dns-answer-data {
  margin: 4px 0 0;
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 560;
  overflow-wrap: anywhere;
}

</style>
