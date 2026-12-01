<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Crown, History, Mic, Pencil, Plus, Shield, ShieldQuestion, UserCheck, Users } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import Sheet from '@/shared/components/Sheet.vue'
import ReportSheet from '@/shared/components/ReportSheet.vue'
import Toggle from '@/shared/components/Toggle.vue'
import Avatar from '@/shared/components/Avatar.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import EloBadge from '@/shared/components/EloBadge.vue'
import TeamLogo from '@/shared/components/TeamLogo.vue'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import { gameById, rankRangeLabel } from '@/domain/games'
import { dayLabel } from '@/domain/time'
import { ME, type Vacancy } from '@/domain/types'
import { useTeams } from '@/stores/social'
import { useFinduo } from '@/stores/finduo'
import { rankIn } from '@/services/teams.service'
import { nameOf, photoOf, presenceOf } from '@/services/users.service'
import { confirmAction, feedback, simulatedLoad } from '@/shared/composables/feedback'

type Tab = 'elenco' | 'vagas' | 'historico' | 'gestao'

const props = defineProps<{ id: string }>()
const teams = useTeams()
const finduo = useFinduo()
const route = useRoute()
const router = useRouter()

const team = computed(() => teams.get(props.id))
const game = computed(() => (team.value ? gameById(team.value.game) : undefined))
const admin = computed(() => !!team.value && teams.isAdmin(team.value, ME))
const captain = computed(() => team.value?.captainId === ME)
const member = computed(() => !!team.value && teams.isMember(team.value, ME))
const avg = computed(() => (team.value ? teams.averageRank(team.value) : undefined))

const TABS = computed<{ id: Tab; label: string }[]>(() => [
  { id: 'elenco', label: 'Elenco' },
  { id: 'vagas', label: 'Vagas' },
  { id: 'historico', label: 'Histórico' },
  ...(admin.value ? [{ id: 'gestao' as Tab, label: 'Gestão' }] : []),
])
const tab = computed<Tab>(() => (TABS.value.some((t) => t.id === route.query.aba) ? (route.query.aba as Tab) : 'elenco'))
const setTab = (id: Tab) => router.replace({ query: { ...route.query, aba: id === 'elenco' ? undefined : id } })

const pending = computed(() => (team.value ? teams.pendingFor(team.value.id) : []))
const myApp = computed(() => (team.value ? teams.myApplicationTo(team.value.id) : undefined))
const record = computed(() => {
  const h = team.value?.history ?? []
  return { v: h.filter((m) => m.result === 'vitoria').length, d: h.filter((m) => m.result === 'derrota').length, e: h.filter((m) => m.result === 'empate').length }
})
const RESULT = { vitoria: 'Vitória', derrota: 'Derrota', empate: 'Empate' } as const
const history = computed(() => [...(team.value?.history ?? [])].sort((a, b) => b.date.localeCompare(a.date)))

/* candidatura */
const applyTo = ref<Vacancy | null>(null)
const message = ref('')
const blocker = computed(() => (team.value && applyTo.value ? teams.applyBlocker(team.value, applyTo.value) : null))
function openApply(v: Vacancy) { message.value = ''; applyTo.value = v }
function sendApply() {
  if (!team.value || !applyTo.value) return
  if (feedback(teams.apply(team.value.id, applyTo.value.id, message.value), 'Candidatura enviada!')) applyTo.value = null
}

/* abrir vaga */
const vacOpen = ref(false)
const plusOpen = ref(false)
const vac = ref({ role: '', rankMin: '', description: '', featured: false })
function openVacancy() {
  vac.value = { role: game.value?.roles[0] ?? '', rankMin: '', description: '', featured: false }
  vacOpen.value = true
}
function setFeatured(v: boolean) {
  if (v && !finduo.isPlus) { plusOpen.value = true; return }
  vac.value.featured = v
}
function submitVacancy() {
  if (!team.value) return
  const { role, rankMin, description, featured } = vac.value
  if (feedback(teams.postVacancy(team.value.id, { role, rankMin: rankMin || undefined, description, featured }, finduo.isPlus), 'Vaga aberta!')) vacOpen.value = false
}

