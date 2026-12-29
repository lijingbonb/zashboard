<script setup lang="ts">
import MobileAppPage from '@/components/mobile-app/MobileAppPage.vue'
import MobilePageHeader from '@/components/mobile-app/MobilePageHeader.vue'
import MobileReveal from '@/components/mobile-dashboard/MobileReveal.vue'
import MobileSettingsAppearanceCard from '@/components/mobile-settings/MobileSettingsAppearanceCard.vue'
import MobileSettingsBackendCard from '@/components/mobile-settings/MobileSettingsBackendCard.vue'
import MobileSettingsCoreCard from '@/components/mobile-settings/MobileSettingsCoreCard.vue'
import MobileSettingsDnsCard from '@/components/mobile-settings/MobileSettingsDnsCard.vue'
import MobileSettingsMoreCard from '@/components/mobile-settings/MobileSettingsMoreCard.vue'
import { Settings2 } from '@lucide/vue'
</script>

<template>
  <MobileAppPage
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
.zd-settings-page :deep(.zd-dashboard-stack) {
  gap: 8px;
}

.zd-settings-page :deep(.zd-mobile-card) {
  padding: 9px 12px 8px;
  border-radius: 18px;
  box-shadow: var(--zd-shadow-sm);
}

.zd-settings-page :deep(.zd-mobile-card-header) {
  min-height: 24px;
  align-items: center;
  margin-bottom: 3px;
}

.zd-settings-page :deep(.zd-mobile-card-title) {
  flex: none;
  font-weight: 720;
}

.zd-settings-page :deep(.zd-mobile-settings-hint) {
  color: var(--zd-text-3);
  font-size: 11px;
  line-height: 16px;
  font-weight: 550;
}

.zd-settings-page :deep(.zd-mobile-pill) {
  min-height: 21px;
  gap: 4px;
  padding: 0 7px;
  font-size: 11px;
  font-weight: 650;
}

.zd-settings-page :deep(.zd-mobile-pill[data-tone='good']::before) {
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
  padding: 5px 0;
  border-top: 1px solid var(--zd-divider);
  color: inherit;
  text-align: left;
}

.zd-settings-page :deep(button.zd-mobile-settings-row:active) {
  background: rgba(137, 165, 255, 0.07);
}

.zd-settings-page :deep(.zd-mobile-settings-row .zd-mobile-row-icon) {
  width: 28px;
  height: 28px;
  border-radius: 9px;
}

.zd-settings-page :deep(:where(.zd-mobile-row-content)) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
}

.zd-settings-page :deep(.zd-mobile-row-title) {
  max-width: 100%;
  font-size: 13px;
  line-height: 18px;
  font-weight: 670;
}

.zd-settings-page :deep(:where(.zd-mobile-row-description)) {
  margin: 0;
  overflow: visible;
  font-weight: 510;
  overflow-wrap: anywhere;
  white-space: normal;
}

.zd-settings-page :deep(.zd-mobile-settings-action-button) {
  min-width: 52px;
  height: 34px;
  flex: none;
  padding: 0 8px;
  border-radius: 10px;
  color: var(--zd-cyan);
  font-size: 11.5px;
  font-weight: 650;
}

.zd-settings-page :deep(.zd-mobile-settings-chip.is-active),
.zd-settings-page :deep(.zd-appearance-modes button[aria-pressed='true']) {
  border-color: color-mix(in srgb, var(--zd-blue) 42%, transparent);
  color: var(--zd-selected-text);
  background:
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--zd-cyan) 12%, transparent),
      color-mix(in srgb, var(--zd-blue) 20%, transparent)
    ),
    var(--zd-selected);
  font-weight: 720;
}

@media (max-width: 340px) {
  .zd-settings-page :deep(.zd-mobile-card) {
    padding-inline: 10px;
  }
}
</style>
