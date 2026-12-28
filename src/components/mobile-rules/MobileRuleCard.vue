<script setup lang="ts">
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import { Button } from '@/components/ui/button'
import { EMPTY_CELL, formatRuleHitCount, getRuleSize } from '@/helper/rules'
import type { Rule } from '@/types'
import { RefreshCw } from '@lucide/vue'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    rule: Rule
    position: number
    enabled?: boolean
    canToggle?: boolean
    canUpdate?: boolean
    toggling?: boolean
    updating?: boolean
  }>(),
  {
    enabled: false,
    canToggle: false,
    canUpdate: false,
    toggling: false,
    updating: false,
  },
)

defineEmits<{
  toggle: []
  update: []
}>()

const typeLabel = computed(() => props.rule.type || '未分类')
const payloadLabel = computed(() => props.rule.payload || EMPTY_CELL)
const proxyLabel = computed(() => props.rule.proxy || EMPTY_CELL)
const size = computed(() => getRuleSize(props.rule))
const sizeLabel = computed(() => {
  const value = size.value
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return ''
  return value.toLocaleString()
})
const hasExtra = computed(() => Boolean(props.rule.extra))
const hitCount = computed(() => formatRuleHitCount(props.rule.extra?.hitCount))
const missCount = computed(() => formatRuleHitCount(props.rule.extra?.missCount))
const showFooter = computed(() => Boolean(sizeLabel.value || hasExtra.value || props.canToggle))
</script>

<template>
  <article
    class="zd-mobile-card zd-rule-card"
    :class="{ 'is-disabled': canToggle && !enabled }"
  >
    <header class="zd-rule-card-header">
      <div class="zd-rule-card-tags">
        <span class="zd-rule-index zd-mobile-numeric">#{{ position }}</span>
        <span
          class="zd-mobile-pill zd-rule-type"
          data-tone="violet"
        >
          {{ typeLabel }}
        </span>
        <span
          v-if="canToggle"
          class="zd-mobile-pill"
          :data-tone="enabled ? 'good' : 'medium'"
        >
          {{ enabled ? '已启用' : '已停用' }}
        </span>
      </div>

      <Button
        v-if="canUpdate"
        type="button"
        variant="ghost"
        size="sm"
        class="zd-rule-update"
        :disabled="updating"
        :aria-label="`更新规则集 ${rule.payload}`"
        @click="$emit('update')"
      >
        <RefreshCw :class="{ 'zd-spin': updating }" />
        {{ updating ? '更新中' : '更新' }}
      </Button>
    </header>

    <div class="zd-rule-card-match">
      <p class="zd-rule-card-label">匹配内容</p>
      <p
        class="zd-rule-card-payload"
        :class="{ 'is-empty': !rule.payload }"
      >
        {{ payloadLabel }}
      </p>
    </div>

    <div class="zd-rule-card-proxy">
      <span>出站策略</span>
      <strong>{{ proxyLabel }}</strong>
    </div>

    <footer
      v-if="showFooter"
      class="zd-rule-card-footer"
    >
      <div
        v-if="sizeLabel || hasExtra"
        class="zd-rule-card-metrics"
      >
        <span v-if="sizeLabel">
          大小
          <strong class="zd-mobile-numeric">{{ sizeLabel }}</strong>
        </span>
        <span v-if="hasExtra">
          命中
          <strong class="zd-mobile-numeric">{{ hitCount }}</strong>
        </span>
        <span v-if="hasExtra">
          未命中
          <strong class="zd-mobile-numeric">{{ missCount }}</strong>
        </span>
      </div>

      <div
        v-if="canToggle"
        class="zd-rule-card-toggle"
      >
        <span>{{ toggling ? '处理中…' : enabled ? '已启用' : '已停用' }}</span>
        <MobileSwitch
          :model-value="enabled"
          :disabled="toggling"
          :ariaLabel="`${enabled ? '停用' : '启用'}第 ${position} 条规则`"
          @update:model-value="$emit('toggle')"
        />
      </div>
    </footer>
  </article>
</template>

<style scoped>
.zd-rule-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 20px;
}

.zd-rule-card.is-disabled {
  border-color: rgba(255, 207, 112, 0.16);
}

.zd-rule-card-header {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.zd-rule-card-tags {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.zd-rule-index {
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 600;
}

.zd-rule-type {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zd-rule-update {
  min-height: 34px;
  flex: 0 0 auto;
  padding: 0 10px;
  border: 1px solid rgba(102, 224, 255, 0.16);
  border-radius: 12px;
  color: var(--zd-cyan);
  background: rgba(102, 224, 255, 0.075);
}

.zd-rule-card-match {
  min-width: 0;
}

.zd-rule-card-label {
  margin: 0 0 4px;
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.zd-rule-card-payload {
  margin: 0;
  color: var(--zd-text);
  font-size: 13.5px;
  line-height: 20px;
  font-weight: 560;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.zd-rule-card-payload.is-empty {
  color: var(--zd-text-3);
}

.zd-rule-card.is-disabled .zd-rule-card-payload,
.zd-rule-card.is-disabled .zd-rule-card-proxy strong {
  opacity: 0.58;
}

.zd-rule-card-proxy {
  display: flex;
  min-width: 0;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 11px;
  border: 1px solid var(--zd-divider);
  border-radius: 14px;
  background: var(--zd-muted);
  font-size: 11px;
  line-height: 16px;
}

.zd-rule-card-proxy span {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}

.zd-rule-card-proxy strong {
  min-width: 0;
  overflow: hidden;
  color: var(--zd-text-2);
  font-weight: 560;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-rule-card-footer {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 11px;
  border-top: 1px solid var(--zd-divider);
}

.zd-rule-card-metrics {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 10px;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
}

.zd-rule-card-metrics strong {
  margin-left: 2px;
  color: var(--zd-text-2);
  font-weight: 600;
}

.zd-rule-card-toggle {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
}
</style>
