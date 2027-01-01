<script setup lang="ts">
import { hasSmartGroup } from '@/assembly/proxies'
import SelectInput from '@/components/common/SelectInput.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import { Button } from '@/components/ui/button'
import { mobileSettingsSection } from '@/composables/use-mobile-tab-navigation'
import { PROXY_SORT_TYPE, SETTINGS_MENU_KEY } from '@/constant'
import {
  automaticDisconnection,
  hideUnavailableProxies,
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
    <div class="zd-mobile-proxy-settings">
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
        <span class="zd-mobile-proxy-setting-label">{{ $t('unavailableProxy') }}</span>
        <MobileSwitch
          v-model="hideUnavailableProxies"
          :ariaLabel="$t('unavailableProxy')"
        />
      </label>

      <label class="zd-mobile-proxy-setting">
        <span class="zd-mobile-proxy-setting-label">{{ $t('automaticDisconnection') }}</span>
        <MobileSwitch
          v-model="automaticDisconnection"
          :ariaLabel="$t('automaticDisconnection')"
        />
      </label>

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
