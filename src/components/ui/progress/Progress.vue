<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ProgressRootProps } from 'reka-ui'
import { ProgressIndicator, ProgressRoot } from 'reka-ui'
import { computed } from 'vue'
import { cn } from '@/lib/utils'

interface Props extends ProgressRootProps {
  class?: HTMLAttributes['class']
}

defineOptions({ name: 'UiProgress', inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  modelValue: 0,
})

const progress = computed(() => {
  const value = props.modelValue
  if (value === null || value === undefined || Number.isNaN(value)) return 0

  const max = props.max && props.max > 0 ? props.max : 100
  return Math.min(100, Math.max(0, (value / max) * 100))
})
</script>

<template>
  <ProgressRoot
    v-bind="$attrs"
    :as="as"
    :as-child="asChild"
    :model-value="modelValue"
    :max="max"
    :get-value-label="getValueLabel"
    :get-value-text="getValueText"
    :class="cn('bg-primary/15 relative h-2 w-full overflow-hidden rounded-full', props.class)"
  >
    <ProgressIndicator
      class="bg-primary h-full w-full flex-1 rounded-full transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none"
      :style="{ transform: `translateX(-${100 - progress}%)` }"
    />
  </ProgressRoot>
</template>
