import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import type { SETTINGS_MENU_KEY } from '@/constant'
import type { ComputedRef, InjectionKey } from 'vue'
import { useRouter } from 'vue-router'

export const MOBILE_ROUTES = {
  dashboard: '/mobile-dashboard',
  proxies: '/mobile-proxies',
  connections: '/mobile-connections',
  rules: '/mobile-rules',
  logs: '/mobile-logs',
  settings: '/mobile-settings',
} as const satisfies Record<MobileDashboardNavKey, string>

export const MOBILE_TAB_KEYS = Object.keys(MOBILE_ROUTES) as MobileDashboardNavKey[]

export const mobileTabForPath = (path: string) =>
  MOBILE_TAB_KEYS.find((key) => MOBILE_ROUTES[key] === path)

export const skipMobileRevealKey: InjectionKey<ComputedRef<boolean>> = Symbol('skipMobileReveal')

export const mobileSwipeKey: InjectionKey<{
  move: (tab: MobileDashboardNavKey | undefined, dx: number) => void
  cancel: () => void
}> = Symbol('mobileSwipe')

export const mobileSettingsSection = (section: SETTINGS_MENU_KEY, setting?: string) => ({
  name: 'mobile-settings-section',
  params: { section },
  query: { setting },
})

export const useMobileTabNavigation = () => {
  const router = useRouter()

  return (key: MobileDashboardNavKey) => {
    // A tap on the current tab can also cancel a pending lazy route.
    const current = router.currentRoute.value
    const target = MOBILE_ROUTES[key]
    return router.push(current.path === target ? current.fullPath : target)
  }
}
