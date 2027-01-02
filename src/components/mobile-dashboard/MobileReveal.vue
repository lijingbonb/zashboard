<script setup lang="ts">
import { skipMobileRevealKey } from '@/composables/use-mobile-tab-navigation'
import { usePreferredReducedMotion } from '@vueuse/core'
import { motion } from 'motion-v'
import { computed, inject } from 'vue'

const props = withDefaults(
  defineProps<{
    index?: number
    class?: string
  }>(),
  {
    index: 0,
  },
)

const sliding = inject(skipMobileRevealKey, null)
// Decide once at mount so finishing a slide never starts a second entrance.
const skipEntrance = sliding?.value
const reducedMotion = usePreferredReducedMotion()
const reduce = computed(() => reducedMotion.value === 'reduce')

// A swipe can start during the first reveal. Pin its final styles without
// replacing the wrapper or restarting the entrance after a cancelled swipe.
const interrupted = computed<boolean>((previous) => previous || !!sliding?.value)
</script>

<template>
  <div
    v-if="skipEntrance"
    :class="['zd-reveal', props.class]"
  >
    <slot />
  </div>
  <motion.div
    v-else
    :class="['zd-reveal', props.class, { 'transform-none! opacity-100!': interrupted }]"
    :initial="reduce ? false : { opacity: 0, y: 14 }"
    :animate="{ opacity: 1, y: 0 }"
    :transition="
      reduce ? { duration: 0 } : { duration: 0.42, delay: index * 0.045, ease: 'easeOut' }
    "
  >
    <slot />
  </motion.div>
</template>
