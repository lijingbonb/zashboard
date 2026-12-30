import type { MobileDashboardNavKey } from '@/components/mobile-dashboard/types'
import type { SETTINGS_MENU_KEY } from '@/constant'
import { useRouter } from 'vue-router'

export const MOBILE_ROUTES = {
  dashboard: '/mobile-dashboard',
  proxies: '/mobile-proxies',
  connections: '/mobile-connections',
  rules: '/mobile-rules',
  logs: '/mobile-logs',
  settings: '/mobile-settings',
} as const

export const mobileSettingsSection = (section: SETTINGS_MENU_KEY, setting?: string) => ({
  name: 'mobile-settings-section',
  params: { section },
  query: { setting },
})

export const useMobileTabNavigation = () => {
  const router = useRouter()

  return (key: MobileDashboardNavKey) => {
    const target = MOBILE_ROUTES[key]
    if (router.currentRoute.value.path === target) return
    router.push(target)
  }
}
