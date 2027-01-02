<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { fontClassName, themeColorScheme } from '@/helper/theme'
import { uiStyle } from '@/store/settings'
import { X } from '@lucide/vue'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  Separator,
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
        :class="uiStyle === 'miuix' && fontClassName"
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
              <X data-icon="inline-end" />
            </Button>
          </DialogClose>
        </header>
        <Separator
          decorative
          class="zd-mobile-separator"
        />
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
  display: flex;
  width: min(100%, 480px);
  max-height: min(86dvh, 760px);
  flex-direction: column;
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid var(--zd-border);
  border-bottom: 0;
  border-radius: var(--zinc-radius) var(--zinc-radius) 0 0;
  color: var(--zd-text);
  background: var(--zd-sheet);
  box-shadow: var(--zd-sheet-shadow);
  outline: none;
}

.zd-mobile-sheet[data-state='open'] {
  animation: zd-sheet-in 220ms cubic-bezier(0.32, 0.72, 0, 1);
}

.zd-mobile-sheet[data-state='closed'] {
  animation: zd-sheet-out 160ms ease-in;
}

.zd-mobile-sheet-handle {
  width: 40px;
  height: 4px;
  flex: none;
  margin: 12px auto 0;
  border-radius: 999px;
  background: var(--zd-border);
}

.zd-mobile-sheet-header {
  display: flex;
  flex: none;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
}

.zd-mobile-sheet-header button {
  position: relative;
}

.zd-mobile-sheet-header button::after {
  position: absolute;
  inset: -4px;
  content: '';
}

.zd-mobile-sheet-title {
  color: var(--zd-text);
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.zd-mobile-sheet-description {
  margin-top: 4px;
  color: var(--zd-text-2);
  font-size: 14px;
  line-height: 20px;
}

.zd-mobile-sheet-body {
  min-height: 0;
  padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0px));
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
