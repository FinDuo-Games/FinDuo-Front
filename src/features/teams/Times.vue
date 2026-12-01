<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Briefcase, Plus, Search, Shield, UsersRound } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import Sheet from '@/shared/components/Sheet.vue'
import TeamCard from '@/shared/components/TeamCard.vue'
import TeamLogo from '@/shared/components/TeamLogo.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import { SOCIAL_TABS } from '@/app/nav'
import { GAMES, gameLabel } from '@/domain/games'
import { ME, type Team, type Vacancy } from '@/domain/types'
import { useTeams } from '@/stores/social'
import { feedback, simulatedLoad } from '@/shared/composables/feedback'
import { cascade } from '@/shared/lib/motion'

type Tab = 'vagas' | 'times' | 'meus'
const TABS: { id: Tab; label: string }[] = [
  { id: 'vagas', label: 'Vagas' },
  { id: 'times', label: 'Times' },
  { id: 'meus', label: 'Meus times' },
]
const STATUS_LABEL = { pendente: 'Pendente', aceita: 'Aceita', recusada: 'Recusada', cancelada: 'Cancelada' } as const

const teams = useTeams()
const route = useRoute()
const router = useRouter()
const load = simulatedLoad()

const tab = computed<Tab>(() => (TABS.some((t) => t.id === route.query.aba) ? (route.query.aba as Tab) : 'vagas'))
const setTab = (id: Tab) => router.replace({ query: { ...route.query, aba: id === 'vagas' ? undefined : id } })

/* vagas */
const game = ref<string | undefined>()
const vacancies = computed(() => teams.openVacancies.filter((x) => !game.value || x.team.game === game.value))

/* diretório */
const query = ref('')
const directory = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? teams.all.filter((t) => t.name.toLowerCase().includes(q) || t.tag.toLowerCase().includes(q)) : teams.all
})

/* meus times */
const roleIn = (t: Team) => (t.captainId === ME ? 'Capitão' : t.admins.includes(ME) ? 'Admin' : 'Membro')
const myApps = computed(() => teams.myApplications())
const teamName = (id: string) => teams.get(id)?.name ?? 'Time desfeito'
const roleOf = (teamId: string, vacancyId?: string) => teams.get(teamId)?.vacancies.find((v) => v.id === vacancyId)?.role ?? 'Candidatura geral'

/* candidatura */
const target = ref<{ team: Team; vacancy: Vacancy } | null>(null)
const message = ref('')
const blocker = computed(() => (target.value ? teams.applyBlocker(target.value.team, target.value.vacancy) : null))
function openApply(team: Team, vacancy: Vacancy) { message.value = ''; target.value = { team, vacancy } }
function sendApply() {
  const t = target.value
  if (!t) return
  if (feedback(teams.apply(t.team.id, t.vacancy.id, message.value), 'Candidatura enviada!')) target.value = null
}

const listEl = ref<HTMLElement | null>(null)
watch([tab, () => load.loading], () => setTimeout(() => listEl.value && cascade(listEl.value.querySelectorAll('.cascade')), 0))
</script>

