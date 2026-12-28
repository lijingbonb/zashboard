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
  <MobileAppPage active="settings">
    <MobileReveal :index="0">
      <MobilePageHeader
        title="设置"
        subtitle="后端、核心、DNS 与外观"
        :icon="Settings2"
      />
    </MobileReveal>

    <MobileReveal :index="1">
      <div class="zd-mobile-section-label">
        <span>连接与核心</span>
        <small>按当前后端能力显示</small>
      </div>
    </MobileReveal>

    <MobileReveal :index="2">
      <MobileSettingsBackendCard />
    </MobileReveal>

    <MobileReveal :index="3">
      <MobileSettingsCoreCard />
    </MobileReveal>

    <MobileReveal :index="4">
      <div class="zd-mobile-section-label">
        <span>网络与外观</span>
        <small>诊断、主题与字体</small>
      </div>
    </MobileReveal>

    <MobileReveal :index="5">
      <MobileSettingsDnsCard />
    </MobileReveal>

    <MobileReveal :index="6">
      <MobileSettingsAppearanceCard />
    </MobileReveal>

    <MobileReveal :index="7">
      <div class="zd-mobile-section-label">
        <span>更多设置</span>
        <small>原有分类与数据管理</small>
      </div>
    </MobileReveal>

    <MobileReveal :index="8">
      <MobileSettingsMoreCard />
    </MobileReveal>
  </MobileAppPage>
</template>
