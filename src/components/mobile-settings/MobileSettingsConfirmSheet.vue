<script setup lang="ts">
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { LoaderCircle } from '@lucide/vue'

withDefaults(
  defineProps<{
    title: string
    description?: string
    confirmLabel?: string
    cancelLabel?: string
    busy?: boolean
    tone?: 'default' | 'danger'
  }>(),
  {
    description: '',
    confirmLabel: '确认',
    cancelLabel: '取消',
    busy: false,
    tone: 'default',
  },
)

const open = defineModel<boolean>('open', { default: false })

defineEmits<{
  confirm: []
}>()
</script>

<template>
  <MobileSheet
    v-model:open="open"
    :title="title"
    :description="description"
  >
    <div class="zd-mobile-settings-confirm">
      <div
        v-if="$slots.default"
        class="zd-mobile-settings-confirm-message"
      >
        <slot />
      </div>

      <div class="zd-mobile-settings-confirm-actions">
        <Button
          type="button"
          variant="outline"
          :disabled="busy"
          @click="open = false"
        >
          {{ cancelLabel }}
        </Button>
        <Button
          type="button"
          :variant="tone === 'danger' ? 'destructive' : 'primary'"
          :disabled="busy"
          @click="$emit('confirm')"
        >
          <LoaderCircle
            v-if="busy"
            class="zd-spin"
            data-icon="inline-start"
            aria-hidden="true"
          />
          {{ busy ? '处理中…' : confirmLabel }}
        </Button>
      </div>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-mobile-settings-confirm {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.zd-mobile-settings-confirm-message {
  padding: 12px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-radius);
  color: var(--zd-text-2);
  background: var(--zd-muted);
  font-size: 12px;
  line-height: 19px;
}

.zd-mobile-settings-confirm-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
</style>
