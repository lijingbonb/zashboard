<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { isHiddenGroup } from '@/helper'
import { hiddenGroupMap } from '@/store/settings'
import { Eye, EyeOff } from '@lucide/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ name: string }>()
const { t } = useI18n()
const hidden = computed(() => isHiddenGroup(props.name))
const action = computed(() => t(hidden.value ? 'showProxyGroup' : 'hideProxyGroup'))

const toggle = () => {
  hiddenGroupMap.value = { ...hiddenGroupMap.value, [props.name]: !hidden.value }
}
</script>

<template>
  <Button
    type="button"
    variant="outline"
    size="icon-sm"
    class="zd-proxy-group-visibility"
    :title="action"
    :aria-label="`${action} ${name}`"
    @click.stop="toggle"
  >
    <EyeOff
      v-if="hidden"
      aria-hidden="true"
    />
    <Eye
      v-else
      aria-hidden="true"
    />
  </Button>
</template>
