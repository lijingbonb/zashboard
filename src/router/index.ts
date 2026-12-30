import { MOBILE_ROUTES } from '@/composables/use-mobile-tab-navigation'
import { getLabelFromBackend } from '@/helper/utils'
import { i18n } from '@/i18n'
import { language } from '@/store/settings'
import { activeBackend } from '@/store/setup'
import MobileConnectionsPage from '@/views/MobileConnectionsPage.vue'
import MobileDashboardPage from '@/views/MobileDashboardPage.vue'
import MobileLogsPage from '@/views/MobileLogsPage.vue'
import MobileProxiesPage from '@/views/MobileProxiesPage.vue'
import MobileRulesPage from '@/views/MobileRulesPage.vue'
import MobileSettingsPage from '@/views/MobileSettingsPage.vue'
import MobileSettingsSectionPage from '@/views/MobileSettingsSectionPage.vue'
import MobileSetupPage from '@/views/MobileSetupPage.vue'
import { useTitle } from '@vueuse/core'
import { watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: MOBILE_ROUTES.dashboard },
    { path: '/setup', name: 'setup', component: MobileSetupPage },
    { path: MOBILE_ROUTES.dashboard, name: 'overview', component: MobileDashboardPage },
    { path: MOBILE_ROUTES.proxies, name: 'proxies', component: MobileProxiesPage },
    { path: MOBILE_ROUTES.connections, name: 'connections', component: MobileConnectionsPage },
    { path: MOBILE_ROUTES.rules, name: 'rules', component: MobileRulesPage },
    { path: MOBILE_ROUTES.logs, name: 'logs', component: MobileLogsPage },
    { path: MOBILE_ROUTES.settings, name: 'settings', component: MobileSettingsPage },
    {
      path: `${MOBILE_ROUTES.settings}/section/:section`,
      name: 'mobile-settings-section',
      component: MobileSettingsSectionPage,
    },
    { path: '/:catchAll(.*)', redirect: MOBILE_ROUTES.dashboard },
  ],
})

export const leaveSetupPage = () => {
  const route = router.currentRoute.value
  if (route.name !== 'setup') return

  const { redirect } = route.query
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
    const target = router.resolve(redirect)
    if (target.name !== 'setup' && !target.matched.some((record) => record.redirect)) {
      return router.replace(redirect)
    }
  }
  return router.replace(MOBILE_ROUTES.dashboard)
}

const title = useTitle('zashboard')
const setTitleByName = (name: string | symbol | undefined) => {
  if (typeof name === 'string' && activeBackend.value) {
    const label = name === 'mobile-settings-section' ? 'settings' : name
    title.value = `${getLabelFromBackend(activeBackend.value)} | ${i18n.global.t(label)}`
  } else {
    title.value = 'zashboard'
  }
}

router.beforeEach((to) => {
  if (!activeBackend.value && to.name !== 'setup') {
    return {
      name: 'setup',
      query: {
        ...to.query,
        redirect: to.fullPath,
      },
    }
  }
})

router.afterEach((to) => {
  setTitleByName(to.name)
})

watch([language, activeBackend], () => {
  setTimeout(() => {
    setTitleByName(router.currentRoute.value.name)
  })
})

export default router
