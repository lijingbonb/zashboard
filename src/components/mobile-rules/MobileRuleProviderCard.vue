<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { EMPTY_CELL } from '@/helper/rules'
import { fromNow } from '@/helper/utils'
import type { RuleProvider } from '@/types'
import { RefreshCw } from '@lucide/vue'
import dayjs from 'dayjs'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    provider: RuleProvider
    position: number
    canUpdate?: boolean
    updating?: boolean
  }>(),
  {
    canUpdate: false,
    updating: false,
  },
)

defineEmits<{
  update: []
}>()

const nameLabel = computed(() => props.provider.name || EMPTY_CELL)
const ruleCountLabel = computed(() =>
  Number.isFinite(props.provider.ruleCount)
    ? props.provider.ruleCount.toLocaleString()
    : EMPTY_CELL,
)
const detailTags = computed(() =>
  [props.provider.behavior, props.provider.vehicleType].filter(Boolean),
)
const providerMeta = computed(() =>
  [props.provider.type, props.provider.format].filter(Boolean).join(' · '),
)
const updatedAtLabel = computed(() => {
  const raw = props.provider.updatedAt
  if (!raw || !dayjs(raw).isValid()) return ''
  return fromNow(raw)
})
</script>

<template>
  <article class="zd-mobile-card zd-provider-card">
    <header class="zd-provider-header">
      <div class="zd-provider-heading">
        <div class="zd-provider-title-row">
          <span class="zd-provider-index zd-mobile-numeric">#{{ position }}</span>
          <h3 class="zd-provider-name">
            {{ nameLabel }}
          </h3>
        </div>
        <p class="zd-provider-count">
          <strong class="zd-mobile-numeric">{{ ruleCountLabel }}</strong>
          条规则
        </p>
      </div>

      <Button
        v-if="canUpdate"
        type="button"
        variant="ghost"
        size="sm"
        class="zd-provider-update"
        :disabled="updating"
        :aria-label="`更新规则集 ${provider.name}`"
        @click="$emit('update')"
      >
        <RefreshCw :class="{ 'zd-spin': updating }" />
        {{ updating ? '更新中' : '更新' }}
      </Button>
    </header>

    <div
      v-if="detailTags.length"
      class="zd-provider-tags"
    >
      <span
        v-for="tag in detailTags"
        :key="tag"
        class="zd-mobile-pill"
      >
        {{ tag }}
      </span>
    </div>

    <footer
      v-if="updatedAtLabel || providerMeta"
      class="zd-provider-footer"
    >
      <span
        v-if="updatedAtLabel"
        :title="provider.updatedAt"
      >
        更新于 {{ updatedAtLabel }}
      </span>
      <span
        v-if="providerMeta"
        class="zd-provider-meta"
      >
        {{ providerMeta }}
      </span>
    </footer>
  </article>
</template>

<style scoped>
.zd-provider-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  border-radius: 20px;
}

.zd-provider-header {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.zd-provider-heading {
  min-width: 0;
  flex: 1;
}

.zd-provider-title-row {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 7px;
}

.zd-provider-index {
  flex: 0 0 auto;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 600;
}

.zd-provider-name {
  min-width: 0;
  overflow: hidden;
  margin: 0;
  color: var(--zd-text);
  font-size: 14px;
  line-height: 20px;
  font-weight: 620;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-provider-count {
  margin: 4px 0 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.zd-provider-count strong {
  margin-right: 3px;
  color: var(--zd-text-2);
  font-size: 12px;
  font-weight: 600;
}

.zd-provider-update {
  min-height: 34px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 1px solid rgba(102, 224, 255, 0.16);
  border-radius: 12px;
  color: var(--zd-cyan);
  background: rgba(102, 224, 255, 0.075);
}

.zd-provider-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.zd-provider-footer {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 5px 12px;
  padding-top: 10px;
  border-top: 1px solid var(--zd-divider);
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.zd-provider-meta {
  margin-left: auto;
  text-align: right;
}
</style>
