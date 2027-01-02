<script setup lang="ts">
import MobileCard from '@/components/mobile-app/MobileCard.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { EMOJIS, FONTS } from '@/constant'
import { themeColorScheme } from '@/helper/theme'
import { autoTheme, defaultTheme, emoji, font, uiStyle, type UiStyle } from '@/store/settings'
import { Check, ChevronRight, Monitor, MoonStar, Palette, Smile, Sun, Type } from '@lucide/vue'
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui'
import { computed, ref } from 'vue'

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

const UI_STYLE_LABELS: Record<UiStyle, string> = {
  standard: '标准',
  miuix: 'Miuix',
}

const styleSheetOpen = ref(false)
const fontSheetOpen = ref(false)
const emojiSheetOpen = ref(false)

const fontOptions = computed(() => {
  const mode = import.meta.env.MODE
  if (Object.values(FONTS).includes(mode as FONTS)) {
    return [mode as FONTS]
  }
  return Object.values(FONTS)
})

const emojiOptions = Object.values(EMOJIS)

const fontLabel = (value: string) => FONT_LABELS[value] ?? value
const emojiLabel = (value: string) => EMOJI_LABELS[value] ?? value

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

const setUiStyle = (value: UiStyle) => {
  uiStyle.value = value
  styleSheetOpen.value = false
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
        @click="styleSheetOpen = true"
      >
        <span class="zd-mobile-row-icon">
          <Palette
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">界面样式</span>
          <span class="zd-mobile-row-description">{{ UI_STYLE_LABELS[uiStyle] }}</span>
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
      v-model:open="styleSheetOpen"
      title="界面样式"
      description="选择手机界面的样式，浅色和深色设置保持不变。"
    >
      <div class="zd-mobile-settings-option-list">
        <Button
          v-for="(label, value) in UI_STYLE_LABELS"
          :key="value"
          type="button"
          class="zd-mobile-settings-option-row justify-between rounded-none"
          :variant="uiStyle === value ? 'secondary' : 'ghost'"
          :aria-pressed="uiStyle === value"
          @click="setUiStyle(value)"
        >
          <span>{{ label }}</span>
          <Check
            :class="{ invisible: uiStyle !== value }"
            data-icon="inline-end"
            aria-hidden="true"
          />
        </Button>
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
