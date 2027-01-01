<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'

defineProps<{ position: number; expanded: boolean }>()
defineEmits<{ toggleExpanded: [] }>()
</script>

<template>
  <article class="zd-mobile-card zd-rule-strip">
    <button
      type="button"
      class="zd-rule-strip-body"
      :aria-expanded="expanded"
      @click="$emit('toggleExpanded')"
    >
      <span class="zd-rule-strip-line">
        <slot name="main" />
      </span>
      <span class="zd-rule-strip-line zd-rule-strip-meta">
        <span class="zd-rule-index zd-mobile-numeric">#{{ position }}</span>
        <slot name="meta" />
      </span>
      <ChevronDown
        class="zd-rule-strip-chevron"
        aria-hidden="true"
      />
    </button>
    <slot />
  </article>
</template>

<style scoped>
.zd-mobile-card.zd-rule-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--zinc-radius);
}

.zd-rule-strip-body {
  display: grid;
  min-width: 0;
  min-height: 44px;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) 14px;
  align-content: center;
  gap: 3px 4px;
  padding: 0;
  color: var(--zd-text);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 600;
  text-align: left;
}

.zd-rule-strip-line {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}

.zd-rule-strip-meta {
  color: var(--zd-text-2);
  font-size: 10.5px;
  line-height: 15px;
}

.zd-rule-index {
  flex: none;
  color: var(--zd-text-3);
}

.zd-rule-strip-chevron {
  width: 14px;
  height: 14px;
  grid-area: 1 / 2 / 3 / 3;
  align-self: center;
  color: var(--zd-text-3);
}

.zd-rule-strip-body[aria-expanded='false'] .zd-rule-strip-line > :slotted(span) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zd-rule-strip-body[aria-expanded='true'] .zd-rule-strip-line {
  flex-wrap: wrap;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.zd-rule-strip-body[aria-expanded='true'] .zd-rule-strip-line > :slotted(span) {
  max-width: 100%;
}

.zd-rule-strip-body[aria-expanded='true'] .zd-rule-strip-chevron {
  transform: rotate(180deg);
}

.zd-rule-strip :slotted(.zd-rule-update) {
  width: 44px;
  height: 44px;
  flex: none;
  flex-direction: column;
  gap: 2px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--zinc-control);
  color: var(--zd-text);
  background: transparent;
  font-size: 10px;
  line-height: 14px;
}
</style>
