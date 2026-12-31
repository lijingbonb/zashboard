<script setup lang="ts">
import { Button } from '@/components/ui/button'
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
  <label
    class="zd-mobile-search"
    data-slot="input-group"
  >
    <span data-slot="input-group-addon">
      <Search
        class="zd-mobile-search-icon"
        aria-hidden="true"
      />
    </span>
    <input
      data-slot="input-group-control"
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="ariaLabel"
      type="search"
      autocomplete="off"
      enterkeyhint="search"
      class="zd-mobile-search-input"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <span
      v-if="modelValue"
      data-slot="input-group-addon"
    >
      <Button
        variant="ghost"
        size="icon-sm"
        class="zd-mobile-search-clear"
        aria-label="清空搜索"
        @click="$emit('update:modelValue', '')"
      >
        <X data-icon="inline-end" />
      </Button>
    </span>
  </label>
</template>
