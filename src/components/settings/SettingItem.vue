<template>
  <div
    v-if="shouldRender"
    class="setting-item"
    :id="`setting-${anchorKey || settingKey}`"
    :data-setting-key="settingKey"
    tabindex="-1"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { useIsSettingVisible } from '@/composables/use-setting-visibility'
import { computed, toRef } from 'vue'

const props = withDefaults(
  defineProps<{
    settingKey: string
    when?: boolean
    anchorKey?: string
  }>(),
  { when: true },
)

const visible = useIsSettingVisible(toRef(props, 'settingKey'))
const shouldRender = computed(() => props.when && visible.value)
</script>
