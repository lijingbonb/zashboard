<script setup lang="ts">
import MobileBottomNav from '@/components/mobile-dashboard/MobileBottomNav.vue'
import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import { useMobileTabNavigation } from '@/composables/use-mobile-tab-navigation'

withDefaults(
  defineProps<{
    active?: MobileDashboardNavKey
    showNav?: boolean
  }>(),
  {
    showNav: true,
  },
)

const navigate = useMobileTabNavigation()
</script>

<template>
  <div class="mobile-dashboard">
    <div
      class="zd-dashboard-scroll"
      data-page-swipe-ignore
    >
      <div class="zd-dashboard-shell">
        <div class="zd-dashboard-stack">
          <slot />
        </div>
      </div>
    </div>

    <MobileBottomNav
      v-if="showNav"
      :active="active"
      @navigate="navigate"
    />
  </div>
</template>
