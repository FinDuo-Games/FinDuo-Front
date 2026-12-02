<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarClock as CalendarClockIcon, CalendarPlus, CalendarX2, Check, Inbox, History, SlidersHorizontal, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import PartyCard from '@/shared/components/PartyCard.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import Sheet from '@/shared/components/Sheet.vue'
import { PARTY_TABS } from '@/app/nav'
import { GAMES, PLATFORMS, SCHEDULES, gameById } from '@/domain/games'
import { usePartiesStore, type PartyFilters } from '@/stores/parties'
import { feedback, simulatedLoad } from '@/shared/composables/feedback'
import { cascade } from '@/shared/lib/motion'

type Tab = 'disponiveis' | 'proximas' | 'minhas' | 'convites' | 'historico'
const TABS: { id: Tab; label: string }[] = [
  { id: 'disponiveis', label: 'Disponíveis' },
  { id: 'proximas', label: 'Próximas' },
  { id: 'minhas', label: 'Minhas' },
  { id: 'convites', label: 'Convites' },
  { id: 'historico', label: 'Histórico' },
]

const parties = usePartiesStore()
const route = useRoute()
const router = useRouter()
const load = simulatedLoad()

const tab = computed<Tab>(() => (TABS.some((t) => t.id === route.query.aba) ? (route.query.aba as Tab) : 'disponiveis'))
const setTab = (id: Tab) => router.replace({ query: { ...route.query, aba: id === 'disponiveis' ? undefined : id } })
const counts = computed<Record<Tab, number>>(() => ({
  disponiveis: parties.available(filters.value).length,
  proximas: parties.upcoming.length,
  minhas: parties.mine.length,
  convites: parties.invites.length,
  historico: parties.history.length,
}))

/* filtros (rascunho na folha, aplicados ao confirmar) */
const filters = ref<PartyFilters>({})
const draft = ref<PartyFilters>({})
const filtersOpen = ref(false)
const active = computed(() => Object.values(filters.value).filter((v) => v !== undefined && v !== '').length)
const draftGame = computed(() => (draft.value.game ? gameById(draft.value.game) : undefined))
watch(() => draft.value.game, () => { draft.value.rank = undefined; draft.value.mode = undefined })
function openFilters() { draft.value = { ...filters.value }; filtersOpen.value = true }
function apply() { filters.value = { ...draft.value }; filtersOpen.value = false }

const list = computed(() => {
  if (tab.value === 'disponiveis') return parties.available(filters.value)
  if (tab.value === 'proximas') return parties.upcoming
  if (tab.value === 'minhas') return parties.mine
  if (tab.value === 'convites') return parties.invites
  return parties.history
})

const listEl = ref<HTMLElement | null>(null)
watch([tab, () => load.loading], () => setTimeout(() => listEl.value && cascade(listEl.value.querySelectorAll('.cascade')), 0))

const highlight = (id: string) => {
  const p = parties.get(id)!
  if (p.requests.includes('me')) return 'Pedido enviado'
  if (tab.value === 'minhas' && p.requests.length) return `${p.requests.length} ${p.requests.length === 1 ? 'pedido' : 'pedidos'}`
  return undefined
}
</script>

