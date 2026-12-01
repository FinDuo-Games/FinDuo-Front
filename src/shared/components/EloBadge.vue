<script setup lang="ts">
import { computed } from 'vue'
import { gameById, rankIndex } from '@/domain/games'

/** Elo em pílula; a cor esquenta conforme sobe na escada do jogo. */
const props = defineProps<{ rank?: string; game?: string }>()
const tier = computed(() => {
  const g = props.game ? gameById(props.game) : undefined
  const i = props.game ? rankIndex(props.game, props.rank) : -1
  if (!g || i < 0) return 0
  return Math.min(3, Math.floor((i / Math.max(1, g.ranks.length - 1)) * 4))
})
</script>

<template>
  <span v-if="rank" class="elo" :class="`elo--${tier}`">{{ rank }}</span>
</template>

<style scoped>
.elo { flex: none; display: inline-flex; align-items: center; padding: 2px 9px; border-radius: var(--radius-full); font-size: var(--text-xs); font-weight: 700; white-space: nowrap; }
.elo { border: 1px solid var(--c); background: color-mix(in srgb, var(--c) 50%, transparent); }
.elo--0 { --c: var(--color-line-strong); color: var(--color-text-2); }
.elo--1 { --c: #0ea5e9; color: #e0f2fe; }
.elo--2 { --c: var(--color-brand-2); color: #ede9fe; }
.elo--3 { --c: #c026d3; color: #fae8ff; }
</style>
