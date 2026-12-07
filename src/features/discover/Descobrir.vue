<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, CalendarClock, Gamepad2, History, Radio, RotateCcw, SlidersHorizontal, Sparkles, X, SearchX } from 'lucide-vue-next'
import SwipeCard from '@/features/discover/SwipeCard.vue'
import FiltersSheet from '@/features/discover/FiltersSheet.vue'
import HistorySheet from '@/features/discover/HistorySheet.vue'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import DeckAdCard from '@/features/discover/DeckAdCard.vue'
import { showsAdAfter } from '@/domain/plans'
import Avatar from '@/shared/components/Avatar.vue'
import { gameById } from '@/domain/games'
import { countFilters, type DeckFilters } from '@/domain/deck'
import type { Card } from '@/domain/types'
import { useFinduo } from '@/stores/finduo'
import { useNotifications } from '@/stores/notifications'
import { availabilityService } from '@/services/availability.service'
import { allowed, fromQuery, toQuery } from '@/features/discover/filters'
import { bounce, fade, haptic } from '@/shared/lib/motion'
import { celebrate } from '@/shared/lib/celebrate'
import { toast } from '@/shared/composables/feedback'

const store = useFinduo()
const notifs = useNotifications()
const route = useRoute()
const router = useRouter()

/* filtros moram na URL: ?jogo=valorant&tamanho=3&tipo=grupo&elomin=Ouro... */
const filters = computed(() => fromQuery(route.query))
/** O que vale de verdade (avançados só no Plus). */
const effective = computed(() => allowed(filters.value, store.isPlus))
const activeFilters = computed(() => countFilters(effective.value))
const ignored = computed(() => countFilters(filters.value) - activeFilters.value)

const filtersOpen = ref(false)
function applyFilters(f: DeckFilters) {
  router.replace({ query: toQuery(f) })
  filtersOpen.value = false
}

/* carregamento simulado: quando existir API, isso vira o fetch */
const loading = ref(true)
let timer = 0
watch(
  () => JSON.stringify(effective.value),
  () => {
    loading.value = true
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (loading.value = false), 420)
  },
  { immediate: true },
)

/** Card que voltou (desfazer ou histórico) fica no topo até ser decidido. */
const pinned = ref<string | null>(null)
const entries = computed(() => {
  const list = store.deck(effective.value)
  const i = pinned.value ? list.findIndex((e) => e.card.id === pinned.value) : -1
  return i > 0 ? [list[i], ...list.slice(0, i), ...list.slice(i + 1)] : list
})
const visible = computed(() => entries.value.slice(0, 3).reverse())
const top = computed(() => entries.value[0]?.card)
const topRef = ref<InstanceType<typeof SwipeCard> | null>(null)
const setTop = (el: unknown, isTop: boolean) => { if (isTop) topRef.value = el as InstanceType<typeof SwipeCard> | null }

/* o quanto a carta do topo já foi arrastada (0..1): a de trás cresce junto */
const lift = ref(0)
watch(() => top.value?.id, () => (lift.value = 0))
/* carta que volta pelo desfazer, e de que lado ela entra */
const returning = ref<{ id: string; from: 'like' | 'pass' } | null>(null)

const matched = ref<Card | null>(null)
const status = ref('')

/* plano grátis: anúncio a cada 10 swipes. A contagem fica no aparelho pra recarregar a página não zerar. */
const SWIPES_KEY = 'finduo:deck-swipes'
let swipes = Number(localStorage.getItem(SWIPES_KEY)) || 0
const adOpen = ref(false)
function countSwipe() {
  swipes += 1
  localStorage.setItem(SWIPES_KEY, String(swipes))
  if (showsAdAfter(store.plan, swipes)) adOpen.value = true
}
function closeAd() {
  adOpen.value = false
}

