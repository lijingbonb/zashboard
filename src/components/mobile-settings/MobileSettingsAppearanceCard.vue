<script setup lang="ts">
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import MobileSwitch from '@/components/mobile-app/MobileSwitch.vue'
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
  <section class="zd-mobile-card zd-mobile-card-pad zd-mobile-settings-appearance-card">
    <header class="zd-mobile-card-header">
      <div class="zd-mobile-card-heading">
        <p class="zd-mobile-card-kicker">Appearance</p>
        <h2 class="zd-mobile-card-title">主题与外观</h2>
        <p class="zd-mobile-card-subtitle">手机与桌面共用主题设置</p>
      </div>
      <span class="zd-mobile-pill">
        {{ themeLabel(theme) }}
      </span>
    </header>

    <div
      class="zd-appearance-modes"
      role="group"
      aria-label="外观模式"
    >
      <button
        v-for="mode in appearanceModes"
        :key="mode.key"
        type="button"
        :aria-pressed="activeMode === mode.key"
        @click="setAppearanceMode(mode.key)"
      >
        <component
          :is="mode.icon"
          class="size-4"
          aria-hidden="true"
        />
        {{ mode.label }}
      </button>
    </div>

    <div class="zd-mobile-settings-appearance-list">
      <button
        type="button"
        class="zd-mobile-settings-appearance-row is-button"
        @click="themeSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Palette
            class="size-[17px]"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">主题方案</span>
          <span class="zd-mobile-row-description">{{ themeSummary }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-appearance-chevron size-4"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="zd-mobile-settings-appearance-row is-button"
        @click="fontSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Type
            class="size-[17px]"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">字体</span>
          <span class="zd-mobile-row-description">{{ fontLabel(font) }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-appearance-chevron size-4"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="zd-mobile-settings-appearance-row is-button"
        @click="emojiSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Smile
            class="size-[17px]"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">Emoji</span>
          <span class="zd-mobile-row-description">{{ emojiLabel(emoji) }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-appearance-chevron size-4"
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
            <button
              v-for="name in themeOptions"
              :key="`default-${name}`"
              type="button"
              class="zd-mobile-settings-theme-option"
              :class="{ 'is-active': defaultTheme === name }"
              :aria-pressed="defaultTheme === name"
              @click="setDefaultTheme(name)"
            >
              <span>{{ themeLabel(name) }}</span>
              <Check
                v-if="defaultTheme === name"
                class="size-3.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>

        <section class="zd-mobile-settings-theme-section">
          <div class="zd-mobile-settings-option-heading">
            <span>深色主题</span>
            <small>{{ themeLabel(darkTheme) }}</small>
          </div>
          <div class="zd-mobile-settings-theme-grid">
            <button
              v-for="name in themeOptions"
              :key="`dark-${name}`"
              type="button"
              class="zd-mobile-settings-theme-option"
              :class="{ 'is-active': darkTheme === name }"
              :aria-pressed="darkTheme === name"
              @click="setDarkTheme(name)"
            >
              <span>{{ themeLabel(name) }}</span>
              <Check
                v-if="darkTheme === name"
                class="size-3.5"
                aria-hidden="true"
              />
            </button>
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
        <button
          v-for="value in fontOptions"
          :key="value"
          type="button"
          class="zd-mobile-settings-option-row"
          :class="{ 'is-active': font === value }"
          @click="setFont(value)"
        >
          <span>{{ fontLabel(value) }}</span>
          <Check
            v-if="font === value"
            class="size-4"
            aria-hidden="true"
          />
        </button>
      </div>
    </MobileSheet>

    <MobileSheet
      v-model:open="emojiSheetOpen"
      title="Emoji"
      description="选择用于 Emoji 显示的字体方案。"
    >
      <div class="zd-mobile-settings-option-list">
        <button
          v-for="value in emojiOptions"
          :key="value"
          type="button"
          class="zd-mobile-settings-option-row"
          :class="{ 'is-active': emoji === value }"
          @click="setEmoji(value)"
        >
          <span>{{ emojiLabel(value) }}</span>
          <Check
            v-if="emoji === value"
            class="size-4"
            aria-hidden="true"
          />
        </button>
      </div>
    </MobileSheet>
  </section>
</template>

<style scoped>
.zd-mobile-settings-appearance-card {
  background:
    radial-gradient(circle at 96% 0%, rgba(161, 132, 255, 0.12), transparent 35%),
    var(--zd-glass-strong);
}

.zd-appearance-modes {
  display: grid;
  grid-template-columns: 1fr 1fr 1.3fr;
  gap: 4px;
  margin-top: 13px;
  padding: 4px;
  border: 1px solid var(--zd-border);
  border-radius: 15px;
  background: var(--zd-inset);
}

.zd-appearance-modes button {
  display: flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: var(--zd-text-2);
  font-size: 12px;
  font-weight: 550;
}

.zd-appearance-modes button[aria-pressed='true'] {
  border-color: var(--zd-selected-border);
  color: var(--zd-selected-text);
  background: var(--zd-selected);
  box-shadow: var(--zd-shadow-sm);
}

.zd-mobile-settings-appearance-list {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: 17px;
  background: var(--zd-inset);
}

.zd-mobile-settings-appearance-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 10px 11px;
  border: 0;
  border-top: 1px solid var(--zd-divider);
  color: inherit;
  background: transparent;
  text-align: left;
}

.zd-mobile-settings-appearance-row:first-child {
  border-top: 0;
}

.zd-mobile-settings-appearance-row.is-button:active {
  background: rgba(137, 165, 255, 0.07);
}

.zd-mobile-settings-appearance-row .zd-mobile-row-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
}

.zd-mobile-settings-appearance-chevron {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}

.zd-mobile-settings-theme-sheet {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.zd-mobile-settings-theme-auto-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 12px;
  border: 1px solid var(--zd-divider);
  border-radius: 16px;
  background: rgba(137, 165, 255, 0.055);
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
  gap: 7px;
}

.zd-mobile-settings-theme-option {
  display: flex;
  min-height: 40px;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 10px;
  border: 1px solid var(--zd-border);
  border-radius: 12px;
  color: var(--zd-text-2);
  background: var(--zd-muted);
  font-size: 11px;
  line-height: 15px;
  text-align: left;
}

.zd-mobile-settings-theme-option span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-mobile-settings-theme-option.is-active {
  border-color: var(--zd-selected-border);
  color: var(--zd-selected-text);
  background: var(--zd-selected);
}

.zd-mobile-settings-option-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: 16px;
  background: rgba(137, 165, 255, 0.05);
}

.zd-mobile-settings-option-row {
  display: flex;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 0 13px;
  border: 0;
  border-top: 1px solid var(--zd-divider);
  color: var(--zd-text-2);
  background: transparent;
  font-size: 12.5px;
  text-align: left;
}

.zd-mobile-settings-option-row:first-child {
  border-top: 0;
}

.zd-mobile-settings-option-row.is-active {
  color: var(--zd-cyan);
  background: rgba(102, 224, 255, 0.07);
}
</style>
