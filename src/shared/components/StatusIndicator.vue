<script setup lang="ts">
import type { Presence } from '@/domain/types'

const LABEL: Record<Presence, string> = {
  online: 'Online',
  procurando: 'Procurando jogadores',
  'em-partida': 'Em partida',
  indisponivel: 'Indisponível',
  ausente: 'Ausente',
}

/** Bolinha de status (com rótulo opcional). Procurando pulsa, a não ser que o sistema peça menos movimento. */
withDefaults(defineProps<{ status: Presence; label?: boolean; size?: number }>(), { size: 10 })
</script>

<template>
  <span class="status" :class="`status--${status}`" :title="LABEL[status]">
    <span class="dot" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true" />
    <span v-if="label" class="status-label">{{ LABEL[status] }}</span>
    <span v-else class="visually-hidden">{{ LABEL[status] }}</span>
  </span>
</template>

<style scoped>
.status { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-xs); font-weight: 600; color: var(--c); }
.dot { flex: none; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 2px var(--ring, var(--color-bg)); }
.status--online { --c: var(--status-online); }
.status--procurando { --c: var(--status-procurando); }
.status--em-partida { --c: var(--status-em-partida); }
.status--indisponivel { --c: var(--status-indisponivel); }
.status--ausente { --c: var(--status-ausente); }
.status--procurando .dot { animation: ping 1.6s ease-out infinite; }
@keyframes ping {
  0% { box-shadow: 0 0 0 2px var(--ring, var(--color-bg)), 0 0 0 2px color-mix(in srgb, var(--c) 60%, transparent); }
  100% { box-shadow: 0 0 0 2px var(--ring, var(--color-bg)), 0 0 0 9px transparent; }
}
.status-label { color: var(--color-text-2); }
</style>
