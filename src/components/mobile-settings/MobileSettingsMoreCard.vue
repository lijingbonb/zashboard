<script setup lang="ts">
import MobileCard from '@/components/mobile-app/MobileCard.vue'
import MobileSettingsConfirmSheet from '@/components/mobile-settings/MobileSettingsConfirmSheet.vue'
import { mobileSettingsSection } from '@/composables/use-mobile-tab-navigation'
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
import { Separator } from 'reka-ui'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const resetOpen = ref(false)

const categories = [
  {
    key: SETTINGS_MENU_KEY.general,
    title: '通用设置',
    description: '语言、同步、移动端交互与自定义 CSS',
    icon: SlidersHorizontal,
  },
  {
    key: SETTINGS_MENU_KEY.overview,
    title: '概览',
    description: '概览预览、网络检测与启动检查',
    icon: LayoutDashboard,
  },
  {
    key: SETTINGS_MENU_KEY.proxies,
    title: '代理',
    description: '测速地址、延迟阈值与代理图标',
    icon: Globe2,
  },
  {
    key: SETTINGS_MENU_KEY.connections,
    title: '连接',
    description: '策略链方向、客户端识别与来源 IP 标签',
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
  router.push(mobileSettingsSection(section))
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
  <MobileCard
    title="更多设置"
    class="zd-mobile-settings-more-card"
  >
    <div class="zd-mobile-settings-category-list">
      <button
        v-for="category in categories"
        :key="category.key"
        type="button"
        class="zd-mobile-settings-row zd-mobile-settings-category-row"
        @click="openSection(category.key)"
      >
        <span class="zd-mobile-row-icon">
          <component
            :is="category.icon"
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">{{ category.title }}</span>
          <span class="zd-mobile-row-description">{{ category.description }}</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-more-chevron"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </button>
    </div>

    <Separator
      decorative
      class="zd-mobile-separator"
    />
    <div class="zd-mobile-settings-data-list">
      <button
        type="button"
        class="zd-mobile-settings-row zd-mobile-settings-data-row"
        @click="handleExport"
      >
        <span class="zd-mobile-row-icon is-cyan">
          <Download
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">导出面板设置</span>
          <span class="zd-mobile-row-description">下载本地面板配置文件</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-more-chevron"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="zd-mobile-settings-row zd-mobile-settings-data-row is-danger"
        @click="resetOpen = true"
      >
        <span class="zd-mobile-row-icon is-danger">
          <RotateCcw
            data-icon="inline-start"
            aria-hidden="true"
          />
        </span>
        <span class="zd-mobile-row-content">
          <span class="zd-mobile-row-title">恢复默认设置</span>
          <span class="zd-mobile-row-description">清空面板设置并刷新，后端列表将保留</span>
        </span>
        <ChevronRight
          class="zd-mobile-settings-more-chevron"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </button>
    </div>

    <MobileSettingsConfirmSheet
      v-model:open="resetOpen"
      title="恢复默认设置"
      description="会清空 config/ 下的面板设置并刷新页面，无法撤销；后端列表会保留。"
      confirm-label="清空并恢复"
      tone="danger"
      @confirm="handleReset"
    />
  </MobileCard>
</template>

<style scoped>
.zd-mobile-settings-data-row:first-child {
  border-top: 0;
}

.zd-mobile-settings-data-row .zd-mobile-row-icon.is-cyan {
  color: var(--zd-cyan);
  background: var(--zd-muted);
}

.zd-mobile-settings-data-row .zd-mobile-row-icon.is-danger {
  color: var(--zd-danger);
  background: var(--zd-muted);
}

.zd-mobile-settings-data-row.is-danger .zd-mobile-row-title {
  color: var(--zd-danger);
}

.zd-mobile-settings-more-chevron {
  flex: 0 0 auto;
  color: var(--zd-text-3);
}
</style>
