<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

defineOptions({ name: 'UiCard' })

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div
    :class="
      cn(
        'border-base-content/8 bg-base-100/55 text-base-content flex flex-col gap-4 rounded-3xl border py-4 shadow-sm backdrop-blur-xl',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
