<script lang="ts">
import type { HTMLAttributes } from 'vue'
import type { ButtonVariants } from '.'
import type { PrimitiveProps } from 'reka-ui'
import { Primitive } from 'reka-ui'
import { cn } from '@/lib/utils'
import { buttonVariants } from '.'

interface Props extends PrimitiveProps {
  variant?: ButtonVariants['variant']
  size?: ButtonVariants['size']
  class?: HTMLAttributes['class']
}
</script>

<script setup lang="ts">
defineOptions({ name: 'UiButton', inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  as: 'button',
  variant: 'primary',
  size: 'md',
})
</script>

<template>
  <Primitive
    data-slot="button"
    v-bind="$attrs"
    :as="as"
    :as-child="asChild"
    :type="$attrs.type ?? (as === 'button' && !asChild ? 'button' : undefined)"
    :class="cn(buttonVariants({ variant, size }), props.class)"
  >
    <slot />
  </Primitive>
</template>
