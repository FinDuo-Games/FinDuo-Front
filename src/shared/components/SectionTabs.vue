<script setup lang="ts">
import { useRoute } from 'vue-router'

/** Subnavegação de uma aba (ex.: Partidas · Grupo · Agenda). Cada item é uma rota. */
defineProps<{ items: { to: string; label: string; name: string; badge?: number }[]; label: string }>()
const route = useRoute()
</script>

<template>
  <nav class="seg section-tabs" :aria-label="label">
    <RouterLink v-for="i in items" :key="i.to" :to="i.to" :aria-current="route.name === i.name ? 'page' : undefined">
      <span>{{ i.label }}<span v-if="i.badge" class="tab-badge">{{ i.badge }}</span></span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.section-tabs { margin: 0 var(--space-md) var(--space-xs); }
.tab-badge { display: inline-grid; place-items: center; min-width: 1.1rem; height: 1.1rem; margin-left: 5px; padding: 0 4px; border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: 0.625rem; font-weight: 800; vertical-align: 1px; }
</style>
