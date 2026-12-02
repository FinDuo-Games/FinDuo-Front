<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Bell, CalendarClock, ChevronLeft, ChevronRight, Flame, Gamepad2, Home, LogIn, MessageCircle,
  Play, Radio, Search, Tag, Trophy, UserRound, UsersRound,
} from 'lucide-vue-next'
import AdSlot from '@/shared/components/AdSlot.vue'
import { dealsService, formatPrice, type DealItem, type DealsBundle } from '@/services/deals.service'
import { USERS, USER_BY_ID } from '@/mocks/users'
import { GAMES, gameById } from '@/domain/games'
import { usePartiesStore } from '@/stores/parties'
import { useCommunities } from '@/stores/social'
import { useFinduo } from '@/stores/finduo'

/** Home desktop do FinDuo (estilo dashboard): ofertas, partidas abertas, jogadores e comunidades. */
const router = useRouter()
const store = useFinduo()
const parties = usePartiesStore()
const communities = useCommunities()

const data = ref<DealsBundle | null>(null)
const failed = ref(false)
const query = ref('')

onMounted(async () => {
  const r = await dealsService.list()
  if (r.ok) data.value = r.value
  else failed.value = true
  startHero()
})

/* ---------- imagens da Steam em outros formatos, com volta pra capa padrão ---------- */
const STEAM_CDN = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'
const heroImg = (d: DealItem) => (d.steamAppId ? `${STEAM_CDN}/${d.steamAppId}/library_hero.jpg` : d.image)
const coverImg = (d: DealItem) => (d.steamAppId ? `${STEAM_CDN}/${d.steamAppId}/library_600x900.jpg` : d.image)
function fallback(e: Event, d: DealItem) {
  const img = e.target as HTMLImageElement
  if (img.src !== d.image) img.src = d.image
}

const match = (d: DealItem) => !query.value.trim() || d.title.toLowerCase().includes(query.value.trim().toLowerCase())
const pick = (list: DealItem[] | undefined, n: number) => (list ?? []).filter(match).slice(0, n)
const priceLabel = (d: DealItem) =>
  d.free || d.price === 0 ? 'Grátis' : d.price === undefined ? 'Em breve' : formatPrice(d.price, d.currency)

/* ---------- hero ---------- */
const heroes = computed(() => pick(data.value?.steamSpecials, 5))
const heroIndex = ref(0)
const hero = computed(() => heroes.value[heroIndex.value % Math.max(heroes.value.length, 1)])
let heroTimer = 0
function startHero() {
  window.clearInterval(heroTimer)
  heroTimer = window.setInterval(() => heroes.value.length && (heroIndex.value = (heroIndex.value + 1) % heroes.value.length), 7000)
}
const stepHero = (dir: 1 | -1) => {
  if (!heroes.value.length) return
  heroIndex.value = (heroIndex.value + dir + heroes.value.length) % heroes.value.length
  startHero()
}
onBeforeUnmount(() => window.clearInterval(heroTimer))

/* ---------- vitrines ---------- */
const free = computed(() => [...pick(data.value?.freeNow, 4), ...pick(data.value?.freeNext, 4)].slice(0, 2))
const TABS = [
  { id: 'promos', label: 'Promoções' },
  { id: 'novos', label: 'Lançamentos' },
  { id: 'breve', label: 'Em breve' },
  { id: 'lojas', label: 'Outras lojas' },
] as const
type TabId = (typeof TABS)[number]['id']
const tab = ref<TabId>('promos')
const tabItems = computed(() => {
  const d = data.value
  if (!d) return []
  const src = { promos: d.steamSpecials, novos: d.newReleases, breve: d.comingSoon, lojas: d.otherStores }[tab.value]
  return src.filter(match).slice(0, 6)
})
const shelf = ref<HTMLElement | null>(null)
const scrollShelf = (dir: 1 | -1) => shelf.value?.scrollBy({ left: dir * shelf.value.clientWidth * 0.8, behavior: 'smooth' })

