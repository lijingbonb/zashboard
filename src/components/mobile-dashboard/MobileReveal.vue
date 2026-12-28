<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'
import { motion } from 'motion-v'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    index?: number
    class?: string
  }>(),
  {
    index: 0,
  },
)

const reducedMotion = usePreferredReducedMotion()
const shouldReduceMotion = computed(() => reducedMotion.value === 'reduce')

const initial = computed(() => (shouldReduceMotion.value ? false : { opacity: 0, y: 14 }))

const animate = computed(() => (shouldReduceMotion.value ? undefined : { opacity: 1, y: 0 }))

const transition = computed(() =>
  shouldReduceMotion.value
    ? { duration: 0 }
    : {
        duration: 0.42,
        delay: props.index * 0.045,
        ease: 'easeOut',
      },
)
</script>

<template>
  <motion.div
    :class="['zd-reveal', props.class]"
    :initial="initial"
    :animate="animate"
    :transition="transition"
  >
    <slot />
  </motion.div>
</template>
