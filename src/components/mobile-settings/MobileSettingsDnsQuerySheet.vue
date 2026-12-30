<script setup lang="ts">
import { queryDNS } from '@/assembly/config'
import MobileEmptyState from '@/components/mobile-app/MobileEmptyState.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { useStorage } from '@/composables/use-storage'
import { getRequestErrorMessage, notifyRequestError } from '@/helper/request-error'
import type { DNSQuery } from '@/types'
import { LoaderCircle, Search } from '@lucide/vue'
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
        @submit.prevent="runQuery"
      >
        <label
          class="zd-mobile-settings-field"
          for="mobile-dns-query-name"
        >
          <span class="zd-mobile-settings-field-label">域名</span>
          <input
            id="mobile-dns-query-name"
            v-model="form.name"
            class="zd-mobile-settings-input"
            type="text"
            inputmode="url"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="search"
            placeholder="example.com"
          />
        </label>

        <div class="zd-mobile-settings-field">
          <span class="zd-mobile-settings-field-label">记录类型</span>
          <div class="zd-mobile-settings-chip-row">
            <button
              v-for="type in DNS_TYPES"
              :key="type"
              type="button"
              class="zd-mobile-settings-chip"
              :class="{ 'is-active': form.type === type }"
              @click="form.type = type"
            >
              {{ type }}
            </button>
          </div>
        </div>

        <div
          v-if="queryHistory.length"
          class="zd-mobile-settings-history"
        >
          <span class="zd-mobile-settings-field-label">最近查询</span>
          <div class="zd-mobile-settings-history-list">
            <button
              v-for="item in queryHistory"
              :key="item"
              type="button"
              class="zd-mobile-settings-history-chip"
              :class="{ 'is-active': form.name === item }"
              @click="useHistoryName(item)"
            >
              {{ item }}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          variant="ghost"
          class="zd-mobile-settings-dns-submit zd-mobile-button-primary"
          :disabled="querying"
        >
          <LoaderCircle
            v-if="querying"
            class="zd-spin size-4"
            aria-hidden="true"
          />
          <Search
            v-else
            class="size-4"
            aria-hidden="true"
          />
          {{ querying ? '查询中…' : '开始查询' }}
        </Button>
      </form>

      <p
        v-if="errorMessage"
        class="zd-mobile-settings-dns-error"
        role="alert"
      >
        {{ errorMessage }}
      </p>

      <section
        v-else-if="result"
        class="zd-mobile-settings-dns-result"
      >
        <div class="zd-mobile-settings-dns-summary">
          <span
            class="zd-mobile-pill"
            :data-tone="answerList.length ? 'good' : 'medium'"
          >
            状态码 {{ result.status }}
          </span>
          <span class="zd-mobile-pill"> {{ answerList.length }} 条 Answer </span>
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
              <span class="zd-mobile-pill">{{ recordTypeLabel(answer.type) }}</span>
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

      <div
        v-else
        class="zd-mobile-settings-dns-idle"
      >
        <Search
          class="size-5"
          aria-hidden="true"
        />
        <p>输入域名并选择记录类型，结果会按后端原始响应展示。</p>
      </div>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-mobile-settings-dns-query {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zd-mobile-settings-dns-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.zd-mobile-settings-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.zd-mobile-settings-field-label {
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 16px;
  font-weight: 600;
}

.zd-mobile-settings-input {
  width: 100%;
  min-width: 0;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  outline: none;
  color: var(--zd-text);
  background: var(--zd-field);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease;
}

.zd-mobile-settings-input::placeholder {
  color: var(--zd-text-3);
}

.zd-mobile-settings-input:focus {
  border-color: var(--zd-selected-border);
  box-shadow: 0 0 0 2px var(--zd-border);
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
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  background: var(--zd-muted);
  font-size: 11.5px;
  font-weight: 570;
}

.zd-mobile-settings-chip.is-active {
  border-color: var(--zd-selected-border);
  color: var(--zd-selected-text);
  background: var(--zd-glass);
  box-shadow: var(--zd-shadow-sm);
}

.zd-mobile-settings-history {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.zd-mobile-settings-history-list {
  display: flex;
  gap: 6px;
  margin: 0 -16px;
  padding: 0 16px 2px;
  overflow-x: auto;
  scrollbar-width: none;
}

.zd-mobile-settings-history-list::-webkit-scrollbar {
  display: none;
}

.zd-mobile-settings-history-chip {
  min-height: 32px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-text-3);
  background: var(--zd-muted);
  font-size: 10.5px;
}

.zd-mobile-settings-history-chip.is-active {
  color: var(--zd-text);
  border-color: var(--zd-selected-border);
  background: var(--zd-selected);
}

.zd-mobile-settings-dns-submit {
  min-height: 46px;
  border-radius: var(--zinc-control);
  font-size: 13px;
  font-weight: 620;
}

.zd-mobile-settings-dns-error {
  margin: 0;
  padding: 11px 12px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-radius);
  color: var(--zd-danger);
  background: var(--zd-muted);
  font-size: 11px;
  line-height: 17px;
  overflow-wrap: anywhere;
}

.zd-mobile-settings-dns-result {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 13px;
  border-top: 1px solid var(--zd-divider);
}

.zd-mobile-settings-dns-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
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
  padding: 11px;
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

.zd-mobile-settings-dns-idle {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px;
  border: 1px dashed var(--zd-border);
  border-radius: var(--zinc-radius);
  color: var(--zd-text-3);
}

.zd-mobile-settings-dns-idle p {
  margin: 0;
  font-size: 11px;
  line-height: 17px;
}
</style>