/* ---------- comunidade ---------- */
const gameName = (id?: string) => (id ? gameById(id)?.name ?? id : '')
const popularGames = computed(() =>
  GAMES.map((g) => ({ ...g, players: USERS.filter((u) => u.games.some((x) => x.game === g.id)).length }))
    .sort((a, b) => b.players - a.players)
    .slice(0, 5),
)
const lookingNow = computed(() => USERS.filter((u) => u.presence === 'procurando').slice(0, 3))
const openParties = computed(() => parties.available().slice(0, 4))
const hostOf = (id: string) => USER_BY_ID.get(id)
const ranking = computed(() =>
  [...USERS].sort((a, b) => b.games.length * 10 + b.styles.length - (a.games.length * 10 + a.styles.length)).slice(0, 8),
)
const recommended = computed(() => communities.all.slice(0, 3))

const greeting = (() => {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
})()

const NAV = [
  { label: 'Início', icon: Home, to: '/hub' },
  { label: 'Descobrir', icon: Flame, to: '/' },
  { label: 'Ofertas', icon: Tag, to: '/ofertas' },
  { label: 'Partidas', icon: CalendarClock, to: '/partidas' },
  { label: 'Comunidades', icon: UsersRound, to: '/comunidades' },
  { label: 'Matches', icon: MessageCircle, to: '/matches' },
  { label: 'Perfil', icon: UserRound, to: '/perfil' },
]

/** Fora do app logado, qualquer ação manda pro login e volta pro destino depois. */
const go = (to: string) => router.push(store.loggedIn ? to : { name: 'entrar', query: { volta: to } })
function open(d: DealItem) {
  if (d.steamAppId && d.store === 'Steam') go(`/ofertas/jogo/${d.steamAppId}`)
  else window.open(d.url, '_blank', 'noopener')
}
</script>

