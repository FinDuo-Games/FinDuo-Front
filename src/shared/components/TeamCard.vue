<script setup lang="ts">
import { computed } from 'vue'
import { Users } from 'lucide-vue-next'
import TeamLogo from '@/shared/components/TeamLogo.vue'
import EloBadge from '@/shared/components/EloBadge.vue'
import { gameLabel } from '@/domain/games'
import type { Team } from '@/domain/types'
import { teamAverageRank } from '@/services/teams.service'

/** Cartão de time: logo, nome, tag, jogo, elo médio e vagas abertas. */
const props = defineProps<{ team: Team; status?: string }>()
const avg = computed(() => teamAverageRank(props.team))
const open = computed(() => props.team.vacancies.filter((v) => v.open).length)
</script>

<template>
  <RouterLink :to="`/times/${team.id}`" class="tc">
    <TeamLogo :team="team" :size="52" />
    <div class="item-main">
      <p class="item-title">{{ team.name }} <span class="tc-tag">[{{ team.tag }}]</span></p>
      <p class="item-meta"><Users :size="13" aria-hidden="true" /> {{ team.members.length }} · {{ gameLabel(team.game) }}</p>
      <div class="row-wrap">
        <EloBadge v-if="avg" :rank="`média ${avg}`" :game="team.game" />
        <span v-if="open" class="tc-open">{{ open }} {{ open === 1 ? 'vaga aberta' : 'vagas abertas' }}</span>
        <span v-if="status" class="tc-status">{{ status }}</span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
.tc { display: flex; gap: var(--space-sm); align-items: center; padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); border: 1px solid var(--color-line); color: var(--color-text); text-decoration: none; }
.tc:hover { border-color: var(--color-line-strong); }
.tc-tag { color: var(--color-muted); font-weight: 700; font-size: var(--text-sm); }
.item-meta { display: flex; align-items: center; gap: 5px; }
.tc-open { font-size: var(--text-xs); font-weight: 700; color: #86efac; }
.tc-status { margin-left: auto; font-size: var(--text-xs); font-weight: 700; color: var(--color-brand-2); }
</style>
