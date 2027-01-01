import { MOBILE_ROUTES } from '@/composables/use-mobile-tab-navigation'
import { getLabelFromBackend } from '@/helper/utils'
import { i18n } from '@/i18n'
import { language } from '@/store/settings'
import { activeBackend } from '@/store/setup'
import { useTitle } from '@vueuse/core'
import { watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: MOBILE_ROUTES.dashboard },
    {
      path: '/setup',
      name: 'setup',
      component: () => import('@/views/MobileSetupPage.vue'),
    },
    {
      path: MOBILE_ROUTES.dashboard,
      name: 'overview',
      component: () => import('@/views/MobileDashboardPage.vue'),
    },
    {
      path: MOBILE_ROUTES.proxies,
      name: 'proxies',
      component: () => import('@/views/MobileProxiesPage.vue'),
    },
    {
      path: MOBILE_ROUTES.connections,
      name: 'connections',
      component: () => import('@/views/MobileConnectionsPage.vue'),
    },
    {
      path: MOBILE_ROUTES.rules,
      name: 'rules',
      component: () => import('@/views/MobileRulesPage.vue'),
    },
    {
      path: MOBILE_ROUTES.logs,
      name: 'logs',
      component: () => import('@/views/MobileLogsPage.vue'),
    },
    {
      path: MOBILE_ROUTES.settings,
      name: 'settings',
      component: () => import('@/views/MobileSettingsPage.vue'),
    },
    {
      path: `${MOBILE_ROUTES.settings}/section/:section`,
      name: 'mobile-settings-section',
      component: () => import('@/views/MobileSettingsSectionPage.vue'),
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
