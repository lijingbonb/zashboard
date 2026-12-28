<script setup lang="ts">
import { Activity, Boxes, Network } from '@lucide/vue'

const props = defineProps<{
  groupCount: number
  nodeCount: number
  testedCount: number
}>()

const stats = [
  { key: 'groupCount', label: '策略组', icon: Boxes, tone: 'is-violet' },
  { key: 'nodeCount', label: '节点', icon: Network, tone: 'is-cyan' },
  { key: 'testedCount', label: '已测速', icon: Activity, tone: 'is-green' },
] as const
</script>

<template>
  <section class="zd-mobile-card zd-proxy-summary">
    <div class="zd-proxy-summary-head">
      <h2 class="zd-mobile-card-title">策略组总览</h2>
      <div
        class="zd-proxy-summary-legend"
        aria-hidden="true"
      >
        <span
          v-for="stat in stats"
          :key="stat.key"
          :class="stat.tone"
        >
          {{ stat.label }}
        </span>
      </div>
    </div>

    <div class="zd-proxy-summary-stats">
      <div
        v-for="stat in stats"
        :key="stat.key"
        class="zd-proxy-summary-stat"
        role="group"
        :aria-label="stat.label"
      >
        <span
          class="zd-proxy-summary-stat-icon"
          :class="stat.tone"
          aria-hidden="true"
        >
          <component
            :is="stat.icon"
            class="size-4"
          />
        </span>
        <strong>{{ props[stat.key] }}</strong>
      </div>
    </div>
  </section>
</template>

<style scoped>
.zd-proxy-summary {
  padding: 10px 12px;
  background:
    radial-gradient(circle at 92% 4%, rgba(102, 224, 255, 0.13), transparent 34%),
    var(--zd-glass-strong);
}

.zd-proxy-summary-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
}

.zd-proxy-summary-legend {
  display: flex;
  gap: 10px;
  color: var(--zd-text-2);
  font-size: 11px;
  line-height: 16px;
}

.zd-proxy-summary-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.zd-proxy-summary-legend span::before {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--stat-color);
  content: '';
}

.is-violet {
  --stat-color: var(--zd-violet);
}

.is-cyan {
  --stat-color: var(--zd-cyan);
}

.is-green {
  --stat-color: var(--zd-success);
}

.zd-proxy-summary-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
  margin-top: 8px;
}

.zd-proxy-summary-stat {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 5px 4px;
  border: 1px solid var(--zd-divider);
  border-radius: 12px;
  background: var(--zd-muted);
}

.zd-proxy-summary-stat-icon {
  display: grid;
  width: 24px;
  height: 24px;
  flex: none;
  place-items: center;
  border-radius: 8px;
  color: var(--stat-color);
  background: color-mix(in srgb, currentColor 10%, transparent);
}

.zd-proxy-summary-stat strong {
  color: var(--zd-text);
  font-size: 20px;
  line-height: 22px;
  font-weight: 560;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

@media (max-width: 360px) {
  .zd-proxy-summary {
    padding-inline: 10px;
  }

  .zd-proxy-summary-stats {
    gap: 6px;
  }

  .zd-proxy-summary-stat {
    gap: 4px;
  }

  .zd-proxy-summary-stat strong {
    font-size: 18px;
  }
}
</style>
