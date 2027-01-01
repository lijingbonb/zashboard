<script setup lang="ts">
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import { Button } from '@/components/ui/button'
import { EMPTY_CELL, formatRuleHitCount, getRuleSize } from '@/helper/rules'
import type { Rule } from '@/types'
import { ArrowRight, RefreshCw } from '@lucide/vue'
import { computed } from 'vue'
import MobileRuleStrip from './MobileRuleStrip.vue'

const props = withDefaults(
  defineProps<{
    rule: Rule
    position: number
    expanded: boolean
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
  toggleExpanded: []
  toggle: []
  update: []
}>()

const metrics = computed(() => {
  const size = getRuleSize(props.rule)
  const { extra } = props.rule
  const values = []
  if (typeof size === 'number' && Number.isFinite(size) && size >= 0) {
    values.push(`大小 ${size.toLocaleString()}`)
  }
  if (extra) {
    values.push(
      `命中 ${formatRuleHitCount(extra.hitCount)}`,
      `未命中 ${formatRuleHitCount(extra.missCount)}`,
    )
  }
  return values.join(' · ')
})
</script>

<template>
  <MobileRuleStrip
    class="zd-rule-card"
    :class="{ 'is-disabled': canToggle && !enabled }"
    :position="position"
    :expanded="expanded"
    @toggle-expanded="$emit('toggleExpanded')"
  >
    <template #main>
      <span class="zd-rule-card-payload">{{ rule.payload || EMPTY_CELL }}</span>
      <ArrowRight
        class="size-3 shrink-0"
        aria-hidden="true"
      />
      <span class="zd-rule-card-proxy">
        <span class="sr-only">出站策略：</span>{{ rule.proxy || EMPTY_CELL }}
      </span>
    </template>

    <template #meta>
      <span
        class="zd-mobile-pill zd-rule-type"
        data-tone="violet"
      >
        {{ rule.type || '未分类' }}
      </span>
      <span
        v-if="metrics"
        class="zd-rule-card-metrics zd-mobile-numeric"
      >
        {{ metrics }}
      </span>
    </template>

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
    <div
      v-if="canToggle"
      class="zd-rule-card-toggle"
    >
      <MobileSwitch
        :model-value="enabled"
        :disabled="toggling"
        :ariaLabel="`${enabled ? '停用' : '启用'}第 ${position} 条规则`"
        @update:model-value="$emit('toggle')"
      />
      <span>{{ toggling ? '处理中…' : enabled ? '已启用' : '已停用' }}</span>
    </div>
  </MobileRuleStrip>
</template>

<style scoped>
.zd-rule-card.is-disabled {
  border-color: var(--zd-border);
}

.zd-rule-card.is-disabled .zd-rule-card-payload,
.zd-rule-card.is-disabled .zd-rule-card-proxy {
  opacity: 0.65;
}

.zd-rule-card :deep(.zd-rule-strip-body) {
  row-gap: 8px;
}

.zd-rule-card-payload {
  min-width: 0;
  max-width: 55%;
  flex: 0 1 auto;
  font-size: 14px;
}

.zd-rule-card-proxy {
  min-width: 0;
  max-width: 40%;
  flex: 0 1 auto;
  color: var(--zd-cyan);
  font-size: 13px;
}

.zd-rule-type {
  display: block;
  min-height: 18px;
  max-width: 50%;
  flex: none;
  padding: 0 6px;
  font-size: 10px;
  line-height: 16px;
  font-weight: 600;
  white-space: inherit;
}

.zd-rule-card-toggle {
  display: flex;
  width: 44px;
  height: 44px;
  flex: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  color: var(--zd-text-3);
  font-size: 9px;
  line-height: 14px;
  font-weight: 500;
}

.zd-rule-card-toggle :deep(.zd-mobile-switch) {
  position: relative;
  display: inline-flex;
  width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.zd-rule-card-toggle :deep(.zd-mobile-switch)::before {
  position: absolute;
  width: 34px;
  height: 21px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-radius);
  background: var(--zd-border);
  content: '';
  pointer-events: none;
}

.zd-rule-card-toggle :deep(.zd-mobile-switch[data-state='checked']::before) {
  border-color: var(--zd-primary);
  background: var(--zd-primary);
}

.zd-rule-card-toggle :deep(.zd-mobile-switch-thumb) {
  z-index: 1;
  width: 15px;
  height: 15px;
  transform: translateX(-6.5px);
}

.zd-rule-card-toggle :deep(.zd-mobile-switch[data-state='checked'] .zd-mobile-switch-thumb) {
  transform: translateX(6.5px);
}
</style>
