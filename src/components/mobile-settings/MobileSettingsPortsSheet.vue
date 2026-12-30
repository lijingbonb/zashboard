<script setup lang="ts">
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { computed, reactive, watch } from 'vue'

type PortKey = 'mixed-port' | 'port' | 'socks-port' | 'redir-port' | 'tproxy-port'

type PortValues = Record<PortKey, number>

const PORT_FIELDS = [
  { key: 'mixed-port', label: '混合端口', hint: 'Mixed' },
  { key: 'port', label: 'HTTP 端口', hint: 'HTTP' },
  { key: 'socks-port', label: 'SOCKS 端口', hint: 'SOCKS' },
  { key: 'redir-port', label: '重定向端口', hint: 'Redir' },
  { key: 'tproxy-port', label: 'TProxy 端口', hint: 'TProxy' },
] as const satisfies ReadonlyArray<{ key: PortKey; label: string; hint: string }>

const props = defineProps<{
  ports: PortValues
}>()

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  save: [patch: Partial<PortValues>]
}>()

const draft = reactive<Record<PortKey, string>>({
  'mixed-port': '0',
  port: '0',
  'socks-port': '0',
  'redir-port': '0',
  'tproxy-port': '0',
})

const syncDraft = () => {
  for (const port of PORT_FIELDS) {
    draft[port.key] = String(props.ports[port.key] ?? 0)
  }
}

watch(
  open,
  (isOpen) => {
    if (isOpen) syncDraft()
  },
  { immediate: true },
)

const parsedValue = (key: PortKey) => {
  const value = draft[key].trim()
  if (!/^\d+$/.test(value)) return null
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) return null
  return parsed
}

const invalidFields = computed(() => PORT_FIELDS.filter((port) => parsedValue(port.key) === null))

const patch = computed<Partial<PortValues>>(() => {
  const next: Partial<PortValues> = {}
  for (const port of PORT_FIELDS) {
    const parsed = parsedValue(port.key)
    if (parsed !== null && parsed !== props.ports[port.key]) {
      next[port.key] = parsed
    }
  }
  return next
})

const hasChanges = computed(() => Object.keys(patch.value).length > 0)
const canSave = computed(() => invalidFields.value.length === 0 && hasChanges.value)

const handleSave = () => {
  if (!canSave.value) return
  emit('save', patch.value)
  open.value = false
}
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="监听端口"
    description="端口会直接写入当前后端配置；保存前会再次确认。"
  >
    <div class="zd-mobile-settings-ports">
      <div class="zd-mobile-settings-port-grid">
        <label
          v-for="port in PORT_FIELDS"
          :key="port.key"
          class="zd-mobile-settings-port-field"
          :for="`mobile-port-${port.key}`"
        >
          <span class="zd-mobile-settings-port-label">
            <span>{{ port.label }}</span>
            <small>{{ port.hint }}</small>
          </span>
          <input
            :id="`mobile-port-${port.key}`"
            v-model="draft[port.key]"
            class="zd-mobile-settings-port-input zd-mobile-numeric"
            :class="{ 'is-invalid': parsedValue(port.key) === null }"
            type="number"
            inputmode="numeric"
            min="0"
            max="65535"
            step="1"
          />
        </label>
      </div>

      <p
        v-if="invalidFields.length"
        class="zd-mobile-settings-form-error"
        role="alert"
      >
        端口必须是 0 到 65535 之间的整数。
      </p>
      <p
        v-else-if="!hasChanges"
        class="zd-mobile-settings-form-hint"
      >
        当前端口没有改动。
      </p>

      <div class="zd-mobile-settings-port-actions">
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-port-button zd-mobile-button-soft"
          @click="open = false"
        >
          取消
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="zd-mobile-settings-port-button zd-mobile-button-primary"
          :disabled="!canSave"
          @click="handleSave"
        >
          保存端口
        </Button>
      </div>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-mobile-settings-ports {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zd-mobile-settings-port-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.zd-mobile-settings-port-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
  padding: 11px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-mobile-settings-port-field:last-child {
  grid-column: 1 / -1;
}

.zd-mobile-settings-port-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  color: var(--zd-text-2);
  font-size: 11.5px;
  line-height: 16px;
  font-weight: 600;
}

.zd-mobile-settings-port-label small {
  color: var(--zd-text-3);
  font-size: 9.5px;
  font-weight: 500;
  letter-spacing: 0.04em;
}

.zd-mobile-settings-port-input {
  width: 100%;
  min-width: 0;
  height: 40px;
  padding: 0 11px;
  border: 1px solid var(--zd-border);
  border-radius: var(--zinc-control);
  outline: none;
  color: var(--zd-text);
  background: var(--zd-field);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease;
  appearance: textfield;
}

.zd-mobile-settings-port-input::-webkit-inner-spin-button,
.zd-mobile-settings-port-input::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.zd-mobile-settings-port-input:focus {
  border-color: var(--zd-selected-border);
  box-shadow: 0 0 0 2px var(--zd-border);
}

.zd-mobile-settings-port-input.is-invalid {
  border-color: var(--zd-danger);
}

.zd-mobile-settings-form-error,
.zd-mobile-settings-form-hint {
  margin: -3px 2px 0;
  font-size: 11px;
  line-height: 16px;
}

.zd-mobile-settings-form-error {
  color: var(--zd-danger);
}

.zd-mobile-settings-form-hint {
  color: var(--zd-text-3);
}

.zd-mobile-settings-port-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.zd-mobile-settings-port-button {
  min-height: 46px;
  border-radius: var(--zinc-control);
  font-size: 13px;
  font-weight: 620;
}
</style>
