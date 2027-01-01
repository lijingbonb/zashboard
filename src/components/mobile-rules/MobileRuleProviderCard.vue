<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { EMPTY_CELL } from '@/helper/rules'
import { fromNow } from '@/helper/utils'
import type { RuleProvider } from '@/types'
import { RefreshCw } from '@lucide/vue'
import dayjs from 'dayjs'
import { computed } from 'vue'
import MobileRuleStrip from './MobileRuleStrip.vue'

const props = withDefaults(
  defineProps<{
    provider: RuleProvider
    position: number
    expanded: boolean
    canUpdate?: boolean
    updating?: boolean
  }>(),
  {
    canUpdate: false,
    updating: false,
  },
)

defineEmits<{
  toggleExpanded: []
  update: []
}>()

const ruleCountLabel = computed(() =>
  Number.isFinite(props.provider.ruleCount)
    ? props.provider.ruleCount.toLocaleString()
    : EMPTY_CELL,
)
const providerMeta = computed(() => {
  const { behavior, vehicleType, type, format } = props.provider
  return [behavior, vehicleType, type, format].filter(Boolean).join(' · ')
})
const updatedAtLabel = computed(() => {
  const raw = props.provider.updatedAt
  if (!raw || !dayjs(raw).isValid()) return ''
  return fromNow(raw)
})
</script>

<template>
  <MobileRuleStrip
    class="zd-provider-card"
    :position="position"
    :expanded="expanded"
    @toggle-expanded="$emit('toggleExpanded')"
  >
    <template #main>
      <span class="zd-provider-name">{{ provider.name || EMPTY_CELL }}</span>
      <span class="zd-provider-count zd-mobile-numeric">{{ ruleCountLabel }} 条规则</span>
    </template>

    <template #meta>
      <span
        v-if="providerMeta"
        class="zd-provider-meta"
      >
        {{ providerMeta }}
      </span>
      <span
        v-if="updatedAtLabel"
        class="zd-provider-updated"
        :title="provider.updatedAt"
      >
        更新于 {{ updatedAtLabel }}
      </span>
    </template>

    <Button
      v-if="canUpdate"
      type="button"
      variant="ghost"
      size="sm"
      class="zd-rule-update zd-provider-update"
      :disabled="updating"
      :aria-label="`更新规则集 ${provider.name}`"
      @click="$emit('update')"
    >
      <RefreshCw :class="{ 'zd-spin': updating }" />
      {{ updating ? '更新中' : '更新' }}
    </Button>
  </MobileRuleStrip>
</template>

<style scoped>
.zd-provider-name,
.zd-provider-meta {
  min-width: 0;
  flex: 1 1 auto;
}

.zd-provider-name {
  font-weight: 650;
}

.zd-provider-count {
  flex: none;
  color: var(--zd-cyan);
  font-size: 11.5px;
}

.zd-provider-updated {
  max-width: 45%;
  flex: none;
  color: var(--zd-text-3);
}
</style>