<template>
  <AppHeader title="Times">
    <RouterLink to="/times/novo" class="btn btn--sm"><Plus :size="16" aria-hidden="true" /> Criar time</RouterLink>
  </AppHeader>
  <SectionTabs label="Seção social" :items="SOCIAL_TABS" />

  <main class="page">
    <div class="seg" role="group" aria-label="Visões de times">
      <button v-for="t in TABS" :key="t.id" type="button" :aria-pressed="tab === t.id" @click="setTab(t.id)">{{ t.label }}</button>
    </div>

    <LoadingSkeleton v-if="load.loading" variant="card" :rows="3" />

    <template v-else>
      <!-- Vagas -->
      <template v-if="tab === 'vagas'">
        <div class="chips chips--scroll" role="group" aria-label="Filtrar por jogo">
          <button type="button" class="chip" :aria-pressed="!game" @click="game = undefined">Todos</button>
          <button v-for="g in GAMES" :key="g.id" type="button" class="chip" :aria-pressed="game === g.id" @click="game = g.id">{{ g.name }}</button>
        </div>
        <div v-if="vacancies.length" ref="listEl" class="list">
          <article v-for="{ team, vacancy } in vacancies" :key="vacancy.id" class="panel cascade">
            <div class="vac-head">
              <TeamLogo :team="team" :size="44" />
              <div class="item-main">
                <p class="item-title">{{ team.name }} <span class="muted">[{{ team.tag }}]</span> <span v-if="team.demo" class="demo-tag">demo</span></p>
                <p class="item-meta"><GameBadge :game="team.game" size="sm" /> {{ gameLabel(team.game) }}</p>
              </div>
              <span v-if="vacancy.featured" class="tag">Destaque</span>
            </div>
            <p class="strong">{{ vacancy.role }}<span v-if="vacancy.rankMin" class="muted small"> · Elo mín. {{ vacancy.rankMin }}</span></p>
            <p class="small muted">{{ vacancy.description }}</p>
            <p v-if="teams.myApplicationTo(team.id)" class="notice small">
              Candidatura pendente<span v-if="teams.myApplicationTo(team.id)?.simulated"> (simulação)</span>
            </p>
            <div class="item-actions">
              <RouterLink :to="`/times/${team.id}`" class="btn btn--ghost btn--sm">Ver time</RouterLink>
              <button
                v-if="teams.myApplicationTo(team.id)" class="btn btn--ghost btn--sm"
                @click="feedback(teams.cancelApplication(teams.myApplicationTo(team.id)!.id), 'Candidatura cancelada.')"
              >Cancelar candidatura</button>
              <button v-else class="btn btn--sm" @click="openApply(team, vacancy)">Candidatar</button>
            </div>
          </article>
        </div>
        <EmptyState v-else :icon="Briefcase" title="Nenhuma vaga aberta" :text="game ? 'Sem vagas nesse jogo agora. Tente outro ou veja todos.' : 'Quando um time abrir vaga, ela aparece aqui.'">
          <button v-if="game" class="btn btn--ghost" @click="game = undefined">Ver todos os jogos</button>
          <RouterLink to="/times/novo" class="btn">Criar meu time</RouterLink>
        </EmptyState>
      </template>

      <!-- Times -->
      <template v-else-if="tab === 'times'">
        <label class="field">
          <span class="visually-hidden">Buscar time</span>
          <span class="search"><Search :size="16" aria-hidden="true" /><input v-model="query" class="input" type="search" placeholder="Buscar por nome ou tag" aria-label="Buscar times" /></span>
        </label>
        <div v-if="directory.length" ref="listEl" class="list">
          <div v-for="t in directory" :key="t.id" class="cascade"><TeamCard :team="t" :status="teams.isMember(t, ME) ? roleIn(t) : undefined" /></div>
        </div>
        <EmptyState v-else :icon="Search" title="Nenhum time encontrado" text="Confira o nome ou crie o seu.">
          <button v-if="query" class="btn btn--ghost" @click="query = ''">Limpar busca</button>
          <RouterLink to="/times/novo" class="btn">Criar time</RouterLink>
        </EmptyState>
      </template>

      <!-- Meus times -->
      <template v-else>
        <div v-if="teams.mine.length" ref="listEl" class="list">
          <div v-for="t in teams.mine" :key="t.id" class="cascade"><TeamCard :team="t" :status="roleIn(t)" /></div>
        </div>
        <EmptyState v-else :icon="Shield" title="Você ainda não tem time" text="Candidate-se a uma vaga ou monte o seu time.">
          <button class="btn btn--ghost" @click="setTab('vagas')">Ver vagas</button>
          <RouterLink to="/times/novo" class="btn">Criar time</RouterLink>
        </EmptyState>

        <section class="section">
          <h2 class="section-title">Minhas candidaturas</h2>
          <ul v-if="myApps.length" class="item-list">
            <li v-for="a in myApps" :key="a.id" class="item">
              <div class="item-main">
                <p class="item-title">{{ teamName(a.teamId) }} <span v-if="a.simulated" class="tag">simulação</span></p>
                <p class="item-meta">{{ roleOf(a.teamId, a.vacancyId) }} · {{ STATUS_LABEL[a.status] }}</p>
              </div>
              <div class="item-actions">
                <button v-if="a.status === 'pendente'" class="btn btn--ghost btn--sm" @click="feedback(teams.cancelApplication(a.id), 'Candidatura cancelada.')">Cancelar</button>
              </div>
            </li>
          </ul>
          <EmptyState v-else compact :icon="UsersRound" title="Nenhuma candidatura" text="As vagas que você pedir aparecem aqui." />
        </section>
      </template>
    </template>
  </main>

  <Sheet :open="!!target" :title="target ? `Candidatar em ${target.team.name}` : ''" :subtitle="target?.vacancy.role" @close="target = null">
    <form class="form" @submit.prevent="sendApply">
      <p v-if="blocker" class="notice notice--warn small">{{ blocker }} Você ainda pode mandar, mas o time pode recusar.</p>
      <label class="field">
        <span>Mensagem (opcional)</span>
        <textarea v-model="message" class="input" rows="4" maxlength="300" placeholder="Fale rapidinho de você, seu horário e seu estilo." />
        <span class="hint">{{ message.length }}/300</span>
      </label>
      <button class="btn btn--block" type="submit">Enviar candidatura</button>
    </form>
  </Sheet>
</template>

<style scoped>
.list { display: grid; gap: var(--space-sm); }
.vac-head { display: flex; align-items: center; gap: var(--space-sm); }
.search { position: relative; display: block; }
.search svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--color-text-2); pointer-events: none; }
.search .input { padding-left: 2.25rem; }
</style>
