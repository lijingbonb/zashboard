<script setup lang="ts">
import MobileBottomNav from '@/components/mobile-dashboard/MobileBottomNav.vue'
import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import { useMobileReadingState } from '@/composables/use-mobile-reading'
import {
  MOBILE_ROUTES,
  MOBILE_SWIPE_KEYS,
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
let start: TouchEvent | undefined

const swipeBlocked = () =>
  openDialogCount.value || animatedOverlayDims.size || window.getSelection()?.isCollapsed === false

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
  start = undefined
  if (!props.showNav || !props.active || route.path !== MOBILE_ROUTES[props.active]) return
  if (event.touches.length !== 1 || swipeBlocked()) return

  const target = event.target
  if (!(target instanceof Element)) return
  if (props.active === 'proxies' && target.closest('header, .zd-provider-tools')) return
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
}

const onTouchMove = (event: TouchEvent) => {
  // Chrome can deliver a queued move from the previous drag after the next touchstart.
  if (!start || event.timeStamp < start.timeStamp) return
  const origin = start.touches[0]
  const touch = event.touches[0]
  const dy = Math.abs(touch.clientY - origin.clientY)
  if (event.touches.length !== 1 || (dy >= 10 && dy >= Math.abs(touch.clientX - origin.clientX))) {
    start = undefined
  }
}

const onTouchEnd = (event: TouchEvent) => {
  const origin = start?.touches[0]
  start = undefined
  const active = props.active
  if (!origin || !active || event.touches.length || route.path !== MOBILE_ROUTES[active]) return
  const touch = event.changedTouches[0]
  if (touch.identifier !== origin.identifier) return
  const dx = touch.clientX - origin.clientX
  const dy = touch.clientY - origin.clientY
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return

  if (swipeBlocked()) return
  const { view } = useMobileReadingState().proxies
  const current = active === 'proxies' && view.value === 'providers' ? 'providers' : active
  const next = MOBILE_SWIPE_KEYS[MOBILE_SWIPE_KEYS.indexOf(current) + (dx < 0 ? 1 : -1)]
  if (!next) return

  if (next === 'proxies' || next === 'providers') {
    // Select the entry view before mounting, even if a bottom-nav tap previously saved the other one.
    view.value = next === 'providers' ? 'providers' : 'groups'
    if (active !== 'proxies') navigate('proxies')
  } else {
    navigate(next)
  }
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
