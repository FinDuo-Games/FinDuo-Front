<script setup lang="ts">
import type { Component } from 'vue'

/** Estado vazio: ícone, título, texto e ações (slot). */
defineProps<{ icon?: Component; title: string; text?: string; compact?: boolean }>()
</script>

<template>
  <div class="empty-state" :class="{ 'empty-state--compact': compact }">
    <span v-if="icon" class="state-icon"><component :is="icon" :size="compact ? 22 : 28" aria-hidden="true" /></span>
    <h2 class="empty-title">{{ title }}</h2>
    <p v-if="text" class="empty-text">{{ text }}</p>
    <div v-if="$slots.default" class="empty-actions"><slot /></div>
  </div>
</template>

<style scoped>
.empty-state { display: grid; gap: var(--space-xs); justify-items: center; text-align: center; padding: var(--space-2xl) var(--space-lg); }
.empty-state--compact { padding: var(--space-lg) var(--space-md); border-radius: var(--radius-lg); border: 1.5px dashed var(--color-line-strong); }
.empty-state--compact .state-icon { width: 3rem; height: 3rem; margin-bottom: 0; }
.empty-title { font-size: var(--text-lg); }
.empty-state--compact .empty-title { font-size: var(--text-md); }
.empty-text { color: var(--color-muted); max-width: 34ch; font-size: var(--text-sm); }
.empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-xs); margin-top: var(--space-xs); }
</style>
