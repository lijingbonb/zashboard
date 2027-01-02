import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import { activeUuid } from '@/store/setup'
import { usePreferredReducedMotion } from '@vueuse/core'
import { computed, nextTick, onScopeDispose, provide, ref, shallowRef, watch } from 'vue'
import { loadRouteLocation, type RouteLocationNormalizedLoaded, useRouter } from 'vue-router'
import {
  MOBILE_ROUTES,
  MOBILE_TAB_KEYS,
  mobileSwipeKey,
  mobileTabForPath,
  skipMobileRevealKey,
} from './use-mobile-tab-navigation'

const pageFor = (route: RouteLocationNormalizedLoaded) => {
  const mainTab = mobileTabForPath(route.path)
  const tab = route.name === 'mobile-settings-section' ? 'settings' : mainTab
  const key = mainTab ? `${route.path}:${activeUuid.value}` : route.path
  // A detail is one level beyond Settings even though the selected tab is unchanged.
  const index = mainTab ? MOBILE_TAB_KEYS.indexOf(mainTab) : MOBILE_TAB_KEYS.length
  return { route, tab, key, index, mainTab }
}

export const useMobilePageSlide = () => {
  const router = useRouter()
  const reducedMotion = usePreferredReducedMotion()
  const track = ref<HTMLElement>()
  const targetPage = computed(() => pageFor(router.currentRoute.value))
  const page = shallowRef(targetPage.value)
  const incoming = shallowRef<ReturnType<typeof pageFor>>()
  const pages = computed(() => (incoming.value ? [page.value, incoming.value] : [page.value]))
  const slide = computed(() => {
    if (!incoming.value) return undefined
    return incoming.value.index > page.value.index ? 'forward' : 'backward'
  })
  const settling = ref<'commit' | 'return'>()
  let drag: { tab: MobileDashboardNavKey; dx: number } | undefined
  let animation: Animation | undefined

  provide(
    skipMobileRevealKey,
    computed(() => !!incoming.value),
  )

  // Warm only the neighboring route modules. Mount a neighbor on horizontal intent.
  const loadTab = (tab: MobileDashboardNavKey) =>
    loadRouteLocation(router.resolve(MOBILE_ROUTES[tab]))
  watch(
    () => page.value.mainTab,
    (tab) => {
      if (!tab) return
      const index = MOBILE_TAB_KEYS.indexOf(tab)
      for (const neighbor of [MOBILE_TAB_KEYS[index - 1], MOBILE_TAB_KEYS[index + 1]]) {
        if (neighbor) void loadTab(neighbor).catch(() => undefined)
      }
    },
    { immediate: true },
  )

  // Both full-width pages ride the same transform. Keep the incoming RouterView
  // keyed through release so its content and scroll position survive the commit.
  const settle = async (commit: boolean) => {
    const next = incoming.value
    if (!next || settling.value) return
    settling.value = commit ? 'commit' : 'return'
    await nextTick()
    const el = track.value
    if (!el) return
    if (reducedMotion.value !== 'reduce' && typeof el.animate === 'function') {
      const end = commit ? (slide.value === 'forward' ? -100 : 100) : 0
      animation = el.animate(
        [
          { transform: el.style.transform || 'translateX(0px)' },
          { transform: `translateX(${end}%)` },
        ],
        { duration: commit ? 240 : 160, easing: 'cubic-bezier(0.25, 0.65, 0.3, 1)', fill: 'both' },
      )
      await animation.finished.catch(() => undefined)
      animation.cancel()
      animation = undefined
    }
    el.style.transform = ''
    if (commit) page.value = next
    incoming.value = undefined
    settling.value = undefined
    // A finger may already be holding the next drag still. Don't require
    // another touchmove after the previous two pages have finished moving.
    const held = drag
    showTargetPage()
    if (held) move(held.tab, held.dx)
  }

  // A tap or history navigation can supersede a drag. While settling, only
  // remember the latest resolved route; never append a third page.
  const showTargetPage = () => {
    drag = undefined
    if (settling.value) return
    const target = targetPage.value
    if (incoming.value) {
      void settle(target.key === incoming.value.key)
    } else if (
      page.value.tab &&
      target.tab &&
      page.value.index !== target.index &&
      reducedMotion.value !== 'reduce'
    ) {
      incoming.value = target
      void settle(true)
    } else {
      page.value = target
    }
  }
  watch(targetPage, showTargetPage)

  const cancel = () => {
    drag = undefined
    void settle(false)
  }
  const translate = (dx: number) => {
    const el = track.value
    if (!el) return
    const x = Math.sign(dx) * Math.min(Math.abs(dx), el.clientWidth)
    el.style.transform = x ? `translateX(${x}px)` : ''
  }
  const move = (tab: MobileDashboardNavKey | undefined, dx: number) => {
    if (reducedMotion.value === 'reduce') return
    if (settling.value) {
      // Finish the current pair smoothly before mounting the next neighbor.
      // A release, cancellation or newer route supersedes this displacement.
      drag = tab && { tab, dx }
      if (drag && animation && animation.playbackRate === 1) animation.playbackRate = 3
      return
    }
    if (drag && drag.tab === tab) {
      drag.dx = dx
      if (incoming.value) translate(dx)
      return
    }
    // Crossing the starting point swaps the preview, never the current page.
    drag = undefined
    incoming.value = undefined
    translate(0)
    if (!tab) return
    const request = { tab, dx }
    drag = request
    void loadTab(tab).then(
      (route) => {
        if (drag !== request) return
        incoming.value = pageFor(route)
        translate(request.dx)
      },
      () => {
        // A normal router push can retry an unavailable preview chunk.
        if (drag === request) cancel()
      },
    )
  }
  provide(mobileSwipeKey, { move, cancel })
  watch(reducedMotion, (motion) => {
    if (motion !== 'reduce') return
    animation?.finish()
    if (drag) cancel()
  })
  onScopeDispose(() => {
    drag = undefined
    animation?.cancel()
  })

  return { track, pages, slide, settling, targetPage }
}
