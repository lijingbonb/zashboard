<script setup lang="ts">
import { hasSmartGroup } from '@/assembly/proxies'
import SelectInput from '@/components/common/SelectInput.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import { Button } from '@/components/ui/button'
import { mobileSettingsSection } from '@/composables/use-mobile-tab-navigation'
import { PROXY_SORT_TYPE, SETTINGS_MENU_KEY } from '@/constant'
import { getMinCardWidth } from '@/helper/utils'
import {
  automaticDisconnection,
  disableProxiesPageTextSelect,
  displayFinalOutbound,
  groupProxiesByProvider,
  hideUnavailableProxies,
  manageHiddenGroup,
  minProxyCardWidth,
  proxyCardSize,
  proxySortType,
  useSmartGroupSort,
} from '@/store/settings'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const open = defineModel<boolean>('open', { default: false })
const router = useRouter()
const { t } = useI18n()

const sortOptions = computed(() =>
  Object.values(PROXY_SORT_TYPE).map((value) => ({
    value,
    label: t(value),
  })),
)

const updateCardWidth = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (input.validity.valid && Number.isSafeInteger(input.valueAsNumber)) {
    minProxyCardWidth.value = input.valueAsNumber
  }
}

const resetCardWidth = () => {
  minProxyCardWidth.value = getMinCardWidth(proxyCardSize.value)
}

const openMoreSettings = () => {
  open.value = false
  void router.push(mobileSettingsSection(SETTINGS_MENU_KEY.proxies))
}
</script>

<template>
  <MobileSheet
    v-model:open="open"
    :title="$t('proxySettings')"
  >
    <div
      class="zd-mobile-proxy-settings"
      data-slot="field-group"
    >
      <label class="zd-mobile-proxy-setting zd-mobile-proxy-setting-sort">
        <span class="zd-mobile-proxy-setting-label">{{ $t('sortBy') }}</span>
        <SelectInput
          v-model="proxySortType"
          class="zd-mobile-proxy-setting-select select select-sm"
          :options="sortOptions"
          :aria-label="$t('sortBy')"
        />
      </label>

      <label
        v-if="hasSmartGroup"
        class="zd-mobile-proxy-setting"
      >
        <span class="zd-mobile-proxy-setting-label">{{ $t('useSmartGroupSort') }}</span>
        <MobileSwitch
          v-model="useSmartGroupSort"
          :ariaLabel="$t('useSmartGroupSort')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('groupProxiesByProvider') }}</span>
        <MobileSwitch
          v-model="groupProxiesByProvider"
          :ariaLabel="$t('groupProxiesByProvider')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('unavailableProxy') }}</span>
        <MobileSwitch
          v-model="hideUnavailableProxies"
          :ariaLabel="$t('unavailableProxy')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('manageHiddenGroup') }}</span>
        <MobileSwitch
          v-model="manageHiddenGroup"
          :ariaLabel="$t('manageHiddenGroup')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('automaticDisconnection') }}</span>
        <MobileSwitch
          v-model="automaticDisconnection"
          :ariaLabel="$t('automaticDisconnection')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('displayFinalOutbound') }}</span>
        <MobileSwitch
          v-model="displayFinalOutbound"
          :ariaLabel="$t('displayFinalOutbound')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('disableProxiesPageTextSelect') }}</span>
        <MobileSwitch
          v-model="disableProxiesPageTextSelect"
          :ariaLabel="$t('disableProxiesPageTextSelect')"
        />
      </label>

      <div
        class="zd-mobile-proxy-setting flex-wrap"
        data-slot="field"
      >
        <label
          class="zd-mobile-proxy-setting-label"
          for="mobile-proxy-card-width"
        >
          {{ $t('minProxyCardWidth') }}
        </label>
        <div class="ms-auto flex items-center gap-2">
          <input
            id="mobile-proxy-card-width"
            class="zd-mobile-input zd-mobile-numeric max-w-20"
            type="number"
            inputmode="numeric"
            min="1"
            step="1"
            :value="minProxyCardWidth"
            @input="updateCardWidth"
            @blur="($event.target as HTMLInputElement).value = String(minProxyCardWidth)"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            @click="resetCardWidth"
          >
            {{ $t('reset') }}
          </Button>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        class="w-full"
        @click="openMoreSettings"
      >
        {{ $t('moreSettings') }}
      </Button>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-mobile-proxy-settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.zd-mobile-proxy-setting {
  display: flex;
  min-width: 0;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-mobile-proxy-setting-label {
  min-width: 0;
  color: var(--zd-text);
  font-size: 13px;
  line-height: 20px;
}

.zd-mobile-proxy-setting-select {
  width: 152px;
  max-width: 52vw;
  flex: 0 0 auto;
}
</style>
