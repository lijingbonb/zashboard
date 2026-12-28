<script setup lang="ts">
import { Search, X } from '@lucide/vue'

withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    ariaLabel?: string
  }>(),
  {
    placeholder: '搜索',
    ariaLabel: '搜索',
  },
)

defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <label class="zd-mobile-search">
    <Search
      class="zd-mobile-search-icon"
      aria-hidden="true"
    />
    <input
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="ariaLabel"
      type="search"
      autocomplete="off"
      enterkeyhint="search"
      class="zd-mobile-search-input"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <button
      v-if="modelValue"
      type="button"
      class="zd-mobile-search-clear"
      aria-label="清空搜索"
      @click="$emit('update:modelValue', '')"
    >
      <X class="size-4" />
    </button>
  </label>
</template>
