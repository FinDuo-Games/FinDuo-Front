<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, ChevronRight, Clock, ImagePlus, MapPin, Mic, MicOff, Monitor, Pencil, Trash2, X } from 'lucide-vue-next'
import { gameLabel, gameShort } from '@/domain/games'
import { MAX_PHOTOS, useFinduo } from '@/stores/finduo'
import { readPhoto } from '@/shared/lib/photo'
import { fade, haptic } from '@/shared/lib/motion'

const store = useFinduo()
const router = useRouter()
function logout() {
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
  { done: p.value.interests.length >= 3, label: '3 gostos' },
  { done: p.value.photos.length >= 2, label: '2 fotos na galeria' },
])
const completion = computed(() => Math.round((checklist.value.filter((c) => c.done).length / checklist.value.length) * 100))
const missing = computed(() => checklist.value.filter((c) => !c.done).map((c) => c.label))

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
</script>

<template>
  <header class="topbar">
    <h1>Perfil</h1>
    <RouterLink to="/perfil/editar" class="btn btn--ghost btn--sm"><Pencil :size="16" aria-hidden="true" /> Editar</RouterLink>
  </header>

  <main class="page">
    <!-- capa: é assim que os outros te veem -->
    <section class="hero" aria-label="Seu card">
      <img v-if="p.photo" :src="p.photo" alt="" class="hero-img" />
      <div v-else class="hero-empty" aria-hidden="true">{{ initials }}</div>
      <div class="hero-shade" aria-hidden="true" />
      <div class="hero-info">
        <h2 class="hero-name">{{ name }}</h2>
        <p class="hero-sub">
          <span v-if="p.region"><MapPin :size="14" aria-hidden="true" /> {{ p.region }}</span>
          <span><Monitor :size="14" aria-hidden="true" /> {{ p.platform }}</span>
          <span><component :is="p.mic ? Mic : MicOff" :size="14" aria-hidden="true" /> {{ p.mic ? 'Com mic' : 'Só chat' }}</span>
        </p>
      </div>
      <RouterLink v-if="!p.photo" to="/perfil/editar" class="hero-cta">Adicionar foto</RouterLink>
    </section>

    <!-- progresso -->
    <section v-if="completion < 100" class="progress-card">
      <div class="progress-top">
        <p><strong>Perfil {{ completion }}% completo</strong></p>
        <RouterLink to="/perfil/editar" class="link">Completar</RouterLink>
      </div>
      <div class="bar" role="progressbar" :aria-valuenow="completion" aria-valuemin="0" aria-valuemax="100" aria-label="Perfil completo">
        <span :style="{ width: `${completion}%` }" />
      </div>
      <p class="muted small">Falta: {{ missing.join(', ') }}</p>
    </section>

    <!-- sobre -->
    <section v-if="p.bio" class="block">
      <h3 class="section-title">Sobre</h3>
      <p class="bio">{{ p.bio }}</p>
    </section>

    <!-- elo -->
    <section class="block" aria-labelledby="elo-title">
      <h3 id="elo-title" class="section-title">Elo nos jogos</h3>
      <ul class="games">
        <li v-for="g in p.games" :key="g.game" class="game">
          <span class="game-badge" aria-hidden="true">{{ gameShort(g.game) }}</span>
          <span class="game-main">
            <span class="game-name">{{ gameLabel(g.game) }}</span>
            <span v-if="g.role" class="game-role">{{ g.role }}</span>
          </span>
          <span v-if="g.rank" class="game-rank">{{ g.rank }}</span>
        </li>
      </ul>
    </section>

    <!-- gostos -->
    <section class="block" aria-labelledby="likes-title">
      <h3 id="likes-title" class="section-title">Gostos</h3>
      <ul v-if="p.interests.length" class="tags">
        <li v-for="i in p.interests" :key="i" class="tag tag--brand">{{ i }}</li>
      </ul>
      <p v-else class="muted small">Nenhum gosto ainda. <RouterLink to="/perfil/editar" class="link">Escolher</RouterLink></p>
      <ul class="tags">
        <li class="tag">{{ p.vibe }}</li>
        <li v-for="s in p.schedule" :key="s" class="tag"><Clock :size="13" aria-hidden="true" /> {{ s }}</li>
      </ul>
    </section>

    <!-- fotos -->
    <section class="block" aria-labelledby="photos-title">
      <div class="block-head">
        <h3 id="photos-title" class="section-title">Fotos</h3>
        <span class="muted small">{{ p.photos.length }}/{{ MAX_PHOTOS }}</span>
      </div>
      <ul class="gallery">
        <li v-for="(src, i) in p.photos" :key="i">
          <button class="tile" :aria-label="`Abrir foto ${i + 1}`" @click="viewing = i">
            <img :src="src" alt="" loading="lazy" />
          </button>
        </li>
        <li v-if="p.photos.length < MAX_PHOTOS">
          <button class="tile tile--add" @click="fileInput?.click()">
            <ImagePlus :size="24" aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </li>
      </ul>
      <input ref="fileInput" type="file" accept="image/*" multiple class="visually-hidden" tabindex="-1" @change="addPhotos" />
      <p v-if="photoError" class="field-error" role="alert">{{ photoError }}</p>
    </section>

    <section class="account">
      <p v-if="store.account" class="muted small">Conectado como {{ store.account.email }}</p>
      <button class="btn btn--danger btn--block" @click="logout">Sair da conta</button>
    </section>
  </main>

  <!-- visualizador -->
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
.small { font-size: var(--text-sm); }
.account { display: grid; gap: var(--space-sm); justify-items: center; padding-top: var(--space-md); }
.link { color: var(--color-brand-2); font-weight: 600; font-size: var(--text-sm); text-decoration: none; }

