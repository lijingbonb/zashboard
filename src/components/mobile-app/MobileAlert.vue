<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  icon?: Component
  title?: string
  destructive?: boolean
}>()
</script>

<template>
  <div
    class="zd-mobile-alert"
    data-slot="alert"
    :data-variant="destructive ? 'destructive' : 'default'"
    :role="destructive ? 'alert' : 'status'"
  >
    <component
      :is="icon"
      v-if="icon"
      aria-hidden="true"
    />
    <div class="min-w-0 flex-1">
      <strong
        v-if="title"
        data-slot="alert-title"
      >
        {{ title }}
      </strong>
      <div data-slot="alert-description"><slot /></div>
    </div>
    <slot name="action" />
  </div>
</template>
