<script setup lang="ts">
import MobileCard from '@/components/mobile-app/MobileCard.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
import { Button } from '@/components/ui/button'
import { ALL_THEME, EMOJIS, FONTS } from '@/constant'
import { themeColorScheme } from '@/helper/theme'
import {
  autoTheme,
  customThemes,
  darkTheme,
  defaultTheme,
  emoji,
  font,
  theme,
} from '@/store/settings'
import { Check, ChevronRight, Monitor, MoonStar, Palette, Smile, Sun, Type } from '@lucide/vue'
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui'
import { computed, ref } from 'vue'

const THEME_LABELS: Record<string, string> = {
  light: '浅色',
  dark: '深色',
  'light-neutral': '浅色中性',
  'dark-neutral': '深色中性',
  'light-monet': '浅色 Monet',
  'dark-monet': '深色 Monet',
  halloween: '万圣节',
  forest: '森林',
  dracula: 'Dracula',
  night: '夜间',
  dim: '暗调',
  nord: 'Nord',
  sunset: '日落',
  abyss: '深渊',
  cupcake: '纸杯蛋糕',
  'dark-daisyui5': 'DaisyUI 5 深色',
}

const FONT_LABELS: Record<string, string> = {
  [FONTS.MI_SANS]: 'MiSans',
  [FONTS.SARASA_UI]: 'Sarasa UI',
  [FONTS.PING_FANG]: '苹方',
  [FONTS.FIRA_SANS]: 'Fira Sans',
  [FONTS.SYSTEM_UI]: '系统默认',
}

const EMOJI_LABELS: Record<string, string> = {
  [EMOJIS.TWEMOJI]: 'Twemoji',
  [EMOJIS.NOTO_COLOR_EMOJI]: 'Noto Color Emoji',
}

const themeSheetOpen = ref(false)
const fontSheetOpen = ref(false)
const emojiSheetOpen = ref(false)

const themeOptions = computed(() => {
  const customNames = customThemes.value.map((item) => item.name).filter(Boolean)
  return Array.from(new Set([...ALL_THEME, ...customNames]))
})

const fontOptions = computed(() => {
  const mode = import.meta.env.MODE
  if (Object.values(FONTS).includes(mode as FONTS)) {
    return [mode as FONTS]
  }
  return Object.values(FONTS)
})

const emojiOptions = Object.values(EMOJIS)

const themeLabel = (name: string) => THEME_LABELS[name] ?? name
const fontLabel = (value: string) => FONT_LABELS[value] ?? value
const emojiLabel = (value: string) => EMOJI_LABELS[value] ?? value

const themeSummary = computed(
  () => `${autoTheme.value ? '自动' : '固定'} · ${themeLabel(theme.value)}`,
)

const appearanceModes = [
  { key: 'light', label: '浅色', icon: Sun },
  { key: 'dark', label: '深色', icon: MoonStar },
  { key: 'auto', label: '跟随系统', icon: Monitor },
] as const
const activeMode = computed(() => (autoTheme.value ? 'auto' : themeColorScheme.value))

const handleAutoTheme = (value: boolean) => {
  // A fixed dark preset occupies the default (daytime) slot until automatic mode resumes.
  if (value && defaultTheme.value === 'dark') defaultTheme.value = 'light'
  autoTheme.value = value
}

const setAppearanceMode = (mode: (typeof appearanceModes)[number]['key']) => {
  if (mode !== 'auto') defaultTheme.value = mode
  handleAutoTheme(mode === 'auto')
}

const setDefaultTheme = (name: string) => {
  defaultTheme.value = name
}

const setDarkTheme = (name: string) => {
  darkTheme.value = name
}

const setFont = (value: FONTS) => {
  font.value = value
  fontSheetOpen.value = false
}

const setEmoji = (value: EMOJIS) => {
  emoji.value = value
  emojiSheetOpen.value = false
}
</script>

