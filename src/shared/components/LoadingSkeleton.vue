<script setup lang="ts">
/** Esqueleto de carregamento: linhas de lista ou cartões. */
withDefaults(defineProps<{ rows?: number; variant?: 'list' | 'card' }>(), { rows: 3, variant: 'list' })
</script>

<template>
  <div class="sk" :class="`sk--${variant}`" aria-busy="true" aria-label="Carregando">
    <div v-for="i in rows" :key="i" class="sk-item">
      <template v-if="variant === 'list'">
        <span class="skeleton sk-avatar" />
        <span class="sk-lines"><span class="skeleton sk-line" /><span class="skeleton sk-line sk-line--short" /></span>
      </template>
      <template v-else>
        <span class="skeleton sk-cover" />
        <span class="skeleton sk-line" />
        <span class="skeleton sk-line sk-line--short" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.sk { display: grid; gap: var(--space-md); }
.sk-item { display: flex; align-items: center; gap: var(--space-sm); }
.sk--card .sk-item { display: grid; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.sk-avatar { width: 48px; height: 48px; border-radius: 50%; flex: none; }
.sk-lines { flex: 1; display: grid; gap: 8px; }
.sk-line { height: 12px; border-radius: 6px; width: 70%; }
.sk-line--short { width: 40%; }
.sk-cover { height: 5rem; border-radius: var(--radius-md); }
</style>
