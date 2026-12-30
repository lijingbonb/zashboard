<template>
  <div class="text-sm">
    <template v-if="isVisibleProxyChain">
      <div class="settings-section-label">{{ $t('settingsSectionConnectionDisplay') }}</div>
      <div class="settings-grid">
        <SettingItem :setting-key="k.proxyChainDirection">
          <div class="setting-item-label">{{ $t('proxyChainDirection') }}</div>
          <SelectInput
            v-model="proxyChainDirection"
            class="select select-sm w-24"
            :options="
              Object.values(PROXY_CHAIN_DIRECTION).map((value) => ({ value, label: $t(value) }))
            "
          />
        </SettingItem>
      </div>
    </template>

    <template v-if="isVisibleResolveHostname || isVisibleSourceLabels">
      <div class="settings-section-label">{{ $t('settingsSectionClientIdentity') }}</div>
      <div class="settings-grid">
        <SettingItem :setting-key="k.resolveClientHostname">
          <div class="setting-item-label">{{ $t('resolveClientHostname') }}</div>
          <input
            v-model="resolveClientHostname"
            type="checkbox"
            class="toggle"
          />
        </SettingItem>
        <SourceIPLabels :setting-key="k.sourceIPLabels" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import SelectInput from '@/components/common/SelectInput.vue'
import SourceIPLabels from '@/components/settings/connections/SourceIPLabels.vue'
import SettingItem from '@/components/settings/SettingItem.vue'
import { useIsSettingVisible } from '@/composables/use-setting-visibility'
import { CONNECTIONS_ITEM_KEYS as k } from '@/config/settings-items'
import { PROXY_CHAIN_DIRECTION } from '@/constant'
import { proxyChainDirection, resolveClientHostname } from '@/store/settings'

const isVisibleProxyChain = useIsSettingVisible(k.proxyChainDirection)
const isVisibleResolveHostname = useIsSettingVisible(k.resolveClientHostname)
const isVisibleSourceLabels = useIsSettingVisible(k.sourceIPLabels)
</script>
