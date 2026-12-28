<script setup lang="ts" generic="T extends string">
export type MobileFilterOption<TValue extends string = string> = {
  value: TValue
  label: string
  count?: number
}

defineProps<{
  modelValue: T
  options: MobileFilterOption<T>[]
  ariaLabel: string
}>()

defineEmits<{
  'update:modelValue': [value: T]
}>()
</script>

<template>
  <div
    class="zd-mobile-chip-scroll"
    role="tablist"
    :aria-label="ariaLabel"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      class="zd-mobile-chip"
      :class="{ 'is-active': modelValue === option.value }"
      :aria-selected="modelValue === option.value"
      @click="$emit('update:modelValue', option.value)"
    >
      <span>{{ option.label }}</span>
      <span
        v-if="option.count !== undefined"
        class="zd-mobile-chip-count"
      >
        {{ option.count }}
      </span>
    </button>
  </div>
</template>
