<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'default' | 'outline' | 'secondary' | 'destructive'
  }>(),
  { variant: 'outline' },
)
</script>

<template>
  <span
    data-slot="badge"
    :data-variant="variant"
    class="zd-mobile-badge"
  >
    <slot />
  </span>
</template>
