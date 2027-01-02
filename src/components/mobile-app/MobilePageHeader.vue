<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { ChevronLeft } from '@lucide/vue'
import type { Component } from 'vue'
import { useRouter } from 'vue-router'
import MobileBadge from './MobileBadge.vue'

const props = defineProps<{
  title: string
  subtitle?: string
  eyebrow?: string
  icon?: Component
  backTo?: string
}>()

const router = useRouter()

const goBack = () => {
  const previous = router.options.history.state?.back
  const { backTo } = props
  // Pop the original parent entry, including its query. A deep link or a
  // shortcut from another tab needs the parent in place of the detail.
  if (backTo && (typeof previous !== 'string' || router.resolve(previous).path !== backTo)) {
    return router.replace(backTo)
  }
  router.back()
}
</script>

<template>
  <header class="zd-mobile-page-header">
    <div class="zd-mobile-page-heading">
      <Button
        v-if="backTo"
        variant="outline"
        size="icon"
        class="zd-mobile-back-button"
        aria-label="返回"
        @click="goBack"
      >
        <ChevronLeft data-icon="inline-start" />
      </Button>
      <div
        v-else-if="icon"
        class="zd-brand-mark zd-mobile-page-mark"
        aria-hidden="true"
      >
        <component :is="icon" />
      </div>

      <div class="min-w-0">
        <p class="zd-mobile-page-eyebrow">
          {{ eyebrow || 'Mobile Console' }}
        </p>
        <h1 class="zd-mobile-page-title">
          <slot name="title">{{ title }}</slot>
        </h1>
        <p
          v-if="subtitle"
          class="zd-mobile-page-subtitle"
        >
          {{ subtitle }}
        </p>
      </div>
    </div>

    <div
      v-if="$slots.pill || $slots.actions"
      class="zd-mobile-page-actions"
      :class="{ 'has-pill': $slots.pill }"
    >
      <MobileBadge
        v-if="$slots.pill"
        class="zd-mobile-pill"
      >
        <slot name="pill" />
      </MobileBadge>
      <slot name="actions" />
    </div>
  </header>
</template>
