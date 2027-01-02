<script setup lang="ts">
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileSettingsAppearanceCard from '@/components/mobile-settings/MobileSettingsAppearanceCard.vue'
import MobileSettingsBackendCard from '@/components/mobile-settings/MobileSettingsBackendCard.vue'
import MobileSettingsCoreCard from '@/components/mobile-settings/MobileSettingsCoreCard.vue'
import MobileSettingsDnsCard from '@/components/mobile-settings/MobileSettingsDnsCard.vue'
import MobileSettingsMoreCard from '@/components/mobile-settings/MobileSettingsMoreCard.vue'
import { useMobileReadingPosition, useMobileReadingState } from '@/composables/use-mobile-reading'
import { Settings2 } from '@lucide/vue'
import { useTemplateRef } from 'vue'

const readingPage = useTemplateRef<{ scroller: HTMLElement | null }>('readingPage')
useMobileReadingPosition(useMobileReadingState().settings.position, {
  root: () => readingPage.value?.scroller ?? null,
  lists: () => [],
  ready: () => true,
})
</script>

<template>
  <MobileAppPage
    ref="readingPage"
    active="settings"
    class="zd-settings-page"
  >
    <MobileReveal :index="0">
      <MobilePageHeader
        title="设置"
        subtitle="后端、核心、DNS 与外观"
        :icon="Settings2"
      />
    </MobileReveal>

    <MobileReveal :index="1">
      <MobileSettingsBackendCard />
    </MobileReveal>

    <MobileReveal :index="2">
      <MobileSettingsCoreCard />
    </MobileReveal>

    <MobileReveal :index="3">
      <MobileSettingsDnsCard />
    </MobileReveal>

    <MobileReveal :index="4">
      <MobileSettingsAppearanceCard />
    </MobileReveal>

    <MobileReveal :index="5">
      <MobileSettingsMoreCard />
    </MobileReveal>
  </MobileAppPage>
</template>

<style scoped>
.zd-settings-page :deep(.zd-mobile-badge[data-tone='good']::before) {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  content: '';
}

.zd-settings-page :deep(:where(.zd-mobile-settings-row)) {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 48px;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-top: 1px solid var(--zd-divider);
  color: inherit;
  text-align: left;
}

.zd-settings-page :deep(button.zd-mobile-settings-row:active) {
  background: var(--zd-muted);
}

@media (hover: hover) {
  .zd-settings-page :deep(button.zd-mobile-settings-row:hover) {
    background: var(--zd-muted);
  }
}

.zd-settings-page :deep(.zd-mobile-settings-row .zd-mobile-row-icon) {
  width: var(--zd-control-sm);
  height: var(--zd-control-sm);
  border-radius: var(--zinc-control);
}

.zd-settings-page :deep(.zd-mobile-settings-row svg) {
  width: var(--zd-control-icon);
  height: var(--zd-control-icon);
}

.zd-settings-page :deep(:where(.zd-mobile-row-content)) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.zd-settings-page :deep(.zd-mobile-row-title) {
  max-width: 100%;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
}

.zd-settings-page :deep(:where(.zd-mobile-row-description)) {
  margin: 0;
  overflow: visible;
  font-size: 12px;
  font-weight: 400;
  overflow-wrap: anywhere;
  white-space: normal;
}
</style>
