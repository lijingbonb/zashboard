<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui'

withDefaults(
  defineProps<{
    modelValue: boolean
    disabled?: boolean
    ariaLabel: string
  }>(),
  {
    disabled: false,
  },
)

defineEmits<{
  'update:modelValue': [value: boolean]
}>()
</script>

<template>
  <SwitchRoot
    data-slot="switch"
    :model-value="modelValue"
    :disabled="disabled"
    :aria-label="ariaLabel"
    class="zd-mobile-switch"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <SwitchThumb
      data-slot="switch-thumb"
      class="zd-mobile-switch-thumb"
    />
  </SwitchRoot>
</template>
