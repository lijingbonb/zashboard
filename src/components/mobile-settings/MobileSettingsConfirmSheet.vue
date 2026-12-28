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
  border-radius: 15px;
  color: var(--zd-text-2);
  background: rgba(137, 165, 255, 0.06);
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
  border-radius: 15px;
  font-size: 13px;
  font-weight: 620;
}

.zd-mobile-settings-confirm-submit {
  border-color: var(--zd-selected-border);
  color: var(--zd-on-primary);
  background: var(--zd-primary);
  box-shadow:
    0 10px 28px rgba(107, 140, 255, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.4);
}

.zd-mobile-settings-confirm-submit.is-danger {
  border-color: rgba(255, 116, 137, 0.24);
  color: #fff;
  background: linear-gradient(145deg, #c12a4a, #ad2254);
  box-shadow:
    0 10px 28px rgba(255, 116, 137, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
</style>
