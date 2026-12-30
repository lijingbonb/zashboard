<script setup lang="ts">
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { Button } from '@/components/ui/button'
import { getConnectionDisplayValue } from '@/assembly/connections'
import { CONNECTIONS_TABLE_ACCESSOR_KEY as KEY } from '@/constant'
import { proxyChainDirection } from '@/store/settings'
import type { Connection } from '@/types'
import { Cable, X } from '@lucide/vue'
import { computed, ref } from 'vue'

const props = defineProps<{
  connection: Connection | null
  canClose?: boolean
  closing?: boolean
}>()

const open = defineModel<boolean>('open', { default: false })

defineEmits<{
  closeConnection: []
}>()

const showRaw = ref(false)

const displayOptions = computed(() => ({
  mode: 'table' as const,
  proxyChainDirection: proxyChainDirection.value,
  showFullProxyChain: true,
}))

const valueOf = (key: KEY) =>
  props.connection
    ? String(getConnectionDisplayValue(props.connection, key, displayOptions.value) ?? '')
    : ''

const sections = computed(() => {
  if (!props.connection) return []

  return [
    {
      title: '连接信息',
      rows: [
        ['类型', valueOf(KEY.Type)],
        ['规则', valueOf(KEY.Rule)],
        ['策略链', valueOf(KEY.Chains)],
        ['出站', valueOf(KEY.Outbound)],
        ['开始时间', valueOf(KEY.ConnectTime)],
      ],
    },
    {
      title: '流量',
      rows: [
        ['下载', valueOf(KEY.Download)],
        ['上传', valueOf(KEY.Upload)],
        ['下载速度', valueOf(KEY.DlSpeed)],
        ['上传速度', valueOf(KEY.UlSpeed)],
      ],
    },
    {
      title: '来源与目标',
      rows: [
        ['来源 IP', valueOf(KEY.SourceIP)],
        ['来源端口', valueOf(KEY.SourcePort)],
        ['主机', valueOf(KEY.Host)],
        ['目标', valueOf(KEY.Destination)],
        ['远端地址', valueOf(KEY.RemoteAddress)],
        ['入站用户', valueOf(KEY.InboundUser)],
      ],
    },
    {
      title: '进程',
      rows: [
        ['进程', valueOf(KEY.Process)],
        ['连接 ID', props.connection.id],
      ],
    },
  ]
    .map((section) => ({
      ...section,
      rows: section.rows.filter(([, value]) => value && value !== '-'),
    }))
    .filter((section) => section.rows.length)
})

const rawJson = computed(() => (props.connection ? JSON.stringify(props.connection, null, 2) : ''))
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="连接详情"
    description="数据来自当前后端实时连接"
  >
    <div
      v-if="connection"
      class="zd-connection-detail"
    >
      <div class="zd-connection-detail-hero">
        <span class="zd-connection-detail-icon">
          <Cable class="size-5" />
        </span>
        <div class="min-w-0">
          <p class="zd-connection-detail-host">
            {{ valueOf(KEY.Host) || valueOf(KEY.Destination) || '未知目标' }}
          </p>
          <p class="zd-connection-detail-sub">
            {{ valueOf(KEY.Type) || 'TCP' }} · {{ valueOf(KEY.Rule) || '未匹配规则' }}
          </p>
        </div>
      </div>

      <section
        v-for="section in sections"
        :key="section.title"
        class="zd-connection-detail-section"
      >
        <h3>{{ section.title }}</h3>
        <div class="zd-mobile-detail-list">
          <div
            v-for="row in section.rows"
            :key="row[0]"
            class="zd-mobile-detail-row"
          >
            <span class="zd-mobile-detail-label">{{ row[0] }}</span>
            <span class="zd-mobile-detail-value">{{ row[1] }}</span>
          </div>
        </div>
      </section>

      <button
        type="button"
        class="zd-connection-raw-toggle"
        :aria-expanded="showRaw"
        @click="showRaw = !showRaw"
      >
        <span>原始连接数据</span>
        <span>{{ showRaw ? '收起' : '展开' }}</span>
      </button>
      <pre
        v-if="showRaw"
        class="zd-connection-raw"
        >{{ rawJson }}</pre>

      <Button
        v-if="canClose"
        type="button"
        variant="glass"
        class="zd-connection-detail-close"
        :disabled="closing"
        @click="$emit('closeConnection')"
      >
        <X class="size-4" />
        {{ closing ? '正在关闭…' : '关闭这条连接' }}
      </Button>
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-connection-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zd-connection-detail-hero {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
  padding: 12px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  background: var(--zd-muted);
}

.zd-connection-detail-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: var(--zinc-control);
  color: var(--zd-cyan);
  background: var(--zd-glass);
}

.zd-connection-detail-host {
  overflow: hidden;
  margin: 0;
  color: var(--zd-text);
  font-size: 13.5px;
  line-height: 19px;
  font-weight: 610;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-detail-sub {
  overflow: hidden;
  margin: 2px 0 0;
  color: var(--zd-text-3);
  font-size: 10.5px;
  line-height: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-connection-detail-section h3 {
  margin: 0 0 7px 2px;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 16px;
  font-weight: 600;
}

.zd-connection-raw-toggle {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-control);
  color: var(--zd-text-2);
  background: var(--zd-glass);
  font-size: 11.5px;
}

.zd-connection-raw-toggle span:last-child {
  color: var(--zd-cyan);
}

.zd-connection-raw {
  max-height: 240px;
  margin: -6px 0 0;
  padding: 12px;
  overflow: auto;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  color: var(--zd-text-2);
  background: var(--zd-inset);
  font-size: 10px;
  line-height: 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.zd-connection-detail-close {
  min-height: 46px;
  border-color: var(--zd-border);
  border-radius: var(--zinc-control);
  color: var(--zd-danger);
  background: var(--zd-glass);
}
</style>
