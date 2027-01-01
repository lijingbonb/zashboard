<script setup lang="ts">
import MobileBottomNav from '@/components/mobile-dashboard/MobileBottomNav.vue'
import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import {
  MOBILE_ROUTES,
  MOBILE_TAB_KEYS,
  useMobileTabNavigation,
} from '@/composables/use-mobile-tab-navigation'
import { findScrollable } from '@/composables/use-overscroll-lock'
import { animatedOverlayDims, openDialogCount } from '@/helper/dialog'
import { useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'

const props = withDefaults(
  defineProps<{
    active?: MobileDashboardNavKey
    showNav?: boolean
  }>(),
  {
    showNav: true,
  },
)

const navigate = useMobileTabNavigation()
const route = useRoute()
const scroller = useTemplateRef('scroller')
defineExpose({ scroller })
let start: Touch | undefined

const onTouchStart = (event: TouchEvent) => {
  start = undefined
  if (!props.showNav || !props.active || route.path !== MOBILE_ROUTES[props.active]) return
  if (event.touches.length !== 1 || openDialogCount.value || animatedOverlayDims.size) return

  const target = event.target
  if (!(target instanceof Element)) return
  if (
    target.closest(
      '.zd-mobile-chip-scroll, .zd-traffic-chart, input, textarea, select, [contenteditable], [role="slider"]',
    ) ||
    findScrollable(target, 'x')
  )
    return

  start = event.touches[0]
}

const onTouchMove = (event: TouchEvent) => {
  if (!start) return
  const touch = event.touches[0]
  const dy = Math.abs(touch.clientY - start.clientY)
  if (event.touches.length !== 1 || (dy >= 10 && dy >= Math.abs(touch.clientX - start.clientX))) {
    start = undefined
  }
}

const onTouchEnd = (event: TouchEvent) => {
  const origin = start
  start = undefined
  const active = props.active
  if (!origin || !active || event.touches.length || route.path !== MOBILE_ROUTES[active]) return
  const touch = event.changedTouches[0]
  if (touch.identifier !== origin.identifier) return
  const dx = touch.clientX - origin.clientX
  const dy = touch.clientY - origin.clientY
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return

  const next = MOBILE_TAB_KEYS[MOBILE_TAB_KEYS.indexOf(active) + (dx < 0 ? 1 : -1)]
  if (next) navigate(next)
}
</script>

<template>
  <div class="mobile-dashboard">
    <div
      ref="scroller"
      class="zd-dashboard-scroll"
      @touchstart.passive="onTouchStart"
      @touchmove.passive="onTouchMove"
      @touchend.passive="onTouchEnd"
      @touchcancel.passive="start = undefined"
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