<template>
  <MobileCard
    title="主题与外观"
    class="zd-mobile-settings-appearance-card"
  >
    <ToggleGroupRoot
      class="zd-mobile-toggle-group zd-appearance-modes"
      type="single"
      :model-value="activeMode"
      :roving-focus="false"
      aria-label="外观模式"
    >
      <ToggleGroupItem
        v-for="mode in appearanceModes"
        :key="mode.key"
        :value="mode.key"
        @click="setAppearanceMode(mode.key)"
      >
        <component
          :is="mode.icon"
          data-icon="inline-start"
          aria-hidden="true"
        />
        {{ mode.label }}
      </ToggleGroupItem>
    </ToggleGroupRoot>

    <div class="zd-mobile-settings-appearance-list">
      <button
        type="button"
        class="zd-mobile-settings-row zd-mobile-settings-appearance-row"
        @click="themeSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Palette
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">主题方案</span>
          <span class="zd-mobile-row-description">{{ themeSummary }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-appearance-chevron"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="zd-mobile-settings-row zd-mobile-settings-appearance-row"
        @click="fontSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Type
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">字体</span>
          <span class="zd-mobile-row-description">{{ fontLabel(font) }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-appearance-chevron"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="zd-mobile-settings-row zd-mobile-settings-appearance-row"
        @click="emojiSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Smile
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">Emoji</span>
          <span class="zd-mobile-row-description">{{ emojiLabel(emoji) }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-appearance-chevron"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </button>
    </div>

    <MobileSheet
      v-model:open="themeSheetOpen"
      title="主题方案"
      description="手机界面会根据所选主题的明暗切换背景。"
    >
      <div class="zd-mobile-settings-theme-sheet">
        <div class="zd-mobile-settings-theme-auto-row">
          <div>
            <p class="zd-mobile-settings-option-title">自动主题</p>
            <p class="zd-mobile-settings-option-description">系统使用深色时自动切换到深色主题</p>
          </div>
          <MobileSwitch
            :model-value="autoTheme"
            ariaLabel="自动主题"
            @update:model-value="handleAutoTheme"
          />
        </div>

        <section class="zd-mobile-settings-theme-section">
          <div class="zd-mobile-settings-option-heading">
            <span>默认主题</span>
            <small>{{ themeLabel(defaultTheme) }}</small>
          </div>
          <div class="zd-mobile-settings-theme-grid">
            <Button
              v-for="name in themeOptions"
              :key="`default-${name}`"
              type="button"
              class="min-w-0 justify-between"
              :variant="defaultTheme === name ? 'secondary' : 'outline'"
              :aria-pressed="defaultTheme === name"
              @click="setDefaultTheme(name)"
            >
              <span class="truncate">{{ themeLabel(name) }}</span>
              <Check
                v-if="defaultTheme === name"
                data-icon="inline-end"
                aria-hidden="true"
              />
            </Button>
          </div>
        </section>

        <section class="zd-mobile-settings-theme-section">
          <div class="zd-mobile-settings-option-heading">
            <span>深色主题</span>
            <small>{{ themeLabel(darkTheme) }}</small>
          </div>
          <div class="zd-mobile-settings-theme-grid">
            <Button
              v-for="name in themeOptions"
              :key="`dark-${name}`"
              type="button"
              class="min-w-0 justify-between"
              :variant="darkTheme === name ? 'secondary' : 'outline'"
              :aria-pressed="darkTheme === name"
              @click="setDarkTheme(name)"
            >
              <span class="truncate">{{ themeLabel(name) }}</span>
              <Check
                v-if="darkTheme === name"
                data-icon="inline-end"
                aria-hidden="true"
              />
            </Button>
          </div>
        </section>
      </div>
    </MobileSheet>

    <MobileSheet
      v-model:open="fontSheetOpen"
      title="字体"
      description="字体设置会应用到支持全局字体样式的界面。"
    >
      <div class="zd-mobile-settings-option-list">
        <Button
          v-for="value in fontOptions"
          :key="value"
          type="button"
          class="zd-mobile-settings-option-row justify-between rounded-none"
          :variant="font === value ? 'secondary' : 'ghost'"
          :aria-pressed="font === value"
          @click="setFont(value)"
        >
          <span>{{ fontLabel(value) }}</span>
          <Check
            :class="{ invisible: font !== value }"
            data-icon="inline-end"
            aria-hidden="true"
          />
        </Button>
      </div>
    </MobileSheet>

    <MobileSheet
      v-model:open="emojiSheetOpen"
      title="Emoji"
      description="选择用于 Emoji 显示的字体方案。"
    >
      <div class="zd-mobile-settings-option-list">
        <Button
          v-for="value in emojiOptions"
          :key="value"
          type="button"
          class="zd-mobile-settings-option-row justify-between rounded-none"
          :variant="emoji === value ? 'secondary' : 'ghost'"
          :aria-pressed="emoji === value"
          @click="setEmoji(value)"
        >
          <span>{{ emojiLabel(value) }}</span>
          <Check
            :class="{ invisible: emoji !== value }"
            data-icon="inline-end"
            aria-hidden="true"
          />
        </Button>
      </div>
    </MobileSheet>
  </MobileCard>
</template>

<style scoped>
.zd-appearance-modes {
  display: grid;
  grid-template-columns: 1fr 1fr 1.3fr;
  margin-bottom: 8px;
}

.zd-mobile-settings-appearance-row .zd-mobile-row-content {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.zd-mobile-settings-appearance-row .zd-mobile-row-title {
  flex: none;
}

.zd-mobile-settings-appearance-row .zd-mobile-row-description {
  color: var(--zd-text-2);
  font-size: 12px;
  font-weight: 580;
  text-align: right;
}

.zd-mobile-settings-appearance-chevron {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}

.zd-mobile-settings-theme-sheet {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.zd-mobile-settings-theme-auto-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-mobile-settings-theme-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.zd-mobile-settings-option-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  color: var(--zd-text);
  font-size: 12px;
  line-height: 17px;
  font-weight: 600;
}

.zd-mobile-settings-option-heading small {
  color: var(--zd-text-3);
  font-size: 10.5px;
  font-weight: 500;
}

.zd-mobile-settings-option-title {
  margin: 0;
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 600;
}

.zd-mobile-settings-option-description {
  margin: 2px 0 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-mobile-settings-theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.zd-mobile-settings-option-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-glass);
}

.zd-mobile-settings-option-row + .zd-mobile-settings-option-row {
  border-top-color: var(--zd-divider);
}

.zd-mobile-settings-option-list .zd-mobile-settings-option-row:focus-visible {
  outline-offset: -2px;
}
</style>
