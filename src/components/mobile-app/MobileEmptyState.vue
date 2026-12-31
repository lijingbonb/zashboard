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
  <div
    class="zd-mobile-empty"
    data-slot="empty"
  >
    <div
      v-if="icon"
      class="zd-mobile-empty-icon"
      aria-hidden="true"
    >
      <component :is="icon" />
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
      data-slot="empty-content"
    >
      <slot />
    </div>
  </div>
</template>
