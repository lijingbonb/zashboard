<script setup lang="ts">
import { Button } from '@/components/ui/button'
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

const items = [
  { key: 'dashboard', label: '首页', icon: LayoutDashboard },
  { key: 'proxies', label: '代理', icon: Globe2 },
  { key: 'connections', label: '连接', icon: Cable },
  { key: 'rules', label: '规则', icon: ScrollText },
  { key: 'logs', label: '日志', icon: Logs },
  { key: 'settings', label: '设置', icon: Settings2 },
] as const

const activeIndex = computed(() => items.findIndex((item) => item.key === props.active))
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
    :style="{ '--nav-count': items.length }"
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
      v-for="item in items"
      :key="item.key"
      type="button"
      variant="nav"
      size="nav"
      class="zd-nav-item"
      :class="{ 'is-active': active === item.key }"
      :aria-current="active === item.key ? 'page' : undefined"
      @click="$emit('navigate', item.key)"
    >
      <component
        :is="item.icon"
        class="zd-nav-icon"
        aria-hidden="true"
      />
      <span class="zd-nav-label">{{ item.label }}</span>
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
  overflow: hidden;
  border: 1px solid var(--zd-border);
  border-radius: 30px;
  background: var(--zd-nav);
  box-shadow:
    var(--zd-nav-shadow),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  transform: translateX(-50%);
}

.zd-nav-indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  z-index: 0;
  width: calc((100% - 8px) / var(--nav-count));
  border: 1px solid var(--zd-border);
  border-radius: 25px;
  background: var(--zd-selected);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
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
  border-radius: 25px;
  color: var(--zd-text-3);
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
  outline: 2px solid var(--zd-cyan);
  outline-offset: -2px;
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
