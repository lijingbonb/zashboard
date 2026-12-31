<script setup lang="ts" generic="T extends string">
import { useTemplateRef, watch } from 'vue'
import MobileBadge from './MobileBadge.vue'

export type MobileFilterOption<TValue extends string = string> = {
  value: TValue
  label: string
  count?: number
}

const props = defineProps<{
  modelValue: T
  options: MobileFilterOption<T>[]
  ariaLabel: string
}>()

defineEmits<{
  'update:modelValue': [value: T]
}>()

const strip = useTemplateRef('strip')
watch(
  [strip, () => props.modelValue],
  ([row]) => {
    if (!row || row.scrollWidth <= row.clientWidth) return
    const tab = row.querySelector('.is-active')?.getBoundingClientRect()
    if (!tab) return
    const bounds = row.getBoundingClientRect()
    // Match scroll-snap-align: start. Scrolling just to the right edge can
    // snap back to the previous chip and leave the selected one clipped.
    if (tab.left < bounds.left || tab.right > bounds.right) {
      row.scrollLeft += tab.left - bounds.left
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <div
    ref="strip"
    class="zd-mobile-chip-scroll"
    data-slot="tabs-list"
    role="tablist"
    :aria-label="ariaLabel"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      data-slot="tabs-trigger"
      class="zd-mobile-chip"
      :class="{ 'is-active': modelValue === option.value }"
      :aria-selected="modelValue === option.value"
      @click="$emit('update:modelValue', option.value)"
    >
      <span>{{ option.label }}</span>
      <MobileBadge
        v-if="option.count !== undefined"
        variant="secondary"
        class="zd-mobile-chip-count"
      >
        {{ option.count }}
      </MobileBadge>
    </button>
  </div>
</template>
