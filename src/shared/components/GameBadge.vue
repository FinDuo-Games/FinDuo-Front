<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { gameLabel, gameShort } from '@/domain/games'

/** Capa do jogo (public/games/<id>.jpg) num quadrado; sem capa, a sigla no quadrado roxo. Com `name`, mostra o nome ao lado. */
const props = withDefaults(defineProps<{ game: string; name?: boolean; size?: 'sm' | 'md' }>(), { size: 'md' })
const label = computed(() => gameLabel(props.game))
const cover = computed(() => `/games/${props.game}.jpg`)
const noCover = ref(props.game.startsWith('custom:'))
watch(() => props.game, (g) => (noCover.value = g.startsWith('custom:')))
</script>

<template>
  <span class="game" :class="`game--${size}`">
    <span class="code" :aria-hidden="name ? 'true' : undefined" :title="label">
      <img v-if="!noCover" :src="cover" alt="" loading="lazy" decoding="async" draggable="false" @error="noCover = true" />
      <template v-else>{{ gameShort(game) }}</template>
    </span>
    <span v-if="name" class="name">{{ label }}</span>
    <span v-else class="visually-hidden">{{ label }}</span>
  </span>
</template>

<style scoped>
.game { display: inline-flex; align-items: center; gap: var(--space-xs); min-width: 0; }
.code {
  flex: none; display: grid; place-items: center;
  border-radius: var(--radius-sm); background: color-mix(in srgb, var(--color-brand) 22%, var(--color-surface-2));
  color: var(--color-brand-2); font-weight: 800; letter-spacing: 0.02em; overflow: hidden;
}
.code { position: relative; }
/* a capa não define o tamanho do quadrado: fica por cima, recortada */
.code img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.game--sm .code:has(img) { width: 1.5rem; min-width: 1.5rem; padding: 0; }
.game--md .code { width: 2.5rem; min-width: 2.5rem; height: 2.5rem; padding: 0 4px; font-size: var(--text-xs); }
.game--sm .code { min-width: 1.75rem; height: 1.5rem; padding: 0 4px; font-size: 0.625rem; border-radius: 7px; }
.name { font-weight: 600; font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