function decide(card: Card, d: 'like' | 'pass') {
  countSwipe()
  returning.value = null
  if (pinned.value === card.id) pinned.value = null
  const m = store.decide(card, d)
  status.value = d === 'like' ? `Você curtiu ${card.name}.` : `Você passou ${card.name}.`
  if (m) {
    matched.value = m
    status.value = `Deu match com ${card.name}!`
  }
}
function press(d: 'like' | 'pass', e?: Event) {
  if (adOpen.value) return closeAd()
  if (!top.value || loading.value) return
  bounce(e?.currentTarget as Element)
  if (topRef.value) topRef.value.fling(d)
  else decide(top.value, d)
}

/* Plus: voltar o último, histórico e filtros avançados */
const plusOpen = ref(false)
const plusReason = ref('')
function upgrade(reason: string) {
  plusReason.value = reason
  plusOpen.value = true
}
function undo(e?: Event) {
  if (!store.history.length) return
  bounce(e?.currentTarget as Element)
  if (!store.isPlus) return upgrade('Voltar o último perfil é um recurso do Plus.')
  const last = store.history[store.history.length - 1]
  if (last) returning.value = { id: last, from: store.decisions[last] ?? 'pass' }
  const id = store.undo()
  if (id) pinned.value = id
  const c = id && store.cardById(id)
  if (c) status.value = `${c.name} voltou pro topo.`
}
const historyOpen = ref(false)
function revisit(cardId: string) {
  if (!store.revisit(cardId)) return
  pinned.value = cardId
  returning.value = { id: cardId, from: 'pass' }
  historyOpen.value = false
  toast(`${store.cardById(cardId)?.name} voltou pro topo do deck.`)
}
function resetSkipped() {
  store.resetDeck()
  toast('Quem você passou voltou pro deck.')
}

const matchDialog = ref<HTMLElement | null>(null)
watch(matched, async (m) => {
  if (!m) return
  haptic([20, 40, 30])
  await nextTick()
  if (matchDialog.value) celebrate(matchDialog.value)
  matchDialog.value?.querySelector<HTMLElement>('.btn')?.focus()
})
function goChat() {
  const id = matched.value?.id
  matched.value = null
  if (id) router.push(`/matches/${id}`)
}