/* ações */
const reportOpen = ref(false)
async function accept(id: string, yes: boolean) {
  feedback(teams.respond(id, yes), yes ? 'Jogador aceito no time.' : 'Candidatura recusada.')
}
async function makeCaptain(userId: string) {
  if (!team.value) return
  if (await confirmAction({ title: 'Passar a braçadeira?', body: `${nameOf(userId)} vira o capitão e você segue como admin.`, confirm: 'Passar' }))
    feedback(teams.transferCaptain(team.value.id, userId), 'Braçadeira passada.')
}
async function remove(userId: string) {
  if (!team.value) return
  if (await confirmAction({ title: `Remover ${nameOf(userId)}?`, body: 'A pessoa sai do elenco na hora.', confirm: 'Remover', danger: true }))
    feedback(teams.removeMember(team.value.id, userId), 'Membro removido.')
}
async function leave() {
  if (!team.value) return
  if (await confirmAction({ title: `Sair do ${team.value.name}?`, body: 'Pra voltar, vai precisar se candidatar de novo.', confirm: 'Sair', danger: true }))
    if (feedback(teams.leave(team.value.id), 'Você saiu do time.')) router.push('/times')
}
async function dissolve() {
  if (!team.value) return
  if (await confirmAction({ title: 'Desfazer o time?', body: 'Elenco, vagas e candidaturas somem. Não dá pra desfazer.', confirm: 'Desfazer time', danger: true }))
    if (feedback(teams.dissolve(team.value.id), 'Time desfeito.')) router.push('/times')
}

const load = simulatedLoad()
</script>