<template>
  <div class="dash">
    <!-- ===== menu lateral ===== -->
    <aside class="side">
      <RouterLink to="/hub" class="brand" aria-label="FinDuo">
        <span class="brand-mark"><Gamepad2 :size="18" aria-hidden="true" /></span>
        <span>Fin<b>Duo</b></span>
      </RouterLink>

      <nav class="side-nav" aria-label="Menu">
        <button
          v-for="n in NAV" :key="n.label" class="side-link"
          :aria-current="n.to === '/hub' ? 'page' : undefined" @click="n.to === '/hub' ? null : go(n.to)"
        >
          <component :is="n.icon" :size="18" aria-hidden="true" /> {{ n.label }}
        </button>
      </nav>

      <section class="side-box">
        <h3>Jogos populares</h3>
        <ul>
          <li v-for="g in popularGames" :key="g.id" class="side-game">
            <span class="side-game-icon">{{ g.short }}</span>
            <span><strong>{{ g.name }}</strong><small>{{ g.players }} jogadores</small></span>
          </li>
        </ul>
        <button class="btn btn--sm btn--block" @click="go('/')">Achar meu duo</button>
      </section>

      <section class="side-box">
        <h3>Procurando agora</h3>
        <button v-for="u in lookingNow" :key="u.id" class="side-friend" @click="go(`/jogador/${u.id}`)">
          <img :src="u.photo" :alt="''" loading="lazy" />
          <Play :size="18" class="side-friend-play" aria-hidden="true" />
          <span>{{ u.tag }} · {{ gameName(u.lookingFor ?? u.games[0]?.game) }}</span>
        </button>
        <button class="btn btn--sm btn--ghost btn--block" @click="go('/agora')"><Radio :size="14" aria-hidden="true" /> Bora jogar agora</button>
      </section>
    </aside>

    <!-- ===== centro ===== -->
    <div class="main">
      <header class="top">
        <p class="crumb"><b>FinDuo</b> / Início</p>
        <label class="search">
          <Search :size="16" aria-hidden="true" />
          <input v-model="query" type="search" placeholder="Pesquisar jogo" aria-label="Pesquisar jogo" />
        </label>
        <div class="top-actions">
          <button class="icon-btn" aria-label="Notificações" @click="go('/notificacoes')"><Bell :size="20" aria-hidden="true" /></button>
          <button class="btn btn--sm" @click="go('/')"><LogIn :size="16" aria-hidden="true" /> {{ store.loggedIn ? 'Abrir o app' : 'Entrar' }}</button>
        </div>
      </header>

      <div class="cols">
        <main class="center">
          <section class="greet">
            <p class="greet-eyebrow">FinDuo games</p>
            <h1>{{ greeting }}, <span>{{ store.loggedIn ? (store.profile.tag || 'gamer') : 'gamer' }}</span></h1>
            <p>{{ lookingNow.length }} jogadores procurando time agora.</p>
          </section>

          <!-- hero -->
          <section class="hero">
            <Transition name="fade" mode="out-in">
              <div v-if="hero" :key="hero.id" class="hero-card">
                <img class="hero-img" :src="heroImg(hero)" :alt="''" @error="fallback($event, hero)" />
                <div class="hero-shade" />
                <span v-if="hero.discount > 0" class="hero-badge"><b>-{{ hero.discount }}%</b><small>off</small></span>
                <span class="hero-live">Oferta</span>
                <div class="hero-body">
                  <h1>{{ hero.title }}</h1>
                  <p>
                    <s v-if="hero.originalPrice && hero.discount > 0">{{ formatPrice(hero.originalPrice, hero.currency) }}</s>
                    por <b>{{ priceLabel(hero) }}</b> na {{ hero.store }}. Chama o squad e joga junto.
                  </p>
                  <button class="btn" @click="open(hero)">Ver oferta <Play :size="14" aria-hidden="true" /></button>
                </div>
              </div>
              <div v-else class="hero-card hero-card--empty">
                <div class="hero-body"><h1>{{ failed ? 'Ofertas fora do ar' : 'Carregando…' }}</h1></div>
              </div>
            </Transition>
            <div v-if="heroes.length > 1" class="hero-nav">
              <button class="arrow" aria-label="Anterior" @click="stepHero(-1)"><ChevronLeft :size="16" /></button>
              <button class="arrow arrow--brand" aria-label="Próximo" @click="stepHero(1)"><ChevronRight :size="16" /></button>
            </div>
          </section>

          <!-- grátis -->
          <section class="block">
            <div class="block-head">
              <h2><span class="accent">Grátis</span> esta semana</h2>
              <button class="see-all" @click="go('/ofertas?ver=gratis')">Ver todos</button>
            </div>
            <div class="two">
              <button v-for="d in free" :key="d.id" class="video" @click="open(d)">
                <span class="video-thumb">
                  <img :src="d.image" :alt="''" loading="lazy" />
                  <span class="chip-live">{{ d.startsAt && new Date(d.startsAt) > new Date() ? 'Em breve' : 'Grátis' }}</span>
                  <span class="play"><Play :size="20" aria-hidden="true" /></span>
                </span>
                <span class="video-title">{{ d.title }} <small>{{ d.store }}</small></span>
              </button>
              <p v-if="!free.length" class="muted">Nenhum jogo grátis agora.</p>
            </div>
          </section>

          <!-- vitrine -->
          <section class="block">
            <div class="block-head">
              <h2><span class="accent">Jogos</span> em destaque</h2>
              <div class="arrows">
                <button class="arrow" aria-label="Anterior" @click="scrollShelf(-1)"><ChevronLeft :size="16" /></button>
                <button class="arrow arrow--brand" aria-label="Próximo" @click="scrollShelf(1)"><ChevronRight :size="16" /></button>
              </div>
            </div>
            <div class="tabs" role="tablist" aria-label="Categoria">
              <button v-for="t in TABS" :key="t.id" role="tab" class="tab" :aria-selected="tab === t.id" @click="tab = t.id">{{ t.label }}</button>
            </div>
            <div ref="shelf" class="shelf">
              <button v-for="(d, i) in tabItems" :key="d.id" class="promo" :class="{ 'promo--hot': i % 3 === 1 }" @click="open(d)">
                <img :src="coverImg(d)" :alt="''" loading="lazy" @error="fallback($event, d)" />
                <span class="promo-body">
                  <span class="chip-live">{{ d.discount > 0 && !d.free ? `-${d.discount}%` : d.store }}</span>
                  <strong>{{ d.title }}</strong>
                  <small>{{ priceLabel(d) }}</small>
                  <span class="promo-go"><Play :size="12" aria-hidden="true" /></span>
                </span>
              </button>
            </div>
          </section>

          <!-- partidas abertas -->
          <section class="block">
            <div class="block-head">
              <h2><span class="accent">Partidas</span> abertas</h2>
              <button class="see-all" @click="go('/partidas')">Ver todas</button>
            </div>
            <div class="two">
              <button v-for="p in openParties" :key="p.id" class="versus" @click="go(`/partidas/${p.id}`)">
                <span class="chip-live versus-tag">{{ gameName(p.game) }}</span>
                <span class="versus-side">
                  <img :src="hostOf(p.hostId)?.photo" :alt="''" loading="lazy" />
                  <small>{{ hostOf(p.hostId)?.tag }}</small>
                </span>
                <span class="versus-score">
                  <b>{{ p.participants.length }}:{{ p.size }}</b>
                  <small>{{ p.time }} · {{ p.mode }}</small>
                </span>
                <span class="versus-side versus-side--open">
                  <span class="versus-slot">+{{ Math.max(p.size - p.participants.length, 0) }}</span>
                  <small>vagas</small>
                </span>
              </button>
              <p v-if="!openParties.length" class="muted">Nenhuma partida aberta agora.</p>
            </div>
          </section>

          <AdSlot />

          <!-- CTA -->
          <section class="cta">
            <div>
              <p class="cta-small">Bora jogar</p>
              <p class="cta-big">junto?</p>
              <p class="cta-text">Ache duo, trio ou squad com o mesmo elo, horário e vibe que você.</p>
            </div>
            <button class="cta-play" aria-label="Começar" @click="go('/')"><Play :size="28" aria-hidden="true" /></button>
          </section>
        </main>

        <!-- ===== coluna direita ===== -->
        <aside class="right">
          <section v-for="c in recommended" :key="c.id" class="panel">
            <span class="chip-live">{{ c.game ? gameName(c.game) : 'Comunidade' }}</span>
            <div class="panel-head">
              <span class="panel-emoji" aria-hidden="true">{{ c.emoji }}</span>
              <strong>{{ c.name }}</strong>
            </div>
            <p class="panel-text">{{ c.description }}</p>
            <button class="btn btn--sm btn--block" @click="go(`/comunidades/${c.id}`)">Ver comunidade</button>
          </section>

          <section class="panel">
            <div class="panel-head"><Trophy :size="16" class="accent" aria-hidden="true" /><strong>Jogadores em alta</strong></div>
            <ol class="ranking">
              <li v-for="(u, i) in ranking" :key="u.id" :class="{ 'ranking--top': i === 0 }" @click="go(`/jogador/${u.id}`)">
                <span class="rank-pos">{{ String(i + 1).padStart(2, '0') }}</span>
                <img :src="u.photo" :alt="''" loading="lazy" />
                <span class="rank-name">{{ u.tag }}</span>
                <span class="rank-game">{{ gameById(u.games[0]?.game ?? '')?.short }}</span>
              </li>
            </ol>
            <button class="btn btn--sm btn--ghost btn--block" @click="go('/')">Ver todos</button>
          </section>
        </aside>
      </div>

      <footer class="foot">
        <span class="brand"><span class="brand-mark"><Gamepad2 :size="16" aria-hidden="true" /></span><span>Fin<b>Duo</b></span></span>
        <p>Alguns links são de afiliados: a loja pode pagar comissão ao FinDuo, sem custo extra pra você. Preços mudam sem aviso.</p>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.dash {
  --panel: #101010;
  --panel-2: #181818;
  --glow: color-mix(in srgb, var(--color-brand) 35%, transparent);
  display: grid; grid-template-columns: 15rem minmax(0, 1fr); min-height: 100dvh;
  background:
    radial-gradient(50rem 30rem at 85% -5%, color-mix(in srgb, var(--color-brand) 12%, transparent), transparent 70%),
    radial-gradient(40rem 30rem at 0% 100%, color-mix(in srgb, var(--color-brand-deep) 10%, transparent), transparent 70%),
    #0a0a0a;
  color: var(--color-text);
}
:where(button:not(.btn)) { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
.btn { border-radius: var(--radius-full); box-shadow: var(--neo-out), 0 0 16px color-mix(in srgb, var(--color-brand) 30%, transparent); }
.btn--ghost { background: var(--neo-raise); box-shadow: var(--neo-out); }
.muted { color: var(--color-muted); }
.accent { color: var(--color-brand); }

/* lateral */
.side { position: sticky; top: 0; height: 100dvh; overflow-y: auto; scrollbar-width: none; padding: var(--space-lg) var(--space-md); display: flex; flex-direction: column; gap: var(--space-lg); border-right: 1px solid var(--color-line); background: rgb(10 10 10 / 0.6); }
.brand { display: flex; align-items: center; gap: var(--space-xs); font-size: var(--text-xl); font-weight: 800; color: inherit; text-decoration: none; }
.brand b { color: var(--color-brand); }
.brand-mark { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 10px; background: var(--color-brand); color: var(--color-on-brand); box-shadow: 0 0 20px var(--glow); }
.side-nav { display: flex; flex-direction: column; gap: 2px; }
.side-link { display: flex; align-items: center; gap: var(--space-sm); padding: 10px 12px; border-radius: var(--radius-sm); color: var(--color-text-2); font-size: var(--text-sm); }
.side-link:hover { background: var(--panel-2); color: var(--color-text); }
.side-link[aria-current="page"] { background: color-mix(in srgb, var(--color-brand) 14%, transparent); color: var(--color-brand-2); font-weight: 700; box-shadow: inset 3px 0 0 var(--color-brand); }
.side-box { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--panel); border: 1px solid var(--color-line); }
.side-box h3 { margin: 0; font-size: var(--text-sm); }
.side-box ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-xs); }
.side-game { display: flex; align-items: center; gap: var(--space-xs); font-size: var(--text-sm); }
.side-game > span:last-child { display: flex; flex-direction: column; }
.side-game small { color: var(--color-muted); font-size: var(--text-xs); }
.side-game-icon { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 50%; background: linear-gradient(135deg, var(--color-brand), var(--color-brand-deep)); color: var(--color-on-brand); font-size: 0.6rem; font-weight: 800; box-shadow: 0 0 12px var(--glow); }
.side-friend { position: relative; display: flex; flex-direction: column; gap: 4px; font-size: var(--text-xs); color: var(--color-text-2); }
.side-friend img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; object-position: center 25%; border-radius: var(--radius-sm); }
.side-friend-play { position: absolute; top: calc((100% - 1rem) / 2 - 9px); left: 50%; translate: -50% 0; color: #fff; filter: drop-shadow(0 0 6px #000); }

/* topo */
.main { min-width: 0; display: flex; flex-direction: column; }
.top { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: var(--space-lg); padding: var(--space-md) var(--space-xl); background: rgb(10 10 10 / 0.75); backdrop-filter: blur(12px); }
.crumb { margin: 0; font-size: var(--text-sm); color: var(--color-muted); }
.crumb b { color: var(--color-brand-2); }
.search { flex: 1; max-width: 22rem; display: flex; align-items: center; gap: var(--space-xs); height: 2.25rem; padding: 0 var(--space-sm); background: var(--panel-2); border: 1px solid var(--color-line); border-radius: var(--radius-btn); color: var(--color-muted); }
.search input { flex: 1; min-width: 0; background: none; border: 0; outline: none; color: var(--color-text); font: inherit; font-size: var(--text-sm); }
.top-actions { margin-left: auto; display: flex; align-items: center; gap: var(--space-xs); }

.cols { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; gap: var(--space-xl); padding: 0 var(--space-xl) var(--space-xl); }
.center { min-width: 0; display: flex; flex-direction: column; gap: var(--space-xl); }

/* hero */
.hero { position: relative; }
.hero-card { position: relative; height: clamp(17rem, 34vw, 22rem); border-radius: var(--radius-xl); overflow: hidden; background: linear-gradient(120deg, var(--color-brand-deep), #2a2a2a 60%, #0d0d0d); box-shadow: 0 30px 60px -30px var(--glow); }
.hero-card--empty { display: grid; }
.hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; mix-blend-mode: luminosity; opacity: 0.55; }
.hero-shade { position: absolute; inset: 0; background: linear-gradient(90deg, color-mix(in srgb, var(--color-brand-deep) 85%, #000) 0%, color-mix(in srgb, var(--color-brand-deep) 40%, transparent) 50%, transparent 80%); }
.hero-badge { position: absolute; top: var(--space-md); left: var(--space-md); display: grid; place-items: center; width: 4.5rem; height: 4.5rem; border-radius: 50%; background: var(--color-bg); border: 3px solid var(--color-brand); box-shadow: 0 0 24px var(--glow); line-height: 1; }
.hero-badge b { font-size: var(--text-lg); color: var(--color-brand-2); }
.hero-badge small { font-size: var(--text-xs); color: var(--color-muted); }
.hero-live { position: absolute; top: var(--space-md); right: var(--space-md); padding: 4px 12px; border-radius: var(--radius-full); background: rgb(0 0 0 / 0.5); font-size: var(--text-xs); font-weight: 700; }
.hero-live::before { content: ''; display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: var(--color-brand); box-shadow: 0 0 8px var(--color-brand); }
.hero-body { position: absolute; left: var(--space-xl); bottom: var(--space-xl); max-width: 26rem; display: flex; flex-direction: column; gap: var(--space-sm); align-items: flex-start; }
.hero-body h1 { margin: 0; font-size: clamp(1.75rem, 3.5vw, 2.75rem); line-height: 1.02; }
.hero-body p { margin: 0; color: rgb(255 255 255 / 0.8); font-size: var(--text-sm); }
.hero-body .btn { background: var(--color-bg); color: var(--color-brand-2); box-shadow: inset 0 0 0 1px var(--color-brand); }
.hero-nav { position: absolute; right: var(--space-md); bottom: var(--space-md); display: flex; gap: 6px; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.4s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* blocos */
.block { display: flex; flex-direction: column; gap: var(--space-md); }
.block-head { display: flex; align-items: center; justify-content: space-between; }
.block-head h2 { margin: 0; font-size: var(--text-lg); }
.see-all { font-size: var(--text-sm); color: var(--color-brand-2); }
.arrows { display: flex; gap: 6px; }
.arrow { display: grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: 50%; background: var(--panel-2); border: 1px solid var(--color-line); }
.arrow--brand { background: var(--color-brand); color: var(--color-on-brand); border-color: var(--color-brand); box-shadow: 0 0 14px var(--glow); }
.chip-live { align-self: flex-start; padding: 2px 8px; border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: 0.65rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }

/* grátis */
.video { display: flex; flex-direction: column; gap: var(--space-xs); }
.video-thumb { position: relative; aspect-ratio: 16 / 9; border-radius: var(--radius-lg); overflow: hidden; border: 1px solid var(--color-line); }
.video-thumb img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s; }
.video:hover img { transform: scale(1.04); }
.video-thumb .chip-live { position: absolute; top: 10px; right: 10px; }
.play { position: absolute; top: 50%; left: 50%; translate: -50% -50%; display: grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%; background: rgb(255 255 255 / 0.9); color: var(--color-bg); box-shadow: 0 0 0 8px rgb(255 255 255 / 0.2); }
.video-title { font-size: var(--text-sm); font-weight: 600; }
.video-title small { color: var(--color-brand-2); font-weight: 500; margin-left: 4px; }

/* vitrine */
.tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.tab { padding: 4px 12px; border-radius: var(--radius-full); background: var(--panel-2); font-size: var(--text-xs); color: var(--color-text-2); }
.tab[aria-selected="true"] { background: var(--color-brand); color: var(--color-on-brand); font-weight: 700; }
.shelf { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 2 * var(--space-md)) / 3); gap: var(--space-md); overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; padding-top: var(--space-lg); }
.promo { position: relative; height: 10rem; border-radius: var(--radius-lg); background: var(--panel); border: 1px solid var(--color-line); scroll-snap-align: start; overflow: visible; }
.promo--hot { background: linear-gradient(135deg, var(--color-brand-deep), #1f1f1f); border-color: transparent; box-shadow: 0 20px 40px -20px var(--glow); }
.promo img { position: absolute; right: 8px; bottom: 0; height: calc(100% + var(--space-lg)); aspect-ratio: 2 / 3; object-fit: cover; border-radius: var(--radius-md); box-shadow: -10px 10px 30px rgb(0 0 0 / 0.6); }
.promo-body { position: absolute; inset: var(--space-md) auto var(--space-md) var(--space-md); width: 52%; display: flex; flex-direction: column; gap: 4px; }
.promo-body strong { font-size: var(--text-sm); line-height: 1.2; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.promo-body small { color: var(--color-text-2); font-size: var(--text-xs); }
.promo-go { margin-top: auto; display: grid; place-items: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; background: var(--color-bg); color: var(--color-brand-2); }

/* partidas */
.versus { position: relative; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: var(--space-sm); padding: var(--space-lg) var(--space-md) var(--space-md); border-radius: var(--radius-lg); background: var(--panel); border: 1px solid var(--color-line); }
.versus:hover { border-color: var(--color-brand); }
.versus-tag { position: absolute; top: -9px; left: var(--space-md); }
.versus-side { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: var(--text-xs); color: var(--color-text-2); }
.versus-side img { width: 3rem; height: 3rem; border-radius: var(--radius-sm); object-fit: cover; }
.versus-slot { display: grid; place-items: center; width: 3rem; height: 3rem; border-radius: var(--radius-sm); background: linear-gradient(135deg, var(--color-brand-deep), #1f1f1f); font-weight: 800; }
.versus-score { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.versus-score b { font-size: var(--text-xl); letter-spacing: 0.1em; }
.versus-score small { font-size: 0.65rem; color: var(--color-muted); white-space: nowrap; }

/* CTA */
.cta { display: flex; align-items: center; justify-content: space-between; gap: var(--space-lg); padding: var(--space-xl); border-radius: var(--radius-xl); background: linear-gradient(110deg, var(--color-brand) 0%, var(--color-brand-deep) 45%, #1f1f1f 100%); color: var(--color-on-brand); box-shadow: 0 30px 60px -30px var(--glow); }
.cta p { margin: 0; }
.cta-small { font-size: var(--text-xl); font-weight: 700; }
.cta-big { font-size: clamp(2rem, 5vw, 3.25rem); font-weight: 900; line-height: 1; }
.cta-text { margin-top: var(--space-xs) !important; max-width: 24rem; font-size: var(--text-sm); }
.cta-play { display: grid; place-items: center; flex: none; width: 4.5rem; height: 4.5rem; border-radius: 50%; background: #fff; color: var(--color-bg); box-shadow: 0 0 0 12px rgb(255 255 255 / 0.25); }

/* direita */
.right { display: flex; flex-direction: column; gap: var(--space-md); }
.panel { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--panel); border: 1px solid var(--color-line); }
.panel-head { display: flex; align-items: center; gap: var(--space-xs); }
.panel-emoji { display: grid; place-items: center; width: 2.25rem; height: 2.25rem; border-radius: var(--radius-sm); background: var(--panel-2); font-size: 1.1rem; }
.panel-text { margin: 0; font-size: var(--text-xs); color: var(--color-muted); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.ranking { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.ranking li { display: grid; grid-template-columns: auto auto 1fr auto; align-items: center; gap: var(--space-xs); padding: 6px 8px; border-radius: var(--radius-sm); background: var(--panel-2); font-size: var(--text-xs); cursor: pointer; }
.ranking li:hover { outline: 1px solid var(--color-brand); }
.ranking--top { background: color-mix(in srgb, var(--color-brand) 18%, var(--panel-2)) !important; }
.ranking img { width: 1.5rem; height: 1.5rem; border-radius: 50%; object-fit: cover; }
.rank-pos { color: var(--color-muted); font-variant-numeric: tabular-nums; }
.rank-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rank-game { color: var(--color-brand-2); font-weight: 700; }

.foot { margin-top: auto; display: flex; align-items: center; gap: var(--space-lg); padding: var(--space-lg) var(--space-xl); border-top: 1px solid var(--color-line); background: rgb(0 0 0 / 0.3); }
.foot p { margin: 0; font-size: var(--text-xs); color: var(--color-muted); }

/* ===== acabamento neumórfico: superfícies elevadas, cantos grandes, brilho só no destaque ===== */
.dash {
  --neo-bg: #111111;
  --neo-raise: linear-gradient(160deg, #1c1c1c, #111111);
  --neo-out: 10px 10px 24px rgb(0 0 0 / 0.6), -6px -6px 18px rgb(255 255 255 / 0.025), inset 0 1px 0 rgb(255 255 255 / 0.05);
  --neo-in: inset 4px 4px 10px rgb(0 0 0 / 0.55), inset -3px -3px 8px rgb(255 255 255 / 0.03);
  --neo-glow: 0 0 22px color-mix(in srgb, var(--color-brand) 40%, transparent);
  background: radial-gradient(50rem 30rem at 80% -10%, color-mix(in srgb, var(--color-brand) 8%, transparent), transparent 70%), var(--neo-bg);
}
.side { background: var(--neo-bg); border-right: 0; box-shadow: 6px 0 24px rgb(0 0 0 / 0.4); }
.side-box, .panel, .versus, .promo:not(.promo--hot), .video-thumb, .featured {
  background: var(--neo-raise); border: 0; border-radius: var(--radius-xl); box-shadow: var(--neo-out);
}
.side-link { border-radius: var(--radius-full); }
.side-link[aria-current="page"] { background: var(--neo-raise); box-shadow: var(--neo-out), var(--neo-glow); color: var(--color-brand-2); }
.side-game-icon, .panel-emoji, .brand-mark { background: var(--neo-raise); color: var(--color-brand); box-shadow: var(--neo-out); }
.search { background: var(--neo-bg); border: 0; border-radius: var(--radius-full); box-shadow: var(--neo-in); }
.top { background: rgb(17 17 17 / 0.8); }
.top .icon-btn { border-radius: 50%; background: var(--neo-raise); box-shadow: var(--neo-out); }
.arrow { background: var(--neo-raise); border: 0; box-shadow: var(--neo-out); }
.arrow--brand { background: var(--neo-raise); color: var(--color-brand); box-shadow: var(--neo-out), var(--neo-glow); }
/* abas como controle segmentado afundado, opção ativa em pílula com brilho */
.tabs { align-self: flex-start; gap: 2px; padding: 4px; border-radius: var(--radius-full); background: var(--neo-bg); box-shadow: var(--neo-in); }
.tab { background: none; padding: 6px 14px; }
.tab[aria-selected="true"] { background: var(--color-brand); color: var(--color-on-brand); box-shadow: var(--neo-glow); }
.ranking li { background: var(--neo-bg); box-shadow: var(--neo-in); border-radius: var(--radius-full); }
.ranking--top { box-shadow: var(--neo-in), inset 0 0 0 1px color-mix(in srgb, var(--color-brand) 50%, transparent) !important; }
.versus-slot { border-radius: var(--radius-md); box-shadow: var(--neo-in); background: var(--neo-bg); color: var(--color-brand-2); }
.versus-side img { border-radius: var(--radius-md); box-shadow: var(--neo-out); }
.hero-card { border-radius: var(--radius-xl); box-shadow: var(--neo-out), 0 30px 60px -30px var(--glow); }
.hero-badge { background: var(--neo-bg); box-shadow: var(--neo-out), var(--neo-glow); border-color: transparent; }
.hero-badge::before { content: ''; position: absolute; inset: -6px; border-radius: 50%; border: 3px solid transparent; border-top-color: var(--color-brand); border-right-color: var(--color-brand); rotate: 20deg; filter: drop-shadow(0 0 6px var(--color-brand)); }
.cta-play, .play { box-shadow: var(--neo-out), 0 0 0 10px rgb(255 255 255 / 0.12); }
.foot { background: var(--neo-bg); border-top: 0; box-shadow: 0 -6px 20px rgb(0 0 0 / 0.35); }
.greet { display: flex; flex-direction: column; gap: 2px; }
.greet-eyebrow { margin: 0; display: flex; align-items: center; gap: var(--space-xs); font-size: var(--text-xs); letter-spacing: 0.3em; text-transform: uppercase; color: var(--color-muted); }
.greet-eyebrow::before { content: ''; width: 1.5rem; height: 3px; border-radius: 2px; background: var(--color-brand); box-shadow: 0 0 8px var(--color-brand); }
.greet h1 { margin: 0; font-size: clamp(1.75rem, 3vw, 2.5rem); letter-spacing: -0.02em; }
.greet h1 span { color: var(--color-brand); text-shadow: 0 0 18px color-mix(in srgb, var(--color-brand) 50%, transparent); }
.greet p { margin: 0; color: var(--color-text-2); }

@media (max-width: 72rem) {
  .cols { grid-template-columns: 1fr; }
  .right { display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
}
@media (max-width: 56rem) {
  .dash { grid-template-columns: 1fr; }
  .side { display: none; }
  .top, .cols { padding-left: var(--space-md); padding-right: var(--space-md); }
  .shelf { grid-auto-columns: 75%; }
  .two { grid-template-columns: 1fr; }
  .crumb { display: none; }
}
</style>