<template>
  <AppHeader title="Partidas">
    <RouterLink to="/partidas/nova" class="btn btn--sm"><CalendarPlus :size="16" aria-hidden="true" /> Criar</RouterLink>
  </AppHeader>
  <SectionTabs label="Seção de partidas" :items="PARTY_TABS" />

  <main class="page">
    <div class="chips chips--scroll" role="tablist" aria-label="Listas de partidas">
      <button
        v-for="t in TABS" :key="t.id" type="button" role="tab" class="chip" :aria-selected="tab === t.id" :aria-pressed="tab === t.id"
        @click="setTab(t.id)"
      >{{ t.label }}<span v-if="counts[t.id] && t.id !== 'disponiveis'" class="chip-count">{{ counts[t.id] }}</span></button>
    </div>

    <div v-if="tab === 'disponiveis'" class="filter-row">
      <p class="muted small">{{ counts.disponiveis }} {{ counts.disponiveis === 1 ? 'partida aberta' : 'partidas abertas' }}</p>
      <button class="btn btn--ghost btn--sm" @click="openFilters">
        <SlidersHorizontal :size="16" aria-hidden="true" /> Filtros<span v-if="active" class="count-badge">{{ active }}</span>
      </button>
    </div>

    <LoadingSkeleton v-if="load.loading" variant="card" :rows="3" />

    <template v-else>
      <section v-if="tab === 'proximas' && parties.requested.length" class="section">
        <h2 class="section-title">Aguardando resposta</h2>
        <div class="list">
          <div v-for="p in parties.requested" :key="p.id" class="cascade">
            <PartyCard :party="p" :status="parties.statusOf(p)" highlight="Pedido enviado" />
          </div>
        </div>
      </section>

      <div v-if="list.length" ref="listEl" class="list">
        <div v-for="p in list" :key="p.id" class="cascade">
          <PartyCard :party="p" :status="parties.statusOf(p)" :highlight="highlight(p.id)" />
          <div v-if="tab === 'convites'" class="invite-actions">
            <button class="btn btn--ghost btn--sm" @click="feedback(parties.declineInvite(p.id), 'Convite recusado.')"><X :size="16" aria-hidden="true" /> Recusar</button>
            <button class="btn btn--sm" @click="feedback(parties.acceptInvite(p.id), 'Você entrou na partida!')"><Check :size="16" aria-hidden="true" /> Aceitar</button>
          </div>
        </div>
      </div>

      <EmptyState v-else-if="tab === 'disponiveis'" :icon="CalendarX2" title="Nenhuma partida com esses filtros" text="Tente outro jogo ou horário, ou crie a sua e chame a galera.">
        <button v-if="active" class="btn btn--ghost" @click="filters = {}">Limpar filtros</button>
        <RouterLink to="/partidas/nova" class="btn">Criar partida</RouterLink>
      </EmptyState>
      <EmptyState v-else-if="tab === 'proximas' && !parties.requested.length" :icon="CalendarClockIcon" title="Nada marcado" text="Entre numa partida aberta ou aceite um convite pra ela aparecer aqui.">
        <button class="btn" @click="setTab('disponiveis')">Ver partidas abertas</button>
      </EmptyState>
      <EmptyState v-else-if="tab === 'minhas'" :icon="CalendarPlus" title="Você ainda não organizou partidas" text="Escolha jogo, horário e requisitos. Quem combina pede pra entrar.">
        <RouterLink to="/partidas/nova" class="btn">Criar partida</RouterLink>
      </EmptyState>
      <EmptyState v-else-if="tab === 'convites'" :icon="Inbox" title="Sem convites" text="Quando alguém te chamar pra uma partida, aparece aqui." />
      <EmptyState v-else-if="tab === 'historico'" :icon="History" title="Histórico vazio" text="Partidas finalizadas e canceladas ficam aqui. Depois de jogar, dá pra avaliar quem jogou com você." />
    </template>
  </main>

  <Sheet :open="filtersOpen" title="Filtrar partidas" @close="filtersOpen = false">
    <div class="form">
      <fieldset>
        <legend class="label">Jogo</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!draft.game" @click="draft.game = undefined">Todos</button>
          <button v-for="g in GAMES" :key="g.id" type="button" class="chip" :aria-pressed="draft.game === g.id" @click="draft.game = g.id">{{ g.name }}</button>
        </div>
      </fieldset>
      <div class="pair">
        <label class="field">
          <span>Seu elo</span>
          <select v-model="draft.rank" class="input" :disabled="!draftGame">
            <option :value="undefined">{{ draftGame ? 'Qualquer' : 'Escolha um jogo' }}</option>
            <option v-for="r in draftGame?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
        <label class="field">
          <span>Modo</span>
          <select v-model="draft.mode" class="input" :disabled="!draftGame">
            <option :value="undefined">{{ draftGame ? 'Qualquer' : 'Escolha um jogo' }}</option>
            <option v-for="m in draftGame?.modes ?? []" :key="m" :value="m">{{ m }}</option>
          </select>
        </label>
      </div>
      <fieldset>
        <legend class="label">Plataforma</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!draft.platform" @click="draft.platform = undefined">Qualquer</button>
          <button v-for="p in PLATFORMS" :key="p" type="button" class="chip" :aria-pressed="draft.platform === p" @click="draft.platform = p">{{ p }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Data</legend>
        <div class="seg">
          <button type="button" :aria-pressed="!draft.when" @click="draft.when = undefined">Qualquer</button>
          <button type="button" :aria-pressed="draft.when === 'hoje'" @click="draft.when = 'hoje'">Hoje</button>
          <button type="button" :aria-pressed="draft.when === 'amanha'" @click="draft.when = 'amanha'">Amanhã</button>
          <button type="button" :aria-pressed="draft.when === 'semana'" @click="draft.when = 'semana'">7 dias</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Horário</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!draft.period" @click="draft.period = undefined">Qualquer</button>
          <button v-for="s in SCHEDULES.filter((x) => x !== 'Fim de semana')" :key="s" type="button" class="chip" :aria-pressed="draft.period === s" @click="draft.period = s">{{ s }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Vagas livres</legend>
        <div class="seg">
          <button type="button" :aria-pressed="!draft.seats" @click="draft.seats = undefined">Qualquer</button>
          <button v-for="n in [1, 2, 3]" :key="n" type="button" :aria-pressed="draft.seats === n" @click="draft.seats = n">{{ n }}+</button>
        </div>
      </fieldset>
      <div class="sheet-actions">
        <button class="btn btn--ghost" @click="draft = {}">Limpar</button>
        <button class="btn" @click="apply">Aplicar</button>
      </div>
    </div>
  </Sheet>
</template>

<style scoped>
.chip { display: inline-flex; align-items: center; gap: 6px; }
.chip-count { min-width: 1.2rem; height: 1.2rem; padding: 0 5px; display: inline-grid; place-items: center; border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: 0.6875rem; font-weight: 700; }
.chip[aria-pressed='true'] .chip-count { background: var(--color-bg); color: var(--color-text); }
.filter-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); margin-top: calc(var(--space-sm) * -1); }
.list { display: grid; gap: var(--space-sm); }
.invite-actions { display: flex; justify-content: flex-end; gap: var(--space-xs); margin-top: var(--space-xs); }
.sheet-actions { display: grid; grid-template-columns: 1fr 2fr; gap: var(--space-sm); }
</style>
