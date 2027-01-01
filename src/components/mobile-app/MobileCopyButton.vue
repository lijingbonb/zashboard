<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { copyText } from '@/helper/clipboard'
import { showNotification } from '@/helper/notification'
import { Check, Copy } from '@lucide/vue'
import { onBeforeUnmount, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    text: string
    label?: string
    copiedLabel?: string
    ariaLabel?: string
    block?: boolean
    iconOnly?: boolean
  }>(),
  {
    label: '复制',
    copiedLabel: '已复制到剪贴板',
    ariaLabel: undefined,
    block: false,
    iconOnly: false,
  },
)

const copied = ref(false)
let timer: number | undefined

onBeforeUnmount(() => window.clearTimeout(timer))

const onCopy = async (event: MouseEvent) => {
  // Never let a copy control toggle the surrounding card or row.
  event.stopPropagation()
  if (copied.value || !props.text) return

  const ok = await copyText(props.text)
  if (!ok) {
    showNotification({
      content: '复制失败，请长按文本手动选择复制',
      type: 'alert-error',
      timeout: 2600,
    })
    return
  }

  copied.value = true
  showNotification({ content: props.copiedLabel, type: 'alert-success', timeout: 1600 })
  window.clearTimeout(timer)
  timer = window.setTimeout(() => (copied.value = false), 1600)
}
</script>

<template>
  <Button
    type="button"
    :variant="iconOnly ? 'ghost' : 'outline'"
    :size="iconOnly ? 'icon-sm' : 'sm'"
    class="zd-copy-button"
    :class="{ 'is-block': block, 'is-icon': iconOnly, 'is-copied': copied }"
    :aria-label="ariaLabel ?? (iconOnly ? `复制 ${label}` : undefined)"
    @click="onCopy"
  >
    <Check
      v-if="copied"
      class="size-3.5"
      aria-hidden="true"
    />
    <Copy
      v-else
      class="size-3.5"
      aria-hidden="true"
    />
    <span
      v-if="!iconOnly"
      class="zd-copy-button-label"
    >
      {{ copied ? '已复制' : label }}
    </span>
  </Button>
</template>

<style scoped>
.zd-copy-button {
  flex: none;
}

.zd-copy-button.is-block {
  width: 100%;
}

.zd-copy-button.is-icon {
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: var(--zinc-control);
}

.zd-copy-button.is-icon :deep(svg) {
  width: 13px;
  height: 13px;
}

.zd-copy-button.is-copied {
  color: var(--zd-success);
}
</style>
