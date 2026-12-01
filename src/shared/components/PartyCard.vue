<script setup lang="ts">
import { computed } from 'vue'
import { CalendarClock, Lock, Mic, Monitor, Users } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import { rankRangeLabel } from '@/domain/games'
import { STATUS_LABEL, freeSeats } from '@/domain/parties'
import { dayLabel, durationLabel } from '@/domain/time'
import { ME, type Party, type PartyStatus } from '@/domain/types'
import { nameOf, photoOf } from '@/services/users.service'

/** Cartão de partida: jogo, título, quando, requisitos, vagas e quem está. */
const props = defineProps<{ party: Party; status: PartyStatus; highlight?: string }>()
const free = computed(() => freeSeats(props.party))
const faces = computed(() => props.party.participants.slice(0, 5))
</script>

<template>
  <RouterLink :to="`/partidas/${party.id}`" class="party" :class="`party--${status}`">
    <div class="party-top">
      <GameBadge :game="party.game" />
      <div class="party-titles">
        <p class="party-mode">{{ party.mode }} <Lock v-if="party.visibility === 'privada'" :size="12" aria-label="Privada" /></p>
        <h3 class="party-title">{{ party.title }}</h3>
      </div>
      <span class="party-status" :class="`st--${status}`">{{ STATUS_LABEL[status] }}</span>
    </div>
    <ul class="party-facts">
      <li><CalendarClock :size="14" aria-hidden="true" /> {{ dayLabel(party.date) }}, {{ party.time }} · {{ durationLabel(party.durationMin) }}</li>
      <li><Users :size="14" aria-hidden="true" /> {{ rankRangeLabel(party.rankMin, party.rankMax) }}</li>
      <li><Monitor :size="14" aria-hidden="true" /> {{ party.platform }}</li>
      <li v-if="party.mic === 'obrigatorio'"><Mic :size="14" aria-hidden="true" /> Mic obrigatório</li>
    </ul>
    <div class="party-bottom">
      <span class="faces" :aria-label="`${party.participants.length} de ${party.size} jogadores`">
        <Avatar v-for="id in faces" :key="id" :name="nameOf(id)" :photo="photoOf(id)" :size="26" class="face" />
      </span>
      <span class="seats">{{ party.participants.length }}/{{ party.size }}<template v-if="free > 0 && (status === 'aberta')"> · {{ free }} {{ free === 1 ? 'vaga' : 'vagas' }}</template></span>
      <span v-if="highlight" class="hl">{{ highlight }}</span>
      <span v-else-if="party.hostId === ME" class="hl">Você organiza</span>
      <span v-if="party.demo" class="demo-tag">demo</span>
    </div>
  </RouterLink>
</template>

<style scoped>
.party { display: grid; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); border: 1px solid var(--color-line); color: var(--color-text); text-decoration: none; transition: border-color var(--dur-micro), transform var(--dur-micro) var(--ease-out); }
.party:hover { border-color: var(--color-line-strong); }
.party:active { transform: scale(0.99); }
.party--finalizada, .party--cancelada { opacity: 0.72; }
.party-top { display: flex; align-items: flex-start; gap: var(--space-sm); }
.party-titles { flex: 1; min-width: 0; }
.party-mode { display: flex; align-items: center; gap: 4px; color: var(--color-muted); font-size: var(--text-xs); font-weight: 600; }
.party-title { font-size: var(--text-md); overflow-wrap: anywhere; }
.party-status { flex: none; padding: 2px 8px; border-radius: var(--radius-full); font-size: 0.6875rem; font-weight: 700; }
.st--aberta { background: color-mix(in srgb, var(--color-like) 18%, transparent); color: #86efac; }
.st--completa { background: color-mix(in srgb, var(--color-warn) 18%, transparent); color: #fcd34d; }
.st--em-andamento { background: color-mix(in srgb, var(--color-brand-2) 26%, transparent); color: #ddd6fe; }
.st--finalizada, .st--cancelada { background: var(--color-surface-3); color: var(--color-muted); }
.party-facts { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px var(--space-md); color: var(--color-text-2); font-size: var(--text-xs); }
.party-facts li { display: inline-flex; align-items: center; gap: 5px; }
.party-bottom { display: flex; align-items: center; gap: var(--space-xs); flex-wrap: wrap; }
.faces { display: flex; }
.face { box-shadow: 0 0 0 2px var(--color-surface); }
.face + .face { margin-left: -8px; }
.seats { font-size: var(--text-xs); font-weight: 600; color: var(--color-text-2); }
.hl { margin-left: auto; font-size: var(--text-xs); font-weight: 700; color: var(--color-brand-2); }
</style>
