<script setup lang="ts">
import { moderation } from '@/services/remote/moderation'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Bell, Bookmark, CalendarDays, ChevronLeft, ChevronRight, Clock, Gamepad2, ImagePlus, Link2, Lock, MapPin, Mic, MicOff, Monitor, Pencil,
  Shield, ShieldCheck, Sparkles, Trash2, Trophy, Users, UsersRound, X,
} from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import EloBadge from '@/shared/components/EloBadge.vue'
import ReputationPanel from '@/shared/components/ReputationPanel.vue'
import { achievements } from '@/domain/achievements'
import { gameLabel } from '@/domain/games'
import { effectiveStatus } from '@/domain/parties'
import { dayLabel } from '@/domain/time'
import { ME } from '@/domain/types'
import { db } from '@/services/local/db'
import { PRESENCE_LABEL } from '@/services/availability.service'
import { MAX_PHOTOS, useFinduo } from '@/stores/finduo'
import { readPhoto } from '@/shared/lib/photo'
import { fade, haptic } from '@/shared/lib/motion'
import { confirmAction, simulatedLoad } from '@/shared/composables/feedback'

const store = useFinduo()
const router = useRouter()
async function logout() {
  if (!(await confirmAction({ title: 'Sair da conta?', body: 'Seus dados continuam neste aparelho.', confirm: 'Sair' }))) return
  store.signOut()
  router.replace('/entrar')
}
const p = computed(() => store.profile)
const name = computed(() => p.value.tag || 'Sem nick')
const initials = computed(() => name.value.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?')

/* quanto do perfil já está preenchido */
const checklist = computed(() => [
  { done: !!p.value.photo, label: 'Foto principal' },
  { done: p.value.tag.trim().length >= 3, label: 'Nick' },
  { done: !!p.value.bio.trim(), label: 'Bio' },
  { done: !!p.value.region.trim(), label: 'Cidade' },
  { done: p.value.styles.length > 0, label: 'Estilo de jogo' },
  { done: p.value.goals.length > 0, label: 'Objetivos' },
  { done: p.value.photos.length >= 2, label: '2 fotos na galeria' },
])
const completion = computed(() => Math.round((checklist.value.filter((c) => c.done).length / checklist.value.length) * 100))
const missing = computed(() => checklist.value.filter((c) => !c.done).map((c) => c.label))

/* estatísticas reais (locais) */
const played = computed(() => db.parties.filter((x) => x.participants.includes(ME) && effectiveStatus(x) === 'finalizada').sort((a, b) => b.date.localeCompare(a.date)))
const myCommunities = computed(() => db.communities.filter((c) => c.members.includes(ME)))
const myTeams = computed(() => db.teams.filter((t) => t.members.some((m) => m.userId === ME)))
const badges = computed(() =>
  achievements({
    matches: db.conversations.filter((c) => c.kind === 'match').length,
    conversations: db.conversations.filter((c) => c.messages.some((m) => m.from === ME)).length,
    partiesPlayed: played.value.length,
    partiesHosted: db.parties.filter((x) => x.hostId === ME).length,
    communities: myCommunities.value.length,
    communitiesOwned: db.communities.filter((c) => c.ownerId === ME).length,
    teams: myTeams.value.length,
    posts: db.posts.filter((x) => x.authorId === ME).length,
    reviewsGiven: db.reviews.filter((r) => r.fromId === ME).length,
  }),
)
const unlocked = computed(() => badges.value.filter((b) => b.unlocked).length)
const hours = computed(() => p.value.games.map((g) => ({ game: g.game, h: p.value.hours[g.game] ?? 0 })))
const maxHours = computed(() => Math.max(1, ...hours.value.map((x) => x.h)))
const ids = computed(() => Object.entries(p.value.ids).filter(([, v]) => v))
const ID_LABEL: Record<string, string> = { riot: 'Riot ID', steam: 'Steam', epic: 'Epic', battletag: 'BattleTag', discord: 'Discord' }

/* galeria: adicionar direto daqui */
const photoError = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
async function addPhotos(e: Event) {
  const input = e.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  photoError.value = ''
  for (const f of files) {
    if (p.value.photos.length >= MAX_PHOTOS) { photoError.value = `O limite é ${MAX_PHOTOS} fotos.`; break }
    try { store.addPhoto(await readPhoto(f, 720, 1.25)) } catch (err) { photoError.value = err instanceof Error ? err.message : 'Não deu pra abrir essa imagem.' }
  }
  if (files.length) haptic(12)
}

/* visualizador de fotos */
const viewing = ref<number | null>(null)
const prev = () => { if (viewing.value !== null) viewing.value = (viewing.value + p.value.photos.length - 1) % p.value.photos.length }
const next = () => { if (viewing.value !== null) viewing.value = (viewing.value + 1) % p.value.photos.length }
function removeViewing() {
  if (viewing.value === null) return
  store.removePhoto(viewing.value)
  viewing.value = p.value.photos.length ? Math.min(viewing.value, p.value.photos.length - 1) : null
}
function onKey(e: KeyboardEvent) {
  if (viewing.value === null) return
  if (e.key === 'Escape') viewing.value = null
  else if (e.key === 'ArrowLeft') prev()
  else if (e.key === 'ArrowRight') next()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const BASE_SHORTCUTS = [
  { to: '/disponibilidade', icon: CalendarDays, label: 'Agenda e disponibilidade' },
  { to: '/feed?salvos=1', icon: Bookmark, label: 'Posts salvos' },
  { to: '/amigos', icon: Users, label: 'Amigos e busca por nick' },
  { to: '/perfil/integracoes', icon: Link2, label: 'Integrações (Discord, Steam, Riot)' },
  { to: '/perfil/privacidade', icon: ShieldCheck, label: 'Privacidade, bloqueios e dados' },
  { to: '/notificacoes', icon: Bell, label: 'Notificações' },
]
const SHORTCUTS = computed(() => (moderation.isAdmin ? [...BASE_SHORTCUTS, { to: '/moderacao', icon: ShieldCheck, label: 'Moderação (denúncias)' }] : BASE_SHORTCUTS))

const load = simulatedLoad()
</script>

<template>
  <AppHeader title="Perfil">
    <RouterLink to="/perfil/editar" class="btn btn--ghost btn--sm"><Pencil :size="16" aria-hidden="true" /> Editar</RouterLink>
  </AppHeader>

  <main v-if="load.loading" class="page"><LoadingSkeleton variant="profile" :rows="2" /></main>
  <main v-else class="page">
    <!-- capa: é assim que os outros te veem -->
    <section class="hero" :style="p.accent && store.isPlus ? { '--accent': p.accent } : undefined" :class="{ 'hero--accent': p.accent && store.isPlus }" aria-label="Seu card">
      <img v-if="p.photo" :src="p.photo" alt="" class="hero-img" />
      <div v-else class="hero-empty" aria-hidden="true">{{ initials }}</div>
      <div class="hero-shade" aria-hidden="true" />
      <div class="hero-info">
        <RouterLink to="/agora" class="hero-status"><StatusIndicator :status="store.presence.status" /> {{ PRESENCE_LABEL[store.presence.status] }}</RouterLink>
        <h2 class="hero-name">{{ name }}</h2>
        <p class="hero-sub">
          <span v-if="p.region"><MapPin :size="14" aria-hidden="true" /> {{ p.region }}</span>
          <span><Monitor :size="14" aria-hidden="true" /> {{ p.platform }}</span>
          <span><component :is="p.mic ? Mic : MicOff" :size="14" aria-hidden="true" /> {{ p.mic ? 'Com mic' : 'Só chat' }}</span>
        </p>
      </div>
      <RouterLink v-if="!p.photo" to="/perfil/editar" class="hero-cta">Adicionar foto</RouterLink>
    </section>

    <section v-if="completion < 100" class="panel">
      <div class="section-head">
        <p><strong>Perfil {{ completion }}% completo</strong></p>
        <RouterLink to="/perfil/editar" class="link-btn small">Completar</RouterLink>
      </div>
      <div class="bar" role="progressbar" :aria-valuenow="completion" aria-valuemin="0" aria-valuemax="100" aria-label="Perfil completo"><span :style="{ width: `${completion}%` }" /></div>
      <p class="muted small">Falta: {{ missing.join(', ') }}</p>
    </section>

    <section v-if="p.bio" class="section">
      <h3 class="section-title">Sobre</h3>
      <p class="bio">{{ p.bio }}</p>
    </section>

    <section class="section" aria-labelledby="elo-title">
      <h3 id="elo-title" class="section-title">Jogos e elo</h3>
      <ul class="item-list">
        <li v-for="g in p.games" :key="g.game" class="item">
          <GameBadge :game="g.game" />
          <span class="item-main"><span class="item-title">{{ gameLabel(g.game) }}</span><span v-if="g.role" class="item-meta">{{ g.role }}</span></span>
          <EloBadge :rank="g.rank" :game="g.game" />
        </li>
      </ul>
    </section>

    <section class="section" aria-labelledby="style-title">
      <h3 id="style-title" class="section-title">Estilo, objetivos e gostos</h3>
      <ul class="tags">
        <li class="tag tag--brand">{{ p.vibe }}</li>
        <li v-for="s in p.styles.filter((x) => x !== p.vibe)" :key="s" class="tag tag--brand">{{ s }}</li>
        <li v-for="g in p.goals" :key="g" class="tag tag--goal">{{ g }}</li>
      </ul>
      <ul v-if="p.interests.length" class="tags">
        <li v-for="i in p.interests" :key="i" class="tag tag--brand">{{ i }}</li>
      </ul>
      <ul class="tags">
        <li v-for="s in p.schedule" :key="s" class="tag tag--brand"><Clock :size="13" aria-hidden="true" /> {{ s }}</li>
      </ul>
      <ul v-if="ids.length" class="tags">
        <li v-for="[k, v] in ids" :key="k" class="tag"><Gamepad2 :size="12" aria-hidden="true" /> {{ ID_LABEL[k] }}: {{ v }}</li>
      </ul>
    </section>

    <!-- estatísticas -->
    <section class="section" aria-labelledby="stats-title">
      <h3 id="stats-title" class="section-title">Estatísticas</h3>
      <div class="stats">
        <div class="stat"><span class="stat-num">{{ played.length }}</span><span class="stat-lbl">partidas jogadas</span></div>
        <div class="stat"><span class="stat-num">{{ myCommunities.length }}</span><span class="stat-lbl">comunidades</span></div>
        <div class="stat"><span class="stat-num">{{ myTeams.length }}</span><span class="stat-lbl">times</span></div>
        <div class="stat"><span class="stat-num">{{ unlocked }}/{{ badges.length }}</span><span class="stat-lbl">conquistas</span></div>
      </div>
      <div class="panel">
        <p class="strong small">Horas jogadas</p>
        <p v-if="!hours.some((h) => h.h)" class="muted small">Você ainda não informou suas horas. <RouterLink to="/perfil/editar" class="link-btn">Informar</RouterLink></p>
        <ul v-else class="hours">
          <li v-for="h in hours" :key="h.game">
            <span class="h-name">{{ gameLabel(h.game) }}</span>
            <span class="h-bar"><span :style="{ width: `${(h.h / maxHours) * 100}%` }" /></span>
            <span class="h-val">{{ h.h }} h</span>
          </li>
        </ul>
        <p class="hint">Informado por você. Horas oficiais chegam com as integrações.</p>
      </div>
      <ul class="achievements">
        <li v-for="b in badges" :key="b.id" class="ach" :class="{ on: b.unlocked }" :title="b.text">
          <component :is="b.unlocked ? Trophy : Lock" :size="16" aria-hidden="true" />
          <span class="ach-title">{{ b.title }}</span>
          <span class="visually-hidden">{{ b.unlocked ? 'desbloqueada' : 'bloqueada' }}: {{ b.text }}</span>
        </li>
      </ul>
    </section>

    <section class="section" aria-labelledby="hist-title">
      <div class="section-head">
        <h3 id="hist-title" class="section-title">Histórico de partidas</h3>
        <RouterLink to="/partidas?aba=historico" class="link-btn small">Ver tudo</RouterLink>
      </div>
      <p v-if="!played.length" class="muted small">Nenhuma partida finalizada ainda.</p>
      <ul v-else class="item-list">
        <li v-for="x in played.slice(0, 3)" :key="x.id">
          <RouterLink :to="`/partidas/${x.id}`" class="item">
            <GameBadge :game="x.game" size="sm" />
            <span class="item-main"><span class="item-title">{{ x.title }}</span><span class="item-meta">{{ dayLabel(x.date) }} · {{ x.participants.length }} jogadores <span v-if="x.demo" class="demo-tag">demo</span></span></span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <ReputationPanel :user-id="ME" />

    <section class="section" aria-labelledby="social-title">
      <h3 id="social-title" class="section-title">Comunidades e times</h3>
      <div class="row-wrap">
        <RouterLink v-for="c in myCommunities" :key="c.id" :to="`/comunidades/${c.id}`" class="tag link-tag">{{ c.emoji }} {{ c.name }}</RouterLink>
        <RouterLink v-for="t in myTeams" :key="t.id" :to="`/times/${t.id}`" class="tag link-tag"><Shield :size="12" aria-hidden="true" /> {{ t.name }} [{{ t.tag }}]</RouterLink>
        <RouterLink v-if="!myCommunities.length" to="/comunidades" class="link-btn small"><UsersRound :size="14" aria-hidden="true" /> Achar comunidades</RouterLink>
        <RouterLink v-if="!myTeams.length" to="/times" class="link-btn small"><Users :size="14" aria-hidden="true" /> Ver vagas em times</RouterLink>
      </div>
    </section>

    <!-- fotos -->
    <section class="section" aria-labelledby="photos-title">
      <div class="section-head">
        <h3 id="photos-title" class="section-title">Fotos</h3>
        <span class="muted small">{{ p.photos.length }}/{{ MAX_PHOTOS }}</span>
      </div>
      <ul class="gallery">
        <li v-for="(src, i) in p.photos" :key="i">
          <button class="tile" :aria-label="`Abrir foto ${i + 1}`" @click="viewing = i"><img :src="src" alt="" loading="lazy" /></button>
        </li>
        <li v-if="p.photos.length < MAX_PHOTOS">
          <button class="tile tile--add" @click="fileInput?.click()"><ImagePlus :size="24" aria-hidden="true" /><span>Adicionar</span></button>
        </li>
      </ul>
      <input ref="fileInput" type="file" accept="image/*" multiple class="visually-hidden" tabindex="-1" @change="addPhotos" />
      <p v-if="photoError" class="field-error" role="alert">{{ photoError }}</p>
    </section>

    <nav class="section" aria-label="Atalhos">
      <h3 class="section-title">Configurações</h3>
      <ul class="item-list shortcuts">
        <li v-for="s in SHORTCUTS" :key="s.to">
          <RouterLink :to="s.to" class="item"><span class="sc-ico"><component :is="s.icon" :size="18" aria-hidden="true" /></span><span class="item-main item-title">{{ s.label }}</span><ChevronRight :size="18" class="muted" aria-hidden="true" /></RouterLink>
        </li>
      </ul>
    </nav>

    <section class="account">
      <RouterLink to="/plus" class="plan">
        <span class="plan-icon" aria-hidden="true"><Sparkles :size="18" /></span>
        <span class="item-main">
          <span class="plan-name">Plano {{ store.isPlus ? 'Plus' : 'Grátis' }} <span class="demo-tag">demonstração</span></span>
          <span class="muted small">{{ store.isPlus ? 'Filtros avançados, histórico, jogos ilimitados e mais' : `Até ${store.gameLimit} jogos no perfil · ver o que o Plus libera` }}</span>
        </span>
        <ChevronRight :size="18" class="muted" aria-hidden="true" />
      </RouterLink>
      <p v-if="store.account" class="muted small email">Conectado como {{ store.account.email }}</p>
      <button class="btn btn--danger btn--block" @click="logout">Sair da conta</button>
    </section>
  </main>

  <Transition :css="false" @enter="fade.enter" @leave="fade.leave">
    <div v-if="viewing !== null && p.photos[viewing]" class="viewer" role="dialog" aria-modal="true" aria-label="Foto" @click.self="viewing = null">
      <img :src="p.photos[viewing]" alt="" class="viewer-img" />
      <div class="viewer-top">
        <span class="viewer-count">{{ viewing + 1 }} / {{ p.photos.length }}</span>
        <div class="viewer-actions">
          <button class="icon-btn glass" aria-label="Apagar foto" @click="removeViewing"><Trash2 :size="20" aria-hidden="true" /></button>
          <button class="icon-btn glass" aria-label="Fechar" @click="viewing = null"><X :size="22" aria-hidden="true" /></button>
        </div>
      </div>
      <template v-if="p.photos.length > 1">
        <button class="icon-btn glass nav nav--prev" aria-label="Foto anterior" @click="prev"><ChevronLeft :size="24" aria-hidden="true" /></button>
        <button class="icon-btn glass nav nav--next" aria-label="Próxima foto" @click="next"><ChevronRight :size="24" aria-hidden="true" /></button>
      </template>
    </div>
  </Transition>
</template>

<style scoped>
.hero { position: relative; aspect-ratio: 4 / 4.6; border-radius: var(--radius-xl); overflow: hidden; background: var(--color-surface-2); }
.hero--accent { box-shadow: 0 0 0 3px var(--accent), 0 20px 50px -20px var(--accent); }
.hero-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-empty { position: absolute; inset: 0; display: grid; place-items: center; font-size: 5rem; font-weight: 800; color: var(--color-muted); background: var(--color-surface-2); }
.hero--accent .hero-empty { background: linear-gradient(135deg, var(--accent), #000); }
.hero-shade { position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 50%, rgb(0 0 0 / 0.85)); }
.hero-info { position: absolute; left: 0; right: 0; bottom: 0; padding: var(--space-lg); display: grid; gap: var(--space-2xs); color: #fff; }
.hero-status { justify-self: start; display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border-radius: var(--radius-full); background: rgb(0 0 0 / 0.45); color: #fff; font-size: var(--text-xs); font-weight: 600; text-decoration: none; --ring: transparent; }
.hero-name { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; overflow-wrap: anywhere; }
.hero-sub { display: flex; flex-wrap: wrap; gap: var(--space-2xs) var(--space-md); font-size: var(--text-sm); color: rgb(255 255 255 / 0.85); }
.hero-sub span { display: inline-flex; align-items: center; gap: 4px; }
.hero-cta { position: absolute; top: var(--space-md); right: var(--space-md); padding: var(--space-2xs) var(--space-sm); border-radius: var(--radius-btn); background: rgb(0 0 0 / 0.4); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); color: #fff; font-size: var(--text-sm); font-weight: 600; text-decoration: none; }
.bar { height: 6px; border-radius: var(--radius-full); background: var(--color-surface-3); overflow: hidden; }
.bar span { display: block; height: 100%; border-radius: inherit; background: var(--gradient-brand); transition: width var(--dur-short) var(--ease-out); }
.bio { color: var(--color-text-2); line-height: 1.6; white-space: pre-line; }
.tag { display: inline-flex; align-items: center; gap: 4px; }
.link-tag { text-decoration: none; }
.stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-xs); }
.stat { display: grid; justify-items: center; gap: 2px; padding: var(--space-sm) var(--space-2xs); border-radius: var(--radius-md); background: var(--color-surface); text-align: center; }
.stat-num { font-size: var(--text-xl); font-weight: 800; }
.stat-lbl { font-size: 0.6875rem; color: var(--color-muted); line-height: 1.2; }
.hours { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.hours li { display: grid; grid-template-columns: 7rem 1fr 3rem; align-items: center; gap: var(--space-xs); font-size: var(--text-xs); }
.h-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--color-text-2); }
.h-bar { height: 6px; border-radius: var(--radius-full); background: var(--color-surface-3); overflow: hidden; }
.h-bar span { display: block; height: 100%; border-radius: inherit; background: var(--gradient-brand); }
.h-val { text-align: right; font-weight: 700; }
.achievements { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: var(--space-xs); }
.ach { display: flex; align-items: center; gap: 6px; padding: var(--space-xs) var(--space-sm); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-muted); font-size: var(--text-xs); font-weight: 600; }
.ach.on { color: #fde68a; background: color-mix(in srgb, var(--color-undo) 12%, var(--color-surface)); }
.ach-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sc-ico { flex: none; width: 2.25rem; height: 2.25rem; display: grid; place-items: center; border-radius: var(--radius-md); background: var(--color-surface-2); color: var(--color-brand-2); }
.shortcuts .item-title { font-weight: 500; }
.account { display: grid; gap: var(--space-sm); padding-top: var(--space-sm); }
.plan { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); color: inherit; text-decoration: none; border: 1px solid var(--color-line); }
.plan-icon { flex: none; width: 2.5rem; height: 2.5rem; display: grid; place-items: center; border-radius: var(--radius-btn); background: #000; color: var(--color-brand-2); }
.plan-name { font-weight: 600; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.email { text-align: center; margin-top: var(--space-sm); overflow-wrap: anywhere; }
.gallery { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-xs); }
.tile { display: block; width: 100%; aspect-ratio: 4 / 5; padding: 0; border: 0; border-radius: var(--radius-btn); overflow: hidden; background: var(--color-surface-2); cursor: pointer; }
.tile img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform var(--dur-short) var(--ease-out); }
.tile:hover img { transform: scale(1.04); }
.tile--add { display: grid; place-content: center; justify-items: center; gap: var(--space-2xs); color: var(--color-muted); border: 1.5px dashed var(--color-line-strong); background: transparent; font-size: var(--text-xs); font-weight: 500; }
.tile--add:hover { color: var(--color-text); border-color: var(--color-brand-2); }
.viewer { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgb(0 0 0 / 0.94); }
.viewer-img { max-width: min(100vw, var(--app-width)); max-height: 100dvh; object-fit: contain; }
.viewer-top { position: absolute; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: calc(env(safe-area-inset-top) + var(--space-sm)) var(--space-md); }
.viewer-count { color: #fff; font-size: var(--text-sm); font-weight: 600; }
.viewer-actions { display: flex; gap: var(--space-xs); }
.glass { background: rgb(255 255 255 / 0.12); color: #fff; }
.glass:hover { background: rgb(255 255 255 / 0.22); }
.nav { position: absolute; top: 50%; translate: 0 -50%; }
.nav--prev { left: var(--space-sm); }
.nav--next { right: var(--space-sm); }
</style>
