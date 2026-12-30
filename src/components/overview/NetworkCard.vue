<template>
  <div class="base-container w-full p-4">
    <div class="grid grid-cols-1 gap-3">
      <ConnectionStatus />
      <IPCheck />
    </div>
  </div>
</template>

<script setup lang="ts">
import ConnectionStatus from '@/components/overview/ConnectionStatus.vue'
import IPCheck from '@/components/overview/IPCheck.vue'
</script>
