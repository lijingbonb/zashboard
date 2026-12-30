<template>
  <div class="flex flex-col text-sm">
    <template v-if="hasVisibleLatencyItems">
      <div class="settings-section-label">
        {{ $t('latency') }}
      </div>
      <div class="settings-grid">
        <SettingItem
          :setting-key="k.speedtestMode"
          :when="can('customTestUrl')"
        >
          <div class="setting-item-label">
            {{ $t('speedtestMode') }}
            <QuestionMarkCircleIcon
              class="h-4 w-4"
              @mouseenter="speedtestModeTip"
            />
          </div>
          <SelectInput
            class="select select-sm min-w-24"
            v-model="speedtestMode"
            :options="[
              { value: SPEEDTEST_MODE.DASHBOARD, label: $t('speedtestModeDashboard') },
              { value: SPEEDTEST_MODE.CORE, label: $t('speedtestModeCore') },
            ]"
          />
        </SettingItem>
        <SettingItem
          :setting-key="k.speedtestUrl"
          :when="can('customTestUrl')"
          class="max-sm:flex-col max-sm:items-start! max-sm:py-3"
        >
          <div class="setting-item-label">
            {{ $t('speedtestUrl') }}
          </div>
          <TextInput
            class="w-full flex-2"
            v-model="speedtestUrl"
            :clearable="true"
          />
        </SettingItem>
        <SettingItem
          :setting-key="k.speedtestTimeout"
          :when="can('customTestUrl')"
        >
          <div class="setting-item-label">
            {{ $t('speedtestTimeout') }}
          </div>
          <input
            type="number"
            class="input input-sm w-20"
            v-model="speedtestTimeout"
          />
          ms
        </SettingItem>
        <SettingItem :setting-key="k.lowLatencyDesc">
          <div class="setting-item-label">
            {{ $t('lowLatencyDesc') }}
          </div>
          <input
            type="number"
            class="input input-sm w-20"
            v-model="lowLatency"
          />
          ms
        </SettingItem>
        <SettingItem :setting-key="k.mediumLatencyDesc">
          <div class="setting-item-label">
            {{ $t('mediumLatencyDesc') }}
          </div>
          <input
            type="number"
            class="input input-sm w-20"
            v-model="mediumLatency"
          />
          ms
        </SettingItem>
        <SettingItem :setting-key="k.ipv6Test">
          <div class="setting-item-label">
            {{ $t('ipv6Test') }}
          </div>
          <input
            class="toggle"
            type="checkbox"
            v-model="IPv6test"
          />
        </SettingItem>
        <SettingItem :setting-key="k.independentLatencyTest">
          <div class="setting-item-label">
            {{ $t('independentLatencyTest') }}
            <QuestionMarkCircleIcon
              class="h-4 w-4"
              @mouseenter="independentLatencyTestTip"
            />
          </div>
          <input
            class="toggle"
            type="checkbox"
            v-model="independentLatencyTest"
          />
        </SettingItem>
        <GroupTestUrlsSettings />
      </div>
    </template>
    <template v-if="isVisibleIconSettings">
      <div class="settings-section-label">
        {{ $t('settingsSectionProxyAdvanced') }}
      </div>
      <div class="settings-grid">
        <IconSettings />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { can } from '@/assembly/backend'
import SelectInput from '@/components/common/SelectInput.vue'
import SettingItem from '@/components/settings/SettingItem.vue'
import { useIsSettingVisible } from '@/composables/use-setting-visibility'
import { PROXIES_ITEM_KEYS } from '@/config/settings-items'
import { SPEEDTEST_MODE } from '@/constant'
import { useTooltip } from '@/composables/use-tooltip'
import {
  independentLatencyTest,
  IPv6test,
  lowLatency,
  mediumLatency,
  speedtestMode,
  speedtestTimeout,
  speedtestUrl,
} from '@/store/settings'
import { QuestionMarkCircleIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TextInput from '../../common/TextInput.vue'
import GroupTestUrlsSettings from './GroupTestUrlsSettings.vue'
import IconSettings from './IconSettings.vue'

const k = PROXIES_ITEM_KEYS
const isVisibleSpeedtestUrl = useIsSettingVisible(k.speedtestUrl)
const isVisibleSpeedtestTimeout = useIsSettingVisible(k.speedtestTimeout)
const isVisibleSpeedtestMode = useIsSettingVisible(k.speedtestMode)
const isVisibleLowLatency = useIsSettingVisible(k.lowLatencyDesc)
const isVisibleMediumLatency = useIsSettingVisible(k.mediumLatencyDesc)
const isVisibleIpv6Test = useIsSettingVisible(k.ipv6Test)
const isVisibleIndependentLatencyTest = useIsSettingVisible(k.independentLatencyTest)
const isVisibleGroupTestUrls = useIsSettingVisible(k.groupTestUrls)
const isVisibleIconSettings = useIsSettingVisible(k.icon)

const { showTip } = useTooltip()
const { t } = useI18n()
const speedtestModeTip = (e: Event) => {
  return showTip(e, t('speedtestModeTip'))
}
const independentLatencyTestTip = (e: Event) => {
  return showTip(e, t('independentLatencyTestTip'))
}

const hasVisibleLatencyItems = computed(() => {
  return (
    isVisibleSpeedtestUrl.value ||
    isVisibleSpeedtestTimeout.value ||
    isVisibleSpeedtestMode.value ||
    isVisibleLowLatency.value ||
    isVisibleMediumLatency.value ||
    isVisibleIpv6Test.value ||
    isVisibleIndependentLatencyTest.value ||
    (independentLatencyTest.value && isVisibleGroupTestUrls.value)
  )
})
</script>