function onKey(e: KeyboardEvent) {
  if (matched.value || filtersOpen.value || plusOpen.value || historyOpen.value) {
    if (e.key === 'Escape') matched.value = null
    return
  }
  if (adOpen.value && e.key === 'Escape') return closeAd()
  const t = e.target as HTMLElement
  if (t.closest('input, textarea, select')) return
  if (e.key === 'ArrowRight') { e.preventDefault(); press('like') }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); press('pass') }
  else if (e.key === 'Backspace' || (e.key === 'z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); undo() }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); window.clearTimeout(timer) })

const me = computed(() => ({ name: store.profile.tag || 'Você', photo: store.profile.photo }))
const matchPhoto = computed(() => matched.value?.members[0]?.photo)
const onlineNow = computed(() => availabilityService.lookingNow().length)
</script>

<template>
  <header class="topbar overlay-bar">
    <h1 class="logo" aria-label="FinDuo">F<span class="logo-duo">D</span></h1>
    <div class="bar-right">
      <RouterLink to="/agora" class="glass-pill now-pill" :aria-label="`Bora jogar agora: ${onlineNow} procurando`">
        <Radio :size="15" aria-hidden="true" /> Agora <span class="now-count">{{ onlineNow }}</span>
      </RouterLink>
      <button class="icon-btn glass" aria-label="Histórico de cards" @click="historyOpen = true">
        <History :size="20" aria-hidden="true" />
      </button>
      <button class="icon-btn glass" :aria-label="`Filtros${activeFilters ? ` (${activeFilters} ativos)` : ''}`" @click="filtersOpen = true">
        <SlidersHorizontal :size="20" aria-hidden="true" />
        <span v-if="activeFilters" class="filter-dot" aria-hidden="true" />
      </button>
      <RouterLink to="/notificacoes" class="icon-btn glass" :aria-label="notifs.unread ? `Notificações (${notifs.unread} não lidas)` : 'Notificações'">
        <Bell :size="20" aria-hidden="true" />
        <span v-if="notifs.unread" class="filter-dot" aria-hidden="true" />
      </RouterLink>
    </div>
  </header>

  <main class="discover">
    <section class="deck" aria-label="Deck">
      <div v-if="loading" class="card-skeleton" aria-busy="true" aria-label="Carregando perfis">
        <div class="sk-shine skeleton" />
        <div class="sk-info">
          <span class="skeleton sk-pill" /><span class="skeleton sk-pill sk-pill--w" />
          <span class="skeleton sk-name" />
          <span class="skeleton sk-sub" />
        </div>
      </div>

      <div v-else-if="!top" class="empty">
        <span class="state-icon"><SearchX :size="28" aria-hidden="true" /></span>
        <h2>Acabou por aqui</h2>
        <p>{{ activeFilters ? 'Ninguém novo com esses filtros.' : 'Você já viu todo mundo do deck.' }} Tem gente esperando em outros lugares:</p>
        <div class="empty-actions">
          <button v-if="activeFilters" class="btn" @click="router.replace({ query: {} })">Limpar filtros</button>
          <button class="btn btn--ghost" @click="resetSkipped">Rever quem eu pulei</button>
          <RouterLink to="/agora" class="btn btn--ghost"><Radio :size="16" aria-hidden="true" /> Quem está on agora</RouterLink>
          <RouterLink to="/partidas" class="btn btn--ghost"><CalendarClock :size="16" aria-hidden="true" /> Partidas abertas</RouterLink>
        </div>
      </div>

      <template v-else>
        <SwipeCard
          v-for="(e, i) in visible"
          :key="e.card.id"
          :ref="(el) => setTop(el, e.card.id === top?.id)"
          :card="e.card"
          :compat="e.compat"
          :presence="e.matchable.presence"
          :plus="store.isPlus"
          :active="e.card.id === top?.id"
          :depth="visible.length - 1 - i"
          :lift="lift"
          :enter-from="returning?.id === e.card.id ? returning.from : null"
          @progress="(v) => (lift = v)"
          @decide="(d) => decide(e.card, d)"
          @upgrade="upgrade('A nota de cada fator da compatibilidade é do Plus.')"
        />
      </template>
      <DeckAdCard v-if="adOpen && !store.isPlus" @close="closeAd" @upgrade="closeAd(); upgrade('Swipe sem anúncios é um recurso do Plus.')" />
      <p v-if="ignored > 0 && !loading" class="ignored">
        <Sparkles :size="13" aria-hidden="true" /> {{ ignored }} {{ ignored === 1 ? 'filtro avançado ignorado' : 'filtros avançados ignorados' }} (Plus)
      </p>
    </section>

    <div class="actions">
      <button
        class="round round--sm round--undo" :disabled="!store.history.length"
        :aria-label="store.isPlus ? 'Voltar o último' : 'Voltar o último (Plus)'" title="Voltar (Backspace)" @click="undo($event)"
      >
        <RotateCcw :size="22" :stroke-width="2.5" aria-hidden="true" />
        <span v-if="!store.isPlus" class="plus-mark" aria-hidden="true"><Sparkles :size="10" :stroke-width="2.5" /></span>
      </button>
      <button class="round round--pass" :disabled="!top || loading" aria-label="Passar" title="Passar (←)" @click="press('pass', $event)">
        <X :size="32" :stroke-width="3" aria-hidden="true" />
      </button>
      <button class="round round--like" :disabled="!top || loading" aria-label="Bora" title="Bora (→)" @click="press('like', $event)">
        <Gamepad2 :size="32" :stroke-width="2.4" aria-hidden="true" />
      </button>
    </div>
    <p class="visually-hidden" aria-live="polite">{{ status }}</p>
  </main>

  <FiltersSheet :open="filtersOpen" :value="filters" :plus="store.isPlus" @close="filtersOpen = false" @apply="applyFilters" @upgrade="upgrade('Filtros avançados são do Plus.')" />
  <HistorySheet :open="historyOpen" @close="historyOpen = false" @revisit="revisit" @upgrade="upgrade('Rever cards do histórico é um recurso do Plus.')" />
  <PlusSheet :open="plusOpen" :reason="plusReason" @close="plusOpen = false" />

  <!-- match -->
  <Transition :css="false" @enter="fade.enter" @leave="fade.leave">
  <div v-if="matched" class="match-scrim" @click.self="matched = null">
    <div ref="matchDialog" class="match" role="dialog" aria-modal="true" aria-labelledby="match-title">
      <div class="burst" aria-hidden="true" />
      <p id="match-title" class="match-title">Deu match!</p>
      <p class="match-line"><strong>{{ matched.name }}</strong> também quer jogar com você em {{ gameById(matched.game)?.name }}.</p>
      <div class="match-faces">
        <Avatar :name="me.name" :photo="me.photo" :size="112" ring class="face face--me" />
        <Avatar :name="matched.name" :photo="matchPhoto" :size="112" ring class="face face--them" />
      </div>
      <div class="match-actions">
        <button class="btn btn--lg btn--block" @click="goChat">Mandar mensagem</button>
        <button class="btn btn--ghost btn--lg btn--block" @click="matched = null">Continuar procurando</button>
      </div>
    </div>
  </div>
  </Transition>
</template>

<style scoped>
.logo { flex: none; white-space: nowrap; font-size: 1.625rem; font-weight: 800; letter-spacing: -0.04em; color: #fff; text-shadow: 0 1px 12px rgb(0 0 0 / 0.5); }
.logo-duo { color: var(--color-brand-2); }
.filter-dot { position: absolute; top: 8px; right: 8px; width: 8px; height: 8px; border-radius: 50%; background: var(--color-brand-2); box-shadow: 0 0 0 2px #000; }

/* a foto ocupa a tela toda; topo e botões ficam por cima dela */
.overlay-bar {
  position: absolute; top: 0; left: 0; right: 0; z-index: 15;
  background: transparent;
  backdrop-filter: none; -webkit-backdrop-filter: none;
}
.bar-right { display: flex; align-items: center; gap: 6px; }
.glass, .glass-pill {
  background: rgb(0 0 0 / 0.35);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  color: #fff;
}
.glass:hover { background: rgb(0 0 0 / 0.5); }
.glass-pill { white-space: nowrap; padding: var(--space-2xs) var(--space-sm); border-radius: var(--radius-btn); font-size: var(--text-sm); font-weight: 600; text-decoration: none; }
.now-pill { display: inline-flex; align-items: center; gap: 5px; min-height: 2.5rem; }
.now-pill svg { color: var(--status-procurando); }
.now-count { min-width: 1.2rem; height: 1.2rem; padding: 0 4px; display: inline-grid; place-items: center; border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: 0.6875rem; font-weight: 800; }
@media (max-width: 24rem) {
  .bar-right .icon-btn { width: 2.25rem; height: 2.25rem; }
  .logo { font-size: 1.375rem; }
  .now-pill { padding-inline: var(--space-xs); }
}

.discover {
  position: relative;
  /* a foto desce até o fim da tela, por trás da barra de abas flutuante */
  height: 100dvh;
  margin-bottom: calc(-1 * var(--tabbar-space));
  min-height: 30rem;
  overflow: hidden;
}

.deck { position: absolute; inset: 0; }
.card-skeleton { position: absolute; inset: 0; background: var(--color-surface); }
.sk-shine { position: absolute; inset: 0; opacity: 0.6; }
.sk-info { position: absolute; left: var(--space-lg); right: var(--space-lg); bottom: calc(var(--tabbar-space) + 6rem); display: grid; gap: var(--space-sm); justify-items: start; }
.sk-pill { width: 5rem; height: 1.4rem; border-radius: var(--radius-full); background: var(--color-surface-3); }
.sk-pill--w { width: 7rem; }
.sk-name { width: 60%; height: 2.4rem; border-radius: var(--radius-sm); background: var(--color-surface-3); }
.sk-sub { width: 40%; height: 1rem; border-radius: var(--radius-sm); background: var(--color-surface-3); }
.ignored { position: absolute; z-index: 12; left: 50%; translate: -50% 0; top: calc(var(--topbar-h) + env(safe-area-inset-top) + var(--space-xs)); display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border-radius: var(--radius-full); background: rgb(0 0 0 / 0.55); color: #ddd6fe; font-size: var(--text-xs); font-weight: 600; white-space: nowrap; }

.empty {
  position: absolute; inset: 0;
  display: grid; align-content: center; justify-items: center; gap: var(--space-sm);
  padding: var(--space-lg) var(--space-lg) calc(var(--tabbar-space) + 6rem); text-align: center;
}
.empty p { color: var(--color-muted); max-width: 32ch; }
.empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-xs); margin-top: var(--space-sm); }

.actions {
  position: absolute; left: 0; right: 0; bottom: calc(var(--tabbar-space) + var(--space-2xs)); z-index: 10;
  display: flex; align-items: center; justify-content: center; gap: var(--space-lg);
  pointer-events: none;
}
.actions > * { pointer-events: auto; }
.round {
  display: grid; place-items: center;
  width: 4.25rem; height: 4.25rem;
  border: 0; border-radius: 50%;
  background: var(--color-surface-2);
  box-shadow: var(--shadow-float), inset 0 0 0 1px var(--color-line);
  cursor: pointer;
  transition: transform var(--dur-micro) var(--ease-spring), background-color var(--dur-micro);
}
.round:hover:not(:disabled) { transform: scale(1.08); background: var(--color-surface-3); }
.round:active:not(:disabled) { transform: scale(0.92); }
.round:disabled { opacity: 0.35; cursor: not-allowed; }
.round--sm { width: 3.25rem; height: 3.25rem; }
.round--undo { position: relative; color: var(--color-undo); }
.plus-mark {
  position: absolute; top: -2px; right: -2px;
  width: 18px; height: 18px; display: grid; place-items: center;
  border-radius: 50%; background: var(--color-brand); color: var(--color-on-brand);
  box-shadow: 0 0 0 2px #000;
}
.round:not(.round--like) { background: rgb(20 20 24 / 0.6); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
.round--pass { color: var(--color-pass); }
.round--like {
  width: 5rem; height: 5rem;
  color: var(--color-brand); background: #000;
  box-shadow: inset 0 0 0 2px var(--color-brand), var(--glow-brand), 0 10px 30px rgb(0 0 0 / 0.6);
}
.round--like:hover:not(:disabled) { background: var(--color-brand); color: var(--color-on-brand); }

/* match */
.match-scrim {
  position: fixed; inset: 0; z-index: 60;
  display: grid; place-items: center; padding: var(--space-lg);
  background: rgb(0 0 0 / 0.86);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.match { position: relative; width: min(100%, 24rem); display: grid; justify-items: center; gap: var(--space-lg); text-align: center; }
.match > :not(.burst) { position: relative; z-index: 1; }
.match-title { font-size: 3.25rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1; color: #fff; text-shadow: 0 6px 40px color-mix(in srgb, var(--color-brand-2) 70%, transparent); }
.burst { position: absolute; left: 50%; top: 45%; width: 0; height: 0; z-index: 0; pointer-events: none; }
.burst :deep(.spark) { position: absolute; left: 0; top: 0; translate: -50% -50%; color: var(--color-brand-2); line-height: 1; }
.match-line { color: var(--color-text-2); font-size: var(--text-lg); }
.match-line strong { color: var(--color-text); }
.match-faces { display: flex; padding: var(--space-sm) 0; }
.face--me { rotate: -8deg; translate: 12px 0; }
.face--them { rotate: 8deg; translate: -12px 0; }
.match-actions { width: 100%; display: grid; gap: var(--space-sm); }
</style>
