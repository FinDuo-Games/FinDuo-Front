<script setup lang="ts">
import { computed } from 'vue'
import { compatLevel } from '@/domain/compatibility'

/** Nota de compatibilidade (0–100) com cor pela faixa. */
const props = withDefaults(defineProps<{ score: number; glass?: boolean; compact?: boolean }>(), {})
const level = computed(() => compatLevel(props.score))
</script>

<template>
  <span class="compat" :class="[`compat--${level.tone}`, { 'compat--glass': glass }]" :title="level.label">
    <span class="num">{{ score }}%</span>
    <span v-if="!compact" class="lbl">compatível</span>
    <span class="visually-hidden">{{ level.label }}</span>
  </span>
</template>

<style scoped>
.compat { flex: none; display: inline-flex; align-items: baseline; gap: 4px; padding: 3px 10px; border-radius: var(--radius-full); font-size: var(--text-xs); font-weight: 600; white-space: nowrap; }
.num { font-weight: 800; font-variant-numeric: tabular-nums; }
.compat { border: 1px solid var(--c); background: color-mix(in srgb, var(--c) 50%, transparent); }
.compat--alta { --c: var(--color-like); color: #dcfce7; }
.compat--boa { --c: var(--color-brand-2); color: #ede9fe; }
.compat--media { --c: var(--color-warn); color: #fef3c7; }
.compat--baixa { --c: var(--color-line-strong); color: var(--color-text-2); }
.compat--glass { backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
</style>
