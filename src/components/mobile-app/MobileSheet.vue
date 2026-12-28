<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { themeColorScheme } from '@/helper/theme'
import { X } from '@lucide/vue'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'

defineProps<{
  title: string
  description?: string
}>()

const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="zd-mobile-sheet-overlay"
        :data-mobile-scheme="themeColorScheme"
      />
      <DialogContent
        class="zd-mobile-sheet"
        :data-mobile-scheme="themeColorScheme"
      >
        <div
          class="zd-mobile-sheet-handle"
          aria-hidden="true"
        />
        <header class="zd-mobile-sheet-header">
          <div class="min-w-0">
            <DialogTitle class="zd-mobile-sheet-title">
              {{ title }}
            </DialogTitle>
            <DialogDescription
              v-if="description"
              class="zd-mobile-sheet-description"
            >
              {{ description }}
            </DialogDescription>
          </div>
          <DialogClose as-child>
            <Button
              variant="ghost"
              size="icon"
              aria-label="关闭"
            >
              <X class="size-5" />
            </Button>
          </DialogClose>
        </header>
        <div class="zd-mobile-sheet-body">
          <slot />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.zd-mobile-sheet-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: var(--zd-overlay);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}

.zd-mobile-sheet-overlay[data-state='open'] {
  animation: zd-sheet-overlay-in 180ms ease-out;
}

.zd-mobile-sheet-overlay[data-state='closed'] {
  animation: zd-sheet-overlay-out 140ms ease-in;
}

.zd-mobile-sheet {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 90;
  width: min(100%, 480px);
  max-height: min(86dvh, 760px);
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid var(--zd-border);
  border-bottom: 0;
  border-radius: 28px 28px 0 0;
  color: var(--zd-text);
  background: var(--zd-sheet);
  box-shadow:
    var(--zd-sheet-shadow),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  outline: none;
}

.zd-mobile-sheet[data-state='open'] {
  animation: zd-sheet-in 220ms cubic-bezier(0.32, 0.72, 0, 1);
}

.zd-mobile-sheet[data-state='closed'] {
  animation: zd-sheet-out 160ms ease-in;
}

.zd-mobile-sheet-handle {
  width: 38px;
  height: 4px;
  margin: 9px auto 3px;
  border-radius: 999px;
  background: var(--zd-border-strong);
}

.zd-mobile-sheet-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px 12px 20px;
  border-bottom: 1px solid var(--zd-divider);
}

.zd-mobile-sheet-title {
  color: var(--zd-text);
  font-size: 17px;
  line-height: 24px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.zd-mobile-sheet-description {
  margin-top: 2px;
  color: var(--zd-text-2);
  font-size: 12px;
  line-height: 18px;
}

.zd-mobile-sheet-body {
  max-height: calc(min(86dvh, 760px) - 76px);
  padding: 14px 16px calc(20px + env(safe-area-inset-bottom, 0px));
  overflow-y: auto;
  overscroll-behavior: contain;
}

@keyframes zd-sheet-in {
  from {
    opacity: 0;
    transform: translateY(28px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes zd-sheet-out {
  to {
    opacity: 0;
    transform: translateY(24px);
  }
}

@keyframes zd-sheet-overlay-in {
  from {
    opacity: 0;
  }
}

@keyframes zd-sheet-overlay-out {
  to {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .zd-mobile-sheet,
  .zd-mobile-sheet-overlay {
    animation-duration: 0.01ms !important;
  }
}
</style>
