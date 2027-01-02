<script setup lang="ts">
import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import {
  MOBILE_ROUTES,
  MOBILE_TAB_KEYS,
  mobileSwipeKey,
  useMobileTabNavigation,
} from '@/composables/use-mobile-tab-navigation'
import { findScrollable } from '@/composables/use-overscroll-lock'
import { animatedOverlayDims, openDialogCount } from '@/helper/dialog'
import { inject, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ active?: MobileDashboardNavKey }>()

const navigate = useMobileTabNavigation()
const swipe = inject(mobileSwipeKey)!
const router = useRouter()
const scroller = useTemplateRef('scroller')
defineExpose({ scroller })
let start: TouchEvent | undefined
let dragging = false

const neighbor = (dx: number) => {
  if (!props.active || !dx) return
  return MOBILE_TAB_KEYS[MOBILE_TAB_KEYS.indexOf(props.active) + (dx < 0 ? 1 : -1)]
}

const cancelSwipe = () => {
  if (start) swipe.cancel()
  start = undefined
}

// RouterView can still show the previous destination while a newer tap is queued.
const swipeBlocked = () =>
  !props.active ||
  router.currentRoute.value.path !== MOBILE_ROUTES[props.active] ||
  openDialogCount.value ||
  animatedOverlayDims.size ||
  window.getSelection()?.isCollapsed === false

// Match the button itself so separate actions inside a row still block swipes.
const swipeableButtons = [
  '.zd-proxy-group-toggle',
  '.zd-provider-toggle',
  '.zd-proxy-node-main',
  '.zd-connection-main',
  '.zd-connection-policy-header',
  '.zd-rule-strip-body',
  '.zd-log-process-header',
  '.zd-log-tree-row',
  'button.zd-mobile-settings-row',
].join(',')

const onTouchStart = (event: TouchEvent) => {
  cancelSwipe()
  if (event.touches.length !== 1 || swipeBlocked()) return

  const target = event.target
  if (!(target instanceof Element)) return
  if (target.closest('.zd-providers-header, .zd-provider-tools')) return
  const button = target.closest('button, [role="button"]')
  if (button && !button.matches(swipeableButtons)) return
  if (
    target.closest(
      '.zd-mobile-chip-scroll, .zd-traffic-chart, .zd-mobile-search, input, textarea, select, [contenteditable], [role="slider"], [role="switch"], a[href]',
    ) ||
    findScrollable(target, 'x')
  )
    return

  start = event
  dragging = false
}

const onTouchMove = (event: TouchEvent) => {
  // Chrome can deliver a queued move from the previous drag after the next touchstart.
  if (!start || event.timeStamp < start.timeStamp) return
  const origin = start.touches[0]
  const touch = event.touches[0]
  if (event.touches.length !== 1 || touch.identifier !== origin.identifier || swipeBlocked()) {
    return cancelSwipe()
  }
  const dx = touch.clientX - origin.clientX
  const dy = Math.abs(touch.clientY - origin.clientY)
  if (dy >= 10 && dy >= Math.abs(dx)) return cancelSwipe()
  // Once horizontal, follow the finger even when it comes back below the threshold.
  if (!dragging && Math.abs(dx) < Math.max(10, dy * 1.5)) return
  dragging = true
  swipe.move(neighbor(dx), dx)
}

const onTouchEnd = (event: TouchEvent) => {
  const origin = start?.touches[0]
  start = undefined
  if (!origin) return
  if (event.touches.length || event.changedTouches.length !== 1 || swipeBlocked()) {
    return swipe.cancel()
  }
  const touch = event.changedTouches[0]
  const dx = touch.clientX - origin.clientX
  const dy = touch.clientY - origin.clientY
  const next = neighbor(dx)
  if (
    !next ||
    touch.identifier !== origin.identifier ||
    Math.abs(dx) < 50 ||
    Math.abs(dx) < Math.abs(dy) * 1.5
  ) {
    return swipe.cancel()
  }
  void navigate(next).then((failure) => {
    if (failure) swipe.cancel()
  }, swipe.cancel)
}
</script>

<template>
  <div
    class="mobile-dashboard"
    :data-tab="active"
  >
    <div
      ref="scroller"
      class="zd-dashboard-scroll"
      @touchstart.passive="onTouchStart"
      @touchmove.passive="onTouchMove"
      @touchend.passive="onTouchEnd"
      @touchcancel.passive="cancelSwipe"
    >
      <div class="zd-dashboard-shell">
        <div class="zd-dashboard-stack">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
