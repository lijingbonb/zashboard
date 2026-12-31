<script setup lang="ts">
import { Primitive } from 'reka-ui'

withDefaults(
  defineProps<{
    title: string
    heading?: 'h1' | 'h2'
    as?: 'section' | 'div'
  }>(),
  { heading: 'h2', as: 'section' },
)
</script>

<template>
  <Primitive
    :as="as"
    class="zd-mobile-card zd-mobile-card-pad"
    data-slot="card"
  >
    <header
      class="zd-mobile-card-header"
      data-slot="card-header"
    >
      <div class="zd-mobile-card-heading">
        <component
          :is="heading"
          class="zd-mobile-card-title"
          data-slot="card-title"
        >
          {{ title }}
        </component>
        <span
          v-if="$slots.description"
          data-slot="card-description"
        >
          <slot name="description" />
        </span>
      </div>
      <slot name="action" />
    </header>
    <slot />
  </Primitive>
</template>
