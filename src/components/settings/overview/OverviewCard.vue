<template>
  <section
    class="zd-dashboard-overview flex min-w-0 flex-col gap-3"
    :aria-label="$t('overview')"
  >
    <ChartsCard class="zd-glass zd-card" />
    <NetworkCard class="zd-glass zd-card wrap-anywhere" />
  </section>
</template>

<script setup lang="ts">
import ChartsCard from '@/components/overview/ChartsCard.vue'
import NetworkCard from '@/components/overview/NetworkCard.vue'
</script>

<style scoped>
/* The shared sparkline canvas includes its own series colors. */
.zd-dashboard-overview :deep(.charts-card canvas) {
  filter: grayscale(1);
}
</style>
