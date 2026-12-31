<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { MOBILE_TAB_KEYS } from '@/composables/use-mobile-tab-navigation'
import { Cable, Globe2, LayoutDashboard, Logs, ScrollText, Settings2 } from '@lucide/vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import { motion } from 'motion-v'
import { computed } from 'vue'
import type { MobileDashboardNavKey } from './types'

const props = defineProps<{
  active?: MobileDashboardNavKey
}>()

defineEmits<{
  navigate: [key: MobileDashboardNavKey]
}>()

const items = {
  dashboard: { label: '首页', icon: LayoutDashboard },
  proxies: { label: '代理', icon: Globe2 },
  connections: { label: '连接', icon: Cable },
  rules: { label: '规则', icon: ScrollText },
  logs: { label: '日志', icon: Logs },
  settings: { label: '设置', icon: Settings2 },
}

const activeIndex = computed(() => (props.active ? MOBILE_TAB_KEYS.indexOf(props.active) : -1))
const reducedMotion = usePreferredReducedMotion()
const indicatorTransition = computed(() =>
  reducedMotion.value === 'reduce'
    ? { duration: 0 }
    : { type: 'spring', stiffness: 430, damping: 34, mass: 0.8 },
)
</script>

<template>
  <nav
    class="zd-bottom-nav"
    :style="{ '--nav-count': MOBILE_TAB_KEYS.length }"
    aria-label="手机端主导航"
  >
    <motion.span
      v-if="activeIndex >= 0"
      class="zd-nav-indicator"
      aria-hidden="true"
      :animate="{ x: `${activeIndex * 100}%` }"
      :transition="indicatorTransition"
    />
    <Button
      v-for="key in MOBILE_TAB_KEYS"
      :key="key"
      type="button"
      variant="nav"
      size="nav"
      class="zd-nav-item"
      :class="{ 'is-active': active === key }"
      :aria-current="active === key ? 'page' : undefined"
      @click="$emit('navigate', key)"
    >
      <component
        :is="items[key].icon"
        class="zd-nav-icon"
        aria-hidden="true"
      />
      <span class="zd-nav-label">{{ items[key].label }}</span>
    </Button>
  </nav>
</template>

<style scoped>
.zd-bottom-nav {
  /* The page shell follows the visible app height; only its scroll pane moves. */
  position: absolute;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(var(--nav-count), minmax(0, 1fr));
  width: calc(var(--zd-shell-width) - 2 * var(--zd-shell-inset));
  height: 56px;
  padding: 0 4px;
  /* Round the surface without clipping the first and last button hit areas. */
  border: 1px solid var(--zd-nav-border);
  border-radius: 28px;
  background: var(--zd-solid);
  box-shadow:
    var(--zd-nav-shadow),
    inset 0 1px 0 rgb(255 255 255 / 12%);
  transform: translateX(-50%);
}

@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .zd-bottom-nav {
    background: var(--zd-nav);
    -webkit-backdrop-filter: blur(18px) saturate(140%);
    backdrop-filter: blur(18px) saturate(140%);
  }
}

.zd-nav-indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  z-index: 0;
  width: calc((100% - 8px) / var(--nav-count));
  border-radius: 23px;
  background: color-mix(in srgb, var(--zd-text) 9%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--zd-text) 5%, transparent);
  pointer-events: none;
}

.zd-nav-item {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: 0;
  height: auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 0;
  border: 0;
  border-radius: var(--zinc-control);
  color: color-mix(in srgb, var(--zd-text-3) 80%, var(--zd-text));
  background: transparent;
  box-shadow: none;
  transition:
    color 180ms ease,
    transform 140ms ease;
}

.zd-nav-item.is-active {
  color: var(--zd-selected-text);
}

.zd-nav-item:active {
  transform: scale(0.96);
}

.zd-nav-item:focus-visible {
  border-radius: 26px;
  outline: 2px solid var(--zd-cyan);
  outline-offset: -4px;
}

.zd-nav-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.zd-nav-label {
  max-width: 100%;
  overflow: hidden;
  font-size: 10px;
  line-height: 12px;
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-nav-item.is-active .zd-nav-label {
  font-weight: 650;
}

@media (prefers-reduced-motion: reduce) {
  .zd-nav-item {
    transition: none;
  }
}
</style>