<template>
  <AppHeader :title="team?.name ?? 'Time'" back="/times" />

  <main v-if="load.loading" class="page"><LoadingSkeleton variant="detail" :rows="3" /></main>
  <main v-else class="page">
    <EmptyState v-if="!team" :icon="ShieldQuestion" title="Time não encontrado" text="Ele pode ter sido desfeito ou o link está errado.">
      <RouterLink to="/times" class="btn">Ver times</RouterLink>
    </EmptyState>

    <template v-else>
      <section class="panel panel--brand hero" aria-label="Sobre o time">
        <div class="hero-top">
          <TeamLogo :team="team" :size="72" />
          <div class="item-main">
            <h1 class="hero-name">{{ team.name }} <span class="muted">[{{ team.tag }}]</span></h1>
            <div class="row-wrap">
              <GameBadge :game="team.game" name />
              <span v-if="team.demo" class="demo-tag">demo</span>
            </div>
            <p class="small muted">Capitão: <RouterLink :to="team.captainId === ME ? '/perfil' : `/jogador/${team.captainId}`">{{ nameOf(team.captainId) }}</RouterLink></p>
          </div>
        </div>
        <div class="row-wrap">
          <EloBadge v-if="avg" :rank="`média ${avg}`" :game="team.game" />
          <span class="tag"><Users :size="12" aria-hidden="true" /> {{ team.members.length }} {{ team.members.length === 1 ? 'membro' : 'membros' }}</span>
        </div>
        <p>{{ team.description }}</p>
        <p class="small muted">
          Requisitos: {{ rankRangeLabel(team.requirements.rankMin) }}<template v-if="team.requirements.mic"> · <Mic :size="12" aria-hidden="true" /> microfone</template><template v-if="team.requirements.text"> · {{ team.requirements.text }}</template>
        </p>
        <p v-if="myApp" class="notice small">Candidatura pendente<span v-if="myApp.simulated"> (simulação)</span>.</p>
      </section>

      <div class="seg" role="group" aria-label="Seções do time">
        <button v-for="t in TABS" :key="t.id" type="button" :aria-pressed="tab === t.id" @click="setTab(t.id)">
          {{ t.label }}<span v-if="t.id === 'gestao' && pending.length" class="count-badge">{{ pending.length }}</span>
        </button>
      </div>

      <!-- Elenco -->
      <section v-if="tab === 'elenco'" class="section">
        <h2 class="section-title">Elenco</h2>
        <ul class="item-list">
          <li v-for="m in team.members" :key="m.userId" class="item">
            <span class="av"><Avatar :name="nameOf(m.userId)" :photo="photoOf(m.userId)" :size="44" /><StatusIndicator class="av-dot" :status="presenceOf(m.userId)" /></span>
            <div class="item-main">
              <p class="item-title"><RouterLink :to="m.userId === ME ? '/perfil' : `/jogador/${m.userId}`">{{ nameOf(m.userId) }}</RouterLink></p>
              <p class="item-meta">{{ m.position }}</p>
            </div>
            <div class="item-actions">
              <EloBadge :rank="rankIn(team.game, m.userId)" :game="team.game" />
              <span v-if="m.userId === team.captainId" class="tag"><Crown :size="11" aria-hidden="true" /> Capitão</span>
              <span v-else-if="team.admins.includes(m.userId)" class="tag">Admin</span>
            </div>
          </li>
        </ul>
        <div class="row-wrap">
          <button v-if="member && !captain" class="btn btn--ghost btn--danger btn--sm" @click="leave">Sair do time</button>
          <button v-if="!member" class="btn btn--ghost btn--sm" @click="reportOpen = true">Denunciar time</button>
        </div>
      </section>

      <!-- Vagas -->
      <section v-else-if="tab === 'vagas'" class="section">
        <h2 class="section-title">Vagas</h2>
        <ul v-if="team.vacancies.length" class="item-list">
          <li v-for="v in team.vacancies" :key="v.id" class="item vac" :class="{ 'is-closed': !v.open }">
            <div class="item-main">
              <p class="item-title">{{ v.role }} <span v-if="v.featured" class="tag">Destaque</span> <span v-if="!v.open" class="tag">Fechada</span></p>
              <p class="item-meta">Elo mín. {{ v.rankMin ?? 'sem mínimo' }}</p>
              <p class="small muted">{{ v.description }}</p>
            </div>
            <div v-if="v.open && !member" class="item-actions">
              <button v-if="myApp" class="btn btn--ghost btn--sm" @click="feedback(teams.cancelApplication(myApp.id), 'Candidatura cancelada.')">Cancelar candidatura</button>
              <button v-else class="btn btn--sm" @click="openApply(v)">Candidatar</button>
            </div>
          </li>
        </ul>
        <EmptyState v-else compact :icon="Users" title="Sem vagas" text="Esse time não abriu vagas ainda." />
      </section>

      <!-- Histórico -->
      <section v-else-if="tab === 'historico'" class="section">
        <h2 class="section-title">Histórico</h2>
        <template v-if="history.length">
          <p class="panel record"><span class="win">{{ record.v }}V</span> · <span class="loss">{{ record.d }}D</span> · <span>{{ record.e }}E</span></p>
          <ul class="item-list">
            <li v-for="m in history" :key="m.id" class="item">
              <div class="item-main">
                <p class="item-title">vs {{ m.opponent }} <span v-if="m.demo" class="demo-tag">demo</span></p>
                <p class="item-meta">{{ dayLabel(m.date) }}<template v-if="m.event"> · {{ m.event }}</template></p>
              </div>
              <div class="item-actions">
                <span class="res" :class="`res--${m.result}`">{{ RESULT[m.result] }} {{ m.score }}</span>
              </div>
            </li>
          </ul>
        </template>
        <EmptyState v-else compact :icon="History" title="Sem partidas ainda" text="Os resultados do time aparecem aqui." />
      </section>

      <!-- Gestão -->
      <template v-else-if="tab === 'gestao' && admin">
        <section class="section">
          <h2 class="section-title">Candidaturas <span v-if="pending.length" class="count-badge">{{ pending.length }}</span></h2>
          <ul v-if="pending.length" class="item-list">
            <li v-for="a in pending" :key="a.id" class="item">
              <Avatar :name="nameOf(a.userId)" :photo="photoOf(a.userId)" :size="44" />
              <div class="item-main">
                <p class="item-title"><RouterLink :to="`/jogador/${a.userId}`">{{ nameOf(a.userId) }}</RouterLink> <span v-if="a.simulated" class="tag">simulação</span></p>
                <p class="item-meta">{{ team.vacancies.find((v) => v.id === a.vacancyId)?.role ?? 'Candidatura geral' }}</p>
                <p v-if="a.message" class="small muted">{{ a.message }}</p>
              </div>
              <div class="item-actions">
                <button class="btn btn--ghost btn--sm" @click="accept(a.id, false)">Recusar</button>
                <button class="btn btn--sm" @click="accept(a.id, true)"><UserCheck :size="14" aria-hidden="true" /> Aceitar</button>
              </div>
            </li>
          </ul>
          <EmptyState v-else compact :icon="UserCheck" title="Nenhuma candidatura" text="Abra uma vaga pra receber candidatos." />
        </section>

        <section class="section">
          <div class="section-head">
            <h2 class="section-title">Vagas</h2>
            <button class="btn btn--sm" @click="openVacancy"><Plus :size="14" aria-hidden="true" /> Abrir vaga</button>
          </div>
          <ul v-if="team.vacancies.length" class="item-list">
            <li v-for="v in team.vacancies" :key="v.id" class="item vac" :class="{ 'is-closed': !v.open }">
              <div class="item-main">
                <p class="item-title">{{ v.role }} <span v-if="v.featured" class="tag">Destaque</span></p>
                <p class="item-meta">Elo mín. {{ v.rankMin ?? 'sem mínimo' }} · {{ v.open ? 'aberta' : 'fechada' }}</p>
              </div>
              <div class="item-actions">
                <button class="btn btn--ghost btn--sm" @click="feedback(teams.setVacancyOpen(team.id, v.id, !v.open), v.open ? 'Vaga fechada.' : 'Vaga reaberta.')">{{ v.open ? 'Fechar' : 'Reabrir' }}</button>
              </div>
            </li>
          </ul>
          <p v-else class="muted small">Nenhuma vaga criada.</p>
        </section>

        <section class="section">
          <h2 class="section-title">Membros</h2>
          <ul class="item-list">
            <li v-for="m in team.members" :key="m.userId" class="item manage">
              <div class="manage-top">
                <Avatar :name="nameOf(m.userId)" :photo="photoOf(m.userId)" :size="40" />
                <div class="item-main">
                  <p class="item-title">{{ nameOf(m.userId) }} <span v-if="m.userId === team.captainId" class="tag">Capitão</span><span v-else-if="team.admins.includes(m.userId)" class="tag">Admin</span></p>
                </div>
              </div>
              <label class="field">
                <span>Posição</span>
                <select class="input" :value="m.position" @change="feedback(teams.setPosition(team.id, m.userId, ($event.target as HTMLSelectElement).value), 'Posição atualizada.')">
                  <option v-for="r in new Set([...(game?.roles ?? []), m.position])" :key="r" :value="r">{{ r }}</option>
                </select>
              </label>
              <template v-if="m.userId !== team.captainId">
                <Toggle
                  v-if="captain" :model-value="team.admins.includes(m.userId)" label="Admin"
                  @update:model-value="(v: boolean) => feedback(teams.setAdmin(team!.id, m.userId, v), v ? 'Virou admin.' : 'Não é mais admin.')"
                />
                <div class="row-wrap">
                  <button v-if="captain" class="btn btn--ghost btn--sm" @click="makeCaptain(m.userId)"><Crown :size="14" aria-hidden="true" /> Passar braçadeira</button>
                  <button class="btn btn--ghost btn--danger btn--sm" @click="remove(m.userId)">Remover</button>
                </div>
              </template>
            </li>
          </ul>
        </section>

        <section class="section">
          <h2 class="section-title">Time</h2>
          <div class="row-wrap">
            <RouterLink :to="`/times/${team.id}/editar`" class="btn btn--ghost btn--sm"><Pencil :size="14" aria-hidden="true" /> Editar time</RouterLink>
            <button v-if="captain" class="btn btn--danger btn--sm" @click="dissolve"><Shield :size="14" aria-hidden="true" /> Desfazer time</button>
            <button v-else class="btn btn--ghost btn--danger btn--sm" @click="leave">Sair do time</button>
          </div>
        </section>
      </template>
    </template>
  </main>

  <Sheet :open="!!applyTo" :title="team ? `Candidatar em ${team.name}` : ''" :subtitle="applyTo?.role" @close="applyTo = null">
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

  <Sheet :open="vacOpen" title="Abrir vaga" :subtitle="team?.name" @close="vacOpen = false">
    <form class="form" @submit.prevent="submitVacancy">
      <label class="field">
        <span>Posição</span>
        <select v-model="vac.role" class="input">
          <option v-for="r in game?.roles ?? []" :key="r" :value="r">{{ r }}</option>
        </select>
      </label>
      <label class="field">
        <span>Elo mínimo</span>
        <select v-model="vac.rankMin" class="input">
          <option value="">Sem mínimo</option>
          <option v-for="r in game?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
        </select>
      </label>
      <label class="field">
        <span>Descrição</span>
        <textarea v-model="vac.description" class="input" rows="3" maxlength="200" placeholder="O que você procura nessa vaga?" />
      </label>
      <Toggle :model-value="vac.featured" label="Vaga em destaque" description="Aparece primeiro no mural de vagas." @update:model-value="setFeatured" />
      <span v-if="!finduo.isPlus" class="plus-tag">Plus</span>
      <button class="btn btn--block" type="submit">Publicar vaga</button>
    </form>
  </Sheet>

  <PlusSheet :open="plusOpen" reason="Vaga em destaque aparece primeiro no mural de vagas." @close="plusOpen = false" />
  <ReportSheet v-if="team" :open="reportOpen" target="time" :target-id="team.id" :label="team.name" @close="reportOpen = false" />
</template>

<style scoped>
.hero { gap: var(--space-sm); }
.hero-top { display: flex; align-items: center; gap: var(--space-md); }
.hero-name { font-size: var(--text-lg, 1.25rem); margin: 0; overflow-wrap: anywhere; }
.av { position: relative; flex: none; display: inline-flex; }
.av-dot { position: absolute; right: -1px; bottom: -1px; }
.vac.is-closed { opacity: 0.55; }
.vac { align-items: flex-start; }
.record { font-weight: 700; text-align: center; display: block; }
.win { color: #22c55e; }
.loss { color: #f43f5e; }
.res { font-weight: 700; font-size: 0.8125rem; white-space: nowrap; }
.res--vitoria { color: #22c55e; }
.res--derrota { color: #f43f5e; }
.res--empate { color: var(--color-text-2); }
.manage { display: grid; gap: var(--space-xs); }
.manage-top { display: flex; align-items: center; gap: var(--space-sm); }
.item-list .item { flex-wrap: wrap; }
</style>