.hero { position: relative; aspect-ratio: 4 / 5; border-radius: var(--radius-xl); overflow: hidden; background: var(--color-surface-2); }
.hero-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-empty { position: absolute; inset: 0; display: grid; place-items: center; font-size: 5rem; font-weight: 800; color: rgb(255 255 255 / 0.85); background: var(--gradient-brand); }
.hero-shade { position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 50%, rgb(0 0 0 / 0.85)); }
.hero-info { position: absolute; left: 0; right: 0; bottom: 0; padding: var(--space-lg); display: grid; gap: var(--space-2xs); color: #fff; }
.hero-name { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; overflow-wrap: anywhere; }
.hero-sub { display: flex; flex-wrap: wrap; gap: var(--space-2xs) var(--space-md); font-size: var(--text-sm); color: rgb(255 255 255 / 0.85); }
.hero-sub span { display: inline-flex; align-items: center; gap: 4px; }
.hero-cta {
  position: absolute; top: var(--space-md); right: var(--space-md);
  padding: var(--space-2xs) var(--space-sm); border-radius: var(--radius-btn);
  background: rgb(0 0 0 / 0.4); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  color: #fff; font-size: var(--text-sm); font-weight: 600; text-decoration: none;
}

.progress-card { display: grid; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.progress-top { display: flex; justify-content: space-between; align-items: center; gap: var(--space-sm); }
.bar { height: 6px; border-radius: var(--radius-full); background: var(--color-surface-3); overflow: hidden; }
.bar span { display: block; height: 100%; border-radius: inherit; background: var(--gradient-brand); transition: width var(--dur-short) var(--ease-out); }

.block { display: grid; gap: var(--space-sm); }
.block-head { display: flex; justify-content: space-between; align-items: baseline; }
.bio { color: var(--color-text-2); line-height: 1.6; white-space: pre-line; }

.games { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-xs); }
.game { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.game-badge {
  flex: none; width: 2.75rem; height: 2.75rem; display: grid; place-items: center;
  border-radius: var(--radius-md); background: color-mix(in srgb, var(--color-brand) 22%, var(--color-surface-2));
  color: var(--color-brand-2); font-size: var(--text-xs); font-weight: 800; letter-spacing: 0.02em;
}
.game-main { flex: 1; min-width: 0; display: grid; }
.game-name { font-weight: 600; overflow-wrap: anywhere; }
.game-role { color: var(--color-muted); font-size: var(--text-sm); }
.game-rank { flex: none; padding: var(--space-2xs) var(--space-sm); border-radius: var(--radius-full); background: var(--gradient-brand); color: #fff; font-size: var(--text-sm); font-weight: 700; }

.tag { display: inline-flex; align-items: center; gap: 4px; }
.tag--brand { background: color-mix(in srgb, var(--color-brand) 24%, transparent); color: #ddd6fe; }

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
