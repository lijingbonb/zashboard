<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(
  defineProps<{
    icon?: Component
    title: string
    description?: string
  }>(),
  {
    description: '',
  },
)
</script>

<template>
  <div class="zd-mobile-empty">
    <div
      v-if="icon"
      class="zd-mobile-empty-icon"
      aria-hidden="true"
    >
      <component
        :is="icon"
        class="size-6"
      />
    </div>
    <p class="zd-mobile-empty-title">
      {{ title }}
    </p>
    <p
      v-if="description"
      class="zd-mobile-empty-description"
    >
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="mt-1"
    >
      <slot />
    </div>
  </div>
</template>
