<script setup lang="ts">
import MobileSettingsConfirmSheet from '@/components/mobile-settings/MobileSettingsConfirmSheet.vue'
import { SETTINGS_MENU_KEY } from '@/constant'
import { exportSettings, resetSettings } from '@/helper/utils'
import {
  Cable,
  ChevronRight,
  Download,
  Globe2,
  LayoutDashboard,
  RotateCcw,
  Server,
  SlidersHorizontal,
} from '@lucide/vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const resetOpen = ref(false)

const categories = [
  {
    key: SETTINGS_MENU_KEY.general,
    title: '通用设置',
    description: '语言、数据同步、移动端交互与自定义 CSS',
    icon: SlidersHorizontal,
  },
  {
    key: SETTINGS_MENU_KEY.overview,
    title: '概览',
    description: '卡片显隐、启动检查与概览数据',
    icon: LayoutDashboard,
  },
  {
    key: SETTINGS_MENU_KEY.proxies,
    title: '代理',
    description: '测速、展示方式、卡片尺寸与图标',
    icon: Globe2,
  },
  {
    key: SETTINGS_MENU_KEY.connections,
    title: '连接',
    description: '显示方式、客户端识别与来源 IP 标签',
    icon: Cable,
  },
  {
    key: SETTINGS_MENU_KEY.backend,
    title: '完整后端设置',
    description: '端口、升级策略、DAE 运行时与地理数据',
    icon: Server,
  },
]

const openSection = (section: SETTINGS_MENU_KEY) => {
  router.push(`/mobile-settings/section/${section}`)
}

const handleExport = () => {
  exportSettings()
}

const handleReset = () => {
  resetOpen.value = false
  resetSettings()
}
</script>

<template>
  <section class="zd-mobile-card zd-mobile-card-pad zd-mobile-settings-more-card">
    <header class="zd-mobile-card-header">
      <div class="zd-mobile-card-heading">
        <p class="zd-mobile-card-kicker">Full Settings</p>
        <h2 class="zd-mobile-card-title">完整设置</h2>
        <p class="zd-mobile-card-subtitle">原有分类入口与面板数据管理</p>
      </div>
    </header>

    <div class="zd-mobile-settings-category-list">
      <button
        v-for="category in categories"
        :key="category.key"
        type="button"
        class="zd-mobile-settings-category-row"
        @click="openSection(category.key)"
      >
        <span class="zd-mobile-row-icon">
          <component
            :is="category.icon"
            class="size-[17px]"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">{{ category.title }}</span>
          <span class="zd-mobile-row-description">{{ category.description }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-more-chevron size-4"
          aria-hidden="true"
        />
      </button>
    </div>

    <div class="zd-mobile-settings-data-list">
      <button
        type="button"
        class="zd-mobile-settings-data-row"
        @click="handleExport"
      >
        <span class="zd-mobile-row-icon is-cyan">
          <Download
            class="size-[17px]"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">导出面板设置</span>
          <span class="zd-mobile-row-description"> 下载当前 config/ 下的本地设置文件 </span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-more-chevron size-4"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="zd-mobile-settings-data-row is-danger"
        @click="resetOpen = true"
      >
        <span class="zd-mobile-row-icon is-danger">
          <RotateCcw
            class="size-[17px]"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">恢复默认设置</span>
          <span class="zd-mobile-row-description"> 清空 config/ 面板设置并刷新页面 </span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-more-chevron size-4"
          aria-hidden="true"
        />
      </button>
    </div>

    <p class="zd-mobile-settings-more-note">以上分类继续使用原有设置项，数据与行为保持不变。</p>

    <MobileSettingsConfirmSheet
      v-model:open="resetOpen"
      title="恢复默认设置"
      description="会清空 config/ 下的面板设置并刷新页面，无法撤销；后端列表会保留。"
      confirm-label="清空并恢复"
      tone="danger"
      @confirm="handleReset"
    />
  </section>
</template>

<style scoped>
.zd-mobile-settings-more-card {
  background:
    radial-gradient(circle at 94% 0%, rgba(107, 140, 255, 0.11), transparent 35%),
    var(--zd-glass-strong);
}

.zd-mobile-settings-category-list,
.zd-mobile-settings-data-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--zd-divider);
  border-radius: 17px;
  background: var(--zd-inset);
}

.zd-mobile-settings-category-list {
  margin-top: 14px;
}

.zd-mobile-settings-data-list {
  margin-top: 10px;
}

.zd-mobile-settings-category-row,
.zd-mobile-settings-data-row {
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

.zd-mobile-settings-category-row:first-child,
.zd-mobile-settings-data-row:first-child {
  border-top: 0;
}

.zd-mobile-settings-category-row:active,
.zd-mobile-settings-data-row:active {
  background: rgba(137, 165, 255, 0.07);
}

.zd-mobile-settings-category-row .zd-mobile-row-icon,
.zd-mobile-settings-data-row .zd-mobile-row-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
}

.zd-mobile-settings-data-row .zd-mobile-row-icon.is-cyan {
  color: var(--zd-cyan);
  background: rgba(102, 224, 255, 0.09);
}

.zd-mobile-settings-data-row .zd-mobile-row-icon.is-danger {
  color: var(--zd-danger);
  background: rgba(255, 116, 137, 0.09);
}

.zd-mobile-settings-data-row.is-danger .zd-mobile-row-title {
  color: var(--zd-danger);
}

.zd-mobile-settings-more-chevron {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}

.zd-mobile-settings-more-note {
  margin: 11px 2px 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 16px;
}
</style>
