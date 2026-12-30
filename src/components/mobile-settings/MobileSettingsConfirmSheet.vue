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
          variant="ghost"
          class="zd-mobile-settings-confirm-button zd-mobile-button-soft"
          :disabled="busy"
          @click="open = false"
        >
          {{ cancelLabel }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-confirm-button zd-mobile-settings-confirm-submit"
          :class="{ 'is-danger': tone === 'danger' }"
          :disabled="busy"
          @click="$emit('confirm')"
        >
          <LoaderCircle
            v-if="busy"
            class="zd-spin size-4"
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
  padding: 12px 13px;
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
  gap: 9px;
}

.zd-mobile-settings-confirm-button {
  min-height: 46px;
  border-radius: var(--zinc-control);
  font-size: 13px;
  font-weight: 620;
}

.zd-mobile-settings-confirm-submit {
  border-color: var(--zd-selected-border);
  color: var(--zd-on-primary);
  background: var(--zd-primary);
  box-shadow: none;
}

.zd-mobile-settings-confirm-submit.is-danger {
  border-color: var(--zd-danger);
  color: var(--zd-glass);
  background: var(--zd-danger);
}
</style>
