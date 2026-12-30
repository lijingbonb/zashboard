<template>
  <div class="text-sm">
    <div class="settings-section-label">{{ $t('settingsSectionCardsLayout') }}</div>
    <div class="settings-grid">
      <OverviewCard v-if="showOverviewPreview" />
      <SettingItem :setting-key="k.showOverviewPreview">
        <div class="setting-item-label">{{ $t('showOverviewPreview') }}</div>
        <input
          v-model="showOverviewPreview"
          class="toggle"
          type="checkbox"
        />
      </SettingItem>
    </div>

    <template v-if="isVisibleIPCheck || isVisibleConnectionCheck">
      <div class="settings-section-label">{{ $t('settingsSectionStartupChecks') }}</div>
      <div class="settings-grid">
        <SettingItem :setting-key="k.autoIPCheckWhenStart">
          <div class="setting-item-label">{{ $t('autoIPCheckWhenStart') }}</div>
          <input
            v-model="autoIPCheck"
            class="toggle"
            type="checkbox"
          />
        </SettingItem>
        <SettingItem :setting-key="k.autoConnectionCheckWhenStart">
          <div class="setting-item-label">{{ $t('autoConnectionCheckWhenStart') }}</div>
          <input
            v-model="autoConnectionCheck"
            class="toggle"
            type="checkbox"
          />
        </SettingItem>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import SettingItem from '@/components/settings/SettingItem.vue'
import { useIsSettingVisible } from '@/composables/use-setting-visibility'
import { OVERVIEW_ITEM_KEYS as k } from '@/config/settings-items'
import { autoConnectionCheck, autoIPCheck, showOverviewPreview } from '@/store/settings'
import OverviewCard from './OverviewCard.vue'

const isVisibleIPCheck = useIsSettingVisible(k.autoIPCheckWhenStart)
const isVisibleConnectionCheck = useIsSettingVisible(k.autoConnectionCheckWhenStart)
</script>
