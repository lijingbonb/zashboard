<script setup lang="ts">
import MobileCopyButton from '@/components/mobile-app/MobileCopyButton.vue'
import MobileSheet from '@/components/mobile-app/MobileSheet.vue'
import { computed } from 'vue'

const props = defineProps<{
  name: string | null
}>()

const open = defineModel<boolean>('open', { default: false })
const fullName = computed(() => props.name ?? '')
</script>

<template>
  <MobileSheet
    v-model:open="open"
    title="完整节点名称"
    description="长名称可在此完整查看与复制"
  >
    <div class="zd-node-name-sheet">
      <p class="zd-node-name-full">{{ fullName }}</p>
      <MobileCopyButton
        block
        :text="fullName"
        label="复制节点名称"
        copied-label="节点名称已复制"
      />
    </div>
  </MobileSheet>
</template>

<style scoped>
.zd-node-name-sheet {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zd-node-name-full {
  margin: 0;
  padding: 13px 14px;
  border: 1px solid var(--zd-divider);
  border-radius: var(--zinc-radius);
  color: var(--zd-text);
  background: var(--zd-inset);
  font-size: 14px;
  line-height: 21px;
  font-weight: 620;
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
}
</style>
