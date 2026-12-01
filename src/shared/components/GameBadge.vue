<script setup lang="ts">
import { computed } from 'vue'
import { gameLabel, gameShort } from '@/domain/games'

/** Sigla do jogo num quadrado roxo; com `name`, mostra o nome ao lado. */
const props = withDefaults(defineProps<{ game: string; name?: boolean; size?: 'sm' | 'md' }>(), { size: 'md' })
const label = computed(() => gameLabel(props.game))
</script>

<template>
  <span class="game" :class="`game--${size}`">
    <span class="code" :aria-hidden="name ? 'true' : undefined" :title="label">{{ gameShort(game) }}</span>
    <span v-if="name" class="name">{{ label }}</span>
    <span v-else class="visually-hidden">{{ label }}</span>
  </span>
</template>

<style scoped>
.game { display: inline-flex; align-items: center; gap: var(--space-xs); min-width: 0; }
.code {
  flex: none; display: grid; place-items: center;
  border-radius: var(--radius-sm); background: color-mix(in srgb, var(--color-brand) 22%, var(--color-surface-2));
  color: var(--color-brand-2); font-weight: 800; letter-spacing: 0.02em;
}
.game--md .code { min-width: 2.5rem; height: 2.5rem; padding: 0 4px; font-size: var(--text-xs); }
.game--sm .code { min-width: 1.75rem; height: 1.5rem; padding: 0 4px; font-size: 0.625rem; border-radius: 7px; }
.name { font-weight: 600; font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
