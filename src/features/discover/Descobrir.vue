<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Gamepad2, RotateCcw, SlidersHorizontal, X, SearchX } from 'lucide-vue-next'
import SwipeCard from '@/features/discover/SwipeCard.vue'
import Avatar from '@/shared/components/Avatar.vue'
import { GAMES, SIZE_LABEL, gameById, type GroupSize } from '@/domain/games'
import type { Card } from '@/mocks/cards'
import { useFinduo } from '@/stores/finduo'
import { bounce, fade, haptic, sheet } from '@/shared/lib/motion'
import { celebrate } from '@/shared/lib/celebrate'

const store = useFinduo()
const route = useRoute()
const router = useRouter()

/* filtros moram na URL: ?jogo=valorant&tamanho=3&tipo=grupo */
const game = computed(() => (typeof route.query.jogo === 'string' && gameById(route.query.jogo) ? route.query.jogo : ''))
const size = computed(() => {
  const n = Number(route.query.tamanho)
  return ([2, 3, 4, 5] as const).includes(n as GroupSize) ? (n as GroupSize) : undefined
})
const kind = computed<Card['kind'] | undefined>(() =>
  route.query.tipo === 'grupo' ? 'group' : route.query.tipo === 'jogador' ? 'player' : undefined,
)
const activeFilters = computed(() => [game.value, size.value, kind.value].filter(Boolean).length)

/* a folha de filtros edita um rascunho; só aplica ao confirmar */
const filtersOpen = ref(false)
const draft = ref<{ jogo: string; tamanho?: GroupSize; tipo?: 'jogador' | 'grupo' }>({ jogo: '' })
const draftSizes = computed(() => (draft.value.jogo ? gameById(draft.value.jogo)!.sizes : ([2, 3, 4, 5] as GroupSize[])))
watch(draftSizes, (s) => { if (draft.value.tamanho && !s.includes(draft.value.tamanho)) draft.value.tamanho = undefined })

function openFilters() {
  draft.value = { jogo: game.value, tamanho: size.value, tipo: kind.value === 'group' ? 'grupo' : kind.value === 'player' ? 'jogador' : undefined }
  filtersOpen.value = true
}
function applyFilters() {
  const q: Record<string, string> = {}
  if (draft.value.jogo) q.jogo = draft.value.jogo
  if (draft.value.tamanho) q.tamanho = String(draft.value.tamanho)
  if (draft.value.tipo) q.tipo = draft.value.tipo
  router.replace({ query: q })
  filtersOpen.value = false
}

/* carregamento simulado: quando existir API, isso vira o fetch */
const loading = ref(true)
let timer = 0
watch(
  () => [game.value, size.value, kind.value],
  () => {
    loading.value = true
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (loading.value = false), 350)
  },
  { immediate: true },
)

const deck = computed(() => store.deck({ game: game.value || undefined, size: size.value, kind: kind.value }))
const visible = computed(() => deck.value.slice(0, 3).reverse())
const top = computed(() => deck.value[0])
const topRef = ref<InstanceType<typeof SwipeCard> | null>(null)
const setTop = (el: unknown, isTop: boolean) => { if (isTop) topRef.value = el as InstanceType<typeof SwipeCard> | null }

/* o quanto a carta do topo já foi arrastada (0..1): a de trás cresce junto */
const lift = ref(0)
watch(() => top.value?.id, () => (lift.value = 0))
/* carta que volta pelo desfazer, e de que lado ela entra */
const returning = ref<{ id: string; from: 'like' | 'pass' } | null>(null)

const matched = ref<Card | null>(null)
const status = ref('')

