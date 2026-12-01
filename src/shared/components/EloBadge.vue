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
.elo--0 { background: var(--color-surface-3); color: var(--color-text-2); }
.elo--1 { background: color-mix(in srgb, #38bdf8 22%, transparent); color: #bae6fd; }
.elo--2 { background: color-mix(in srgb, var(--color-brand-2) 30%, transparent); color: #ddd6fe; }
.elo--3 { background: var(--gradient-brand); color: #fff; }
</style>
