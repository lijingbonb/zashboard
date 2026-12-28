<script setup lang="ts">
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import BackendSettings from '@/components/settings/backend/BackendSettings.vue'
import ConnectionsSettings from '@/components/settings/connections/ConnectionsSettings.vue'
import ZashboardSettings from '@/components/settings/general/ZashboardSettings.vue'
import OverviewSettings from '@/components/settings/overview/OverviewSettings.vue'
import ProxiesSettings from '@/components/settings/proxies/ProxiesSettings.vue'
import { SETTINGS_CATEGORIES } from '@/config/settings-items'
import { SETTINGS_MENU_KEY } from '@/constant'
import type { Component } from 'vue'
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const sectionComponents: Record<SETTINGS_MENU_KEY, Component> = {
  [SETTINGS_MENU_KEY.general]: ZashboardSettings,
  [SETTINGS_MENU_KEY.overview]: OverviewSettings,
  [SETTINGS_MENU_KEY.backend]: BackendSettings,
  [SETTINGS_MENU_KEY.proxies]: ProxiesSettings,
  [SETTINGS_MENU_KEY.connections]: ConnectionsSettings,
}

const sectionKey = computed<SETTINGS_MENU_KEY | null>(() => {
  const key = route.params.section
  if (typeof key !== 'string') return null
  return key in sectionComponents ? (key as SETTINGS_MENU_KEY) : null
})

const category = computed(() => SETTINGS_CATEGORIES.find((item) => item.key === sectionKey.value))

const sectionComponent = computed(() =>
  sectionKey.value ? sectionComponents[sectionKey.value] : null,
)

let revealToken = 0

const waitForSettingElement = (id: string) =>
  new Promise<HTMLElement | null>((resolve) => {
    let frames = 0

    const check = () => {
      const element = document.getElementById(id)
      if (element) {
        resolve(element)
        return
      }
      if (frames++ >= 120) {
        resolve(null)
        return
      }
      requestAnimationFrame(check)
    }

    check()
  })

const revealSetting = async () => {
  const setting = route.query.setting
  if (typeof setting !== 'string') return

  const token = ++revealToken
  const element = await waitForSettingElement(`setting-${setting}`)
  if (!element || token !== revealToken) return

  element.scrollIntoView({ block: 'center', behavior: 'smooth' })
  element.classList.remove('highlight-flash')
  element.classList.add('highlight-flash')
  element.addEventListener('animationend', () => element.classList.remove('highlight-flash'), {
    once: true,
  })
}

const ensureValidSection = () => {
  if (!sectionKey.value) {
    router.replace('/mobile-settings')
  }
}

onMounted(async () => {
  ensureValidSection()
  await revealSetting()
})

onUnmounted(() => {
  revealToken++
})

watch(
  () => [route.params.section, route.query.setting],
  async () => {
    ensureValidSection()
    await revealSetting()
  },
)
</script>

<template>
  <MobileAppPage active="settings">
    <MobileReveal :index="0">
      <MobilePageHeader
        :title="category ? $t(category.label) : '完整设置'"
        :subtitle="category ? $t(category.description) : '继续使用原有设置功能'"
        eyebrow="Full Settings"
        :back-to="'/mobile-settings'"
      />
    </MobileReveal>

    <MobileReveal
      v-if="sectionComponent"
      :index="1"
    >
      <section class="zd-mobile-card zd-mobile-legacy-settings">
        <component :is="sectionComponent" />
      </section>
    </MobileReveal>
  </MobileAppPage>
</template>

<style scoped>
.zd-mobile-legacy-settings {
  overflow: visible;
  padding: 14px 12px 16px;
  background:
    radial-gradient(circle at 96% 0%, rgba(102, 224, 255, 0.1), transparent 35%),
    var(--zd-glass-strong);
}

.zd-mobile-legacy-settings :deep(> div) {
  color: var(--zd-text);
}

.zd-mobile-legacy-settings :deep(.settings-section-label) {
  margin: 0;
  padding: 16px 4px 8px;
  color: var(--zd-text-3);
  font-size: 10px;
  line-height: 14px;
  font-weight: 600;
  letter-spacing: 0.12em;
}

.zd-mobile-legacy-settings :deep(.settings-section-label:first-child) {
  padding-top: 4px;
}

.zd-mobile-legacy-settings :deep(.settings-grid) {
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: 17px;
  background: var(--zd-inset);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.025);
}

.zd-mobile-legacy-settings :deep(.setting-item) {
  min-height: 52px;
  gap: 10px;
  padding: 10px 12px;
  border-color: var(--zd-divider);
  color: var(--zd-text);
}

.zd-mobile-legacy-settings :deep(.setting-item:last-child) {
  border-bottom: 0;
}

.zd-mobile-legacy-settings :deep(.setting-item-label) {
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 580;
}

.zd-mobile-legacy-settings :deep(.setting-item-label svg) {
  color: var(--zd-text-3);
}

.zd-mobile-legacy-settings :deep(.setting-item-summary) {
  margin-top: 2px;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-mobile-legacy-settings :deep(.settings-dependent-item) {
  padding-left: 22px;
  background: rgba(137, 165, 255, 0.04);
}

.zd-mobile-legacy-settings :deep(.input),
.zd-mobile-legacy-settings :deep(.select),
.zd-mobile-legacy-settings :deep(.textarea) {
  min-height: 38px;
  border: 1px solid var(--zd-border);
  border-radius: 12px;
  color: var(--zd-text);
  background: var(--zd-field);
  font-size: 12px;
  outline: none;
}

.zd-mobile-legacy-settings :deep(.input:focus),
.zd-mobile-legacy-settings :deep(.select:focus),
.zd-mobile-legacy-settings :deep(.textarea:focus) {
  border-color: var(--zd-selected-border);
  box-shadow: 0 0 0 3px rgba(102, 224, 255, 0.08);
}

.zd-mobile-legacy-settings :deep(.select option) {
  color: var(--zd-text);
  background: var(--zd-solid);
}

.zd-mobile-legacy-settings :deep(.btn) {
  min-height: 38px;
  border: 1px solid var(--zd-border);
  border-radius: 12px;
  color: var(--zd-text-2);
  background: rgba(137, 165, 255, 0.07);
  box-shadow: none;
  font-size: 11.5px;
}

.zd-mobile-legacy-settings :deep(.btn-primary),
.zd-mobile-legacy-settings :deep(.btn-neutral) {
  border-color: var(--zd-selected-border);
  color: var(--zd-selected-text);
  background: var(--zd-selected);
}

.zd-mobile-legacy-settings :deep(.btn-ghost) {
  border-color: transparent;
  background: transparent;
}

.zd-mobile-legacy-settings :deep(.toggle) {
  border-color: var(--zd-border);
  color: #f8fbff;
  background-color: var(--zd-switch);
}

.zd-mobile-legacy-settings :deep(.toggle:checked) {
  border-color: var(--zd-selected-border);
  background-color: var(--zd-blue);
}

.zd-mobile-legacy-settings :deep(.range) {
  accent-color: var(--zd-blue);
}

.zd-mobile-legacy-settings :deep(.card),
.zd-mobile-legacy-settings :deep(.collapse) {
  border: 1px solid var(--zd-divider);
  border-radius: 15px;
  background: rgba(137, 165, 255, 0.05);
  box-shadow: none;
}

.zd-mobile-legacy-settings :deep(.collapse-content) {
  color: var(--zd-text-2);
}

.zd-mobile-legacy-settings :deep(.badge) {
  border-color: var(--zd-border);
  color: var(--zd-text-2);
  background: rgba(137, 165, 255, 0.08);
}
</style>
