<script setup lang="ts">
import './assembly/session'
import { nextTick, onMounted, ref, type Ref, watch } from 'vue'
import { RouterView } from 'vue-router'
import BackendConnectionError from './components/common/BackendConnectionError.vue'
import BackendSwitchToast from './components/common/BackendSwitchToast.vue'
import MobileBottomNav from './components/mobile-dashboard/MobileBottomNav.vue'
import BackendManager from './components/settings/backend/BackendManager.vue'
import DaeConfigModal from './components/settings/backend/DaeConfigModal.vue'
import UpdateConfigModal from './components/settings/backend/UpdateConfigModal.vue'
import UpgradeCoreModal from './components/settings/backend/UpgradeCoreModal.vue'
import { useAppearanceVars } from './composables/use-appearance-vars'
import { useMobilePageSlide } from './composables/use-mobile-page-slide'
import { useMobileTabNavigation } from './composables/use-mobile-tab-navigation'
import { useOverscrollLock } from './composables/use-overscroll-lock'
import { useThemeColor } from './composables/use-theme-color'
import {
  showDaeConfigModal,
  showUpdateConfigModal,
  showUpgradeCoreModal,
} from '@/helper/backend-actions'
import ConfirmDialogHost from './components/common/ConfirmDialogHost.vue'
import {
  autoImportSettings,
  autoSyncSettings,
  importSettingsFromUrl,
  syncSettingsFromCore,
} from './helper/auto-import-settings'
import { backgroundImage } from './helper/indexeddb'
import { initNotification } from './helper/notification'
import { fontClassName, themeColorScheme } from './helper/theme'
import { getBackendFromUrl } from './helper/utils'
import { theme, uiStyle } from './store/settings'
import { backendList, setActiveBackend } from './store/setup'
import type { Backend } from './types'

const app = ref<HTMLElement>()
const toast = ref<HTMLElement>()
const navigate = useMobileTabNavigation()
const { track, pages, slide, settling, targetPage } = useMobilePageSlide()

initNotification(toast as Ref<HTMLElement>)

const { setThemeColor } = useThemeColor(app)

useOverscrollLock()

watch(
  [theme, uiStyle],
  ([preset, style]) => {
    document.documentElement.dataset.theme = preset
    document.documentElement.dataset.uiStyle = style
    // The mobile scheme on the app shell updates during the render.
    nextTick(setThemeColor)
  },
  {
    immediate: true,
  },
)

const isSameBackend = (b1: Omit<Backend, 'uuid' | 'type'>, b2: Omit<Backend, 'uuid' | 'type'>) => {
  return (
    b1.host === b2.host &&
    b1.port === b2.port &&
    b1.password === b2.password &&
    b1.protocol === b2.protocol &&
    b1.secondaryPath === b2.secondaryPath &&
    b1.disableUpgradeCore === b2.disableUpgradeCore &&
    b1.disableTunMode === b2.disableTunMode
  )
}

const autoSwitchToURLBackendIfExists = () => {
  const backend = getBackendFromUrl()

  if (backend) {
    for (const b of backendList.value) {
      if (isSameBackend(b, backend)) {
        setActiveBackend(b.uuid)
        return
      }
    }
  }
}

autoSwitchToURLBackendIfExists()

onMounted(async () => {
  if (autoImportSettings.value) {
    await importSettingsFromUrl()
  }

  if (autoSyncSettings.value) {
    try {
      await syncSettingsFromCore()
    } catch (e) {
      console.error('Failed to auto-sync settings on app load:', e)
    }
  }
})

useAppearanceVars()
</script>

<template>
  <div
    ref="app"
    id="app-content"
    :data-mobile-scheme="themeColorScheme"
    :class="[
      'bg-base-100 flex w-screen overflow-hidden',
      fontClassName,
      backgroundImage && 'custom-background bg-cover bg-center',
    ]"
    :style="[backgroundImage, { height: 'var(--app-height, 100dvh)' }]"
  >
    <div
      aria-hidden="true"
      class="status-bar-tint"
    />
    <div
      class="zd-mobile-viewport"
      :data-slide="slide"
      :data-settling="settling"
    >
      <div
        ref="track"
        class="zd-mobile-track"
      >
        <RouterView
          v-for="(page, index) in pages"
          :key="page.key"
          :route="page.route"
          :class="{
            'zd-mobile-page-leave-active': slide && index === 0,
            'zd-mobile-page-enter-active': index === 1,
          }"
          :inert="!!slide && (settling === 'commit' ? index === 0 : index === 1)"
        />
      </div>
      <MobileBottomNav
        v-if="targetPage.tab"
        :active="targetPage.tab"
        @navigate="navigate"
      />
    </div>
    <BackendSwitchToast />
    <BackendConnectionError />
    <BackendManager />
    <UpgradeCoreModal v-model="showUpgradeCoreModal" />
    <UpdateConfigModal v-model="showUpdateConfigModal" />
    <DaeConfigModal v-model="showDaeConfigModal" />
    <ConfirmDialogHost />
    <div
      ref="toast"
      class="app-toast-region"
    />
  </div>
</template>

<style>
.status-bar-tint {
  display: none;
}

@supports (-webkit-touch-callout: none) {
  .status-bar-tint {
    position: fixed;
    top: 0;
    right: 0;
    left: 0;
    z-index: 2147483647;
    display: block;
    height: 12px;
    background-color: var(--status-bar-tint, var(--color-base-100));
    opacity: 0.12;
    pointer-events: none;
  }
}

.app-toast-region {
  position: fixed;
  top: calc(0.75rem + env(safe-area-inset-top, 0px));
  right: calc(0.75rem + env(safe-area-inset-right, 0px));
  z-index: 100000;
  display: flex;
  width: min(24rem, calc(100vw - 1.5rem));
  flex-direction: column;
  gap: 0.625rem;
  pointer-events: none;
}

.app-toast {
  --toast-accent: var(--color-primary);
  grid-template-columns: 0.25rem 1.75rem minmax(0, 1fr) 1.5rem;
  animation: appToastIn 0.22s cubic-bezier(0.32, 0.72, 0, 1) both;
}

.app-toast[data-toast-type='success'] {
  --toast-accent: var(--color-success);
}

.app-toast[data-toast-type='error'] {
  --toast-accent: var(--color-error);
}

.app-toast[data-toast-type='warning'] {
  --toast-accent: var(--color-warning);
}

.app-toast[data-toast-type='info'] {
  --toast-accent: var(--color-info);
}

.app-toast.is-leaving {
  pointer-events: none;
  animation: appToastOut 0.16s ease-in both;
}

.app-toast__content {
  min-width: 0;
  padding-top: 0.2rem;
  color: var(--color-base-content);
  font-size: 0.875rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

@keyframes appToastIn {
  from {
    opacity: 0;
    transform: translateX(0.75rem) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

@keyframes appToastOut {
  from {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
  to {
    opacity: 0;
    transform: translateX(0.5rem) scale(0.98);
  }
}

@keyframes progressBar {
  from {
    width: 100%;
  }
  to {
    width: 0%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-toast,
  .app-toast.is-leaving {
    animation-duration: 0.01ms;
  }
}
</style>