function decide(card: Card, d: 'like' | 'pass') {
  returning.value = null
  const m = store.decide(card, d)
  status.value = d === 'like' ? `Você curtiu ${card.name}.` : `Você passou ${card.name}.`
  if (m) {
    matched.value = m
    status.value = `Deu match com ${card.name}!`
  }
}
function press(d: 'like' | 'pass', e?: Event) {
  if (!top.value || loading.value) return
  bounce(e?.currentTarget as Element)
  if (topRef.value) topRef.value.fling(d)
  else decide(top.value, d)
}
function undo(e?: Event) {
  const last = store.history[store.history.length - 1]
  if (last) returning.value = { id: last, from: store.decisions[last] ?? 'pass' }
  bounce(e?.currentTarget as Element)
  const id = store.undo()
  const c = id && store.cardById(id)
  if (c) status.value = `${c.name} voltou pro topo.`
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
  if (matched.value || filtersOpen.value) {
    if (e.key === 'Escape') { matched.value = null; filtersOpen.value = false }
    return
  }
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
</script>

<template>
  <header class="topbar overlay-bar">
    <h1 class="logo">Fin<span class="logo-duo">Duo</span></h1>
    <div class="bar-right">
    <RouterLink v-if="!store.hasProfile" to="/perfil/editar" class="glass-pill">Montar perfil</RouterLink>
    <button class="icon-btn glass" :aria-label="`Filtros${activeFilters ? ` (${activeFilters} ativos)` : ''}`" @click="openFilters">
      <SlidersHorizontal :size="22" aria-hidden="true" />
      <span v-if="activeFilters" class="filter-dot" aria-hidden="true" />
    </button>
    </div>
  </header>

  <main class="discover">
    <section class="deck" aria-label="Deck">
      <div v-if="loading" class="card-skeleton skeleton" aria-busy="true" aria-label="Carregando perfis" />

      <div v-else-if="!top" class="empty">
        <span class="state-icon"><SearchX :size="28" aria-hidden="true" /></span>
        <h2>Acabou por aqui</h2>
        <p>Ninguém novo com esses filtros. Mude os filtros ou reveja quem você pulou.</p>
        <div class="empty-actions">
          <button v-if="activeFilters" class="btn" @click="router.replace({ query: {} })">Limpar filtros</button>
          <button class="btn btn--ghost" @click="store.resetDeck()">Rever quem eu pulei</button>
        </div>
      </div>

      <template v-else>
        <SwipeCard
          v-for="(c, i) in visible"
          :key="c.id"
          :ref="(el) => setTop(el, c.id === top?.id)"
          :card="c"
          :active="c.id === top?.id"
          :depth="visible.length - 1 - i"
          :lift="lift"
          :enter-from="returning?.id === c.id ? returning.from : null"
          @progress="(v) => (lift = v)"
          @decide="(d) => decide(c, d)"
        />
      </template>
    </section>

    <div class="actions">
      <button class="round round--sm round--undo" :disabled="!store.history.length" aria-label="Voltar o último" title="Voltar (Backspace)" @click="undo($event)">
        <RotateCcw :size="22" :stroke-width="2.5" aria-hidden="true" />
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

  <!-- filtros -->
  <Transition :css="false" @enter="sheet.enter" @leave="sheet.leave">
  <div v-if="filtersOpen" class="scrim" @click.self="filtersOpen = false">
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="filters-title">
      <span class="sheet-grip" aria-hidden="true" />
      <div class="sheet-head">
        <h2 id="filters-title">Filtros</h2>
        <button class="icon-btn" aria-label="Fechar" @click="filtersOpen = false"><X :size="22" aria-hidden="true" /></button>
      </div>

      <fieldset class="group">
        <legend class="label">Jogo</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!draft.jogo" @click="draft.jogo = ''">Todos</button>
          <button v-for="g in GAMES" :key="g.id" type="button" class="chip" :aria-pressed="draft.jogo === g.id" @click="draft.jogo = g.id">{{ g.name }}</button>
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="label">Tamanho</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!draft.tamanho" @click="draft.tamanho = undefined">Qualquer</button>
          <button
            v-for="s in ([2, 3, 4, 5] as GroupSize[])" :key="s" type="button" class="chip"
            :aria-pressed="draft.tamanho === s" :disabled="!draftSizes.includes(s)"
            @click="draft.tamanho = s"
          >{{ SIZE_LABEL[s] }}</button>
        </div>
      </fieldset>

      <fieldset class="group">
        <legend class="label">Mostrar</legend>
        <div class="segmented">
          <button type="button" :aria-pressed="!draft.tipo" @click="draft.tipo = undefined">Todos</button>
          <button type="button" :aria-pressed="draft.tipo === 'jogador'" @click="draft.tipo = 'jogador'">Jogadores</button>
          <button type="button" :aria-pressed="draft.tipo === 'grupo'" @click="draft.tipo = 'grupo'">Grupos</button>
        </div>
      </fieldset>

      <div class="sheet-actions">
        <button class="btn btn--ghost" @click="draft = { jogo: '' }">Limpar</button>
        <button class="btn" @click="applyFilters">Aplicar</button>
      </div>
    </div>
  </div>
  </Transition>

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
.logo { font-size: 1.625rem; font-weight: 800; letter-spacing: -0.04em; color: #fff; text-shadow: 0 1px 12px rgb(0 0 0 / 0.5); }
.logo-duo { color: var(--color-brand-2); }
.filter-dot { position: absolute; top: 8px; right: 8px; width: 8px; height: 8px; border-radius: 50%; background: var(--color-brand-2); box-shadow: 0 0 0 2px #000; }

/* a foto ocupa a tela toda; topo e botões ficam por cima dela */
.overlay-bar {
  position: absolute; top: 0; left: 0; right: 0; z-index: 15;
  background: transparent;
  backdrop-filter: none; -webkit-backdrop-filter: none;
}
.bar-right { display: flex; align-items: center; gap: var(--space-xs); }
.glass, .glass-pill {
  background: rgb(0 0 0 / 0.35);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
  color: #fff;
}
.glass:hover { background: rgb(0 0 0 / 0.5); }
.glass-pill { padding: var(--space-2xs) var(--space-sm); border-radius: var(--radius-btn); font-size: var(--text-sm); font-weight: 600; text-decoration: none; }

.discover {
  position: relative;
  /* a foto desce até o fim da tela, por trás da barra de abas flutuante */
  height: 100dvh;
  margin-bottom: calc(-1 * var(--tabbar-space));
  min-height: 30rem;
  overflow: hidden;
}

.deck { position: absolute; inset: 0; }
.card-skeleton { position: absolute; inset: 0; }

.empty {
  position: absolute; inset: 0;
  display: grid; align-content: center; justify-items: center; gap: var(--space-sm);
  padding: var(--space-lg) var(--space-lg) calc(var(--tabbar-space) + 6rem); text-align: center;
}
.empty p { color: var(--color-muted); max-width: 30ch; }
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
.round--undo { color: var(--color-undo); }
.round:not(.round--like) { background: rgb(20 20 24 / 0.6); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
.round--pass { color: var(--color-pass); }
.round--like { color: var(--color-brand); background: #000; box-shadow: 0 10px 30px rgb(0 0 0 / 0.6); }
.round--like:hover:not(:disabled) { background: #111; color: var(--color-brand-2); }

/* folha de filtros */
.sheet-head { display: flex; align-items: center; justify-content: space-between; }
.group { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: var(--space-sm); }
.group legend { margin-bottom: var(--space-sm); }
.segmented { display: grid; grid-template-columns: repeat(3, 1fr); padding: 4px; border-radius: calc(var(--radius-btn) + 4px); background: var(--color-surface-2); }
.segmented button { min-height: 2.25rem; border: 0; border-radius: var(--radius-btn); background: transparent; color: var(--color-text-2); font-size: var(--text-sm); font-weight: 500; cursor: pointer; }
.segmented button[aria-pressed="true"] { background: var(--color-text); color: var(--color-bg); font-weight: 600; }
.sheet-actions { display: grid; grid-template-columns: 1fr 2fr; gap: var(--space-sm); }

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

@keyframes fade { from { opacity: 0; } }
</style>
