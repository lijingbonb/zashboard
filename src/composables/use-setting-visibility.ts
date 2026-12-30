import { hiddenSettingsItems } from '@/store/settings'
import type { MaybeRef } from 'vue'
import { computed, unref } from 'vue'

export function isSettingVisible(key: string) {
  return !hiddenSettingsItems.value[key]
}

export function useIsSettingVisible(key: MaybeRef<string>) {
  return computed(() => isSettingVisible(unref(key)))
}
