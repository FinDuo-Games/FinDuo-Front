<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Camera, ChevronLeft, ImagePlus, X } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import GamePicker from '@/shared/components/GamePicker.vue'
import { gameLabel } from '@/domain/games'
import { MAX_PHOTOS, useFinduo, type Profile } from '@/stores/finduo'
import { readPhoto } from '@/shared/lib/photo'
import { animate, haptic, reduceMotion } from '@/shared/lib/motion'
import { celebrate } from '@/shared/lib/celebrate'

const store = useFinduo()
const router = useRouter()

/* rascunho do perfil; só vai pro store no fim */
const draft = ref<Profile>(JSON.parse(JSON.stringify(store.profile)))

const STEPS = ['foto', 'jogos', 'bio', 'fotos'] as const
type Step = (typeof STEPS)[number] | 'pronto'
const step = ref<Step>('foto')
const index = computed(() => (step.value === 'pronto' ? STEPS.length : STEPS.indexOf(step.value)))
let dir = 1

function go(to: Step) {
  dir = (to === 'pronto' ? STEPS.length : STEPS.indexOf(to)) >= index.value ? 1 : -1
  step.value = to
  window.scrollTo({ top: 0 })
}
const next = () => go(index.value + 1 < STEPS.length ? STEPS[index.value + 1] : 'pronto')
const back = () => { if (index.value > 0) go(STEPS[index.value - 1]) }

/* transição entre etapas: desliza pro lado (com segurança se a animação pausar em segundo plano) */
const once = (fn: () => void) => { let called = false; return () => { if (!called) { called = true; fn() } } }
function enter(el: Element, done: () => void) {
  if (reduceMotion()) return done()
  const end = once(() => { ;(el as HTMLElement).style.transform = ''; (el as HTMLElement).style.opacity = ''; done() })
  animate(el, { opacity: [0, 1], x: [dir * 48, 0] }, { type: 'spring', stiffness: 420, damping: 36 }).finished.then(end)
  window.setTimeout(end, 700)
}
function leave(el: Element, done: () => void) {
  if (reduceMotion()) return done()
  const end = once(done)
  animate(el, { opacity: 0, x: dir * -48 }, { duration: 0.14 }).finished.then(end)
  window.setTimeout(end, 300)
}

/* ---------- 1. foto ---------- */
const photoError = ref('')
async function pickMain(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  photoError.value = ''
  if (!file) return
  try { draft.value.photo = await readPhoto(file, 480, 1); haptic(12) } catch (err) { photoError.value = err instanceof Error ? err.message : 'Não deu pra abrir essa imagem.' }
}

/* ---------- 2. jogos ---------- */
const plusOpen = ref(false)
const limit = computed(() => store.gameLimit)
/* ---------- 3. bio ---------- */
const BIO_MAX = 200
const IDEAS = ['Procuro duo fixo.', 'Jogo mais de noite.', 'Tenho mic e Discord.', 'Sem tilt, só resenha.', 'Quero subir de elo.', 'Jogo pra relaxar.']
function addIdea(t: string) {
  const b = draft.value.bio.trim()
  const out = b ? `${b} ${t}` : t
  if (out.length <= BIO_MAX) draft.value.bio = out
}

/* ---------- 4. fotos ---------- */
async function addGallery(e: Event) {
  const input = e.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  photoError.value = ''
  for (const f of files) {
    if (draft.value.photos.length >= MAX_PHOTOS) { photoError.value = `O limite é ${MAX_PHOTOS} fotos.`; break }
    try { draft.value.photos.push(await readPhoto(f, 720, 1.25)) } catch (err) { photoError.value = err instanceof Error ? err.message : 'Não deu pra abrir essa imagem.' }
  }
}

/* ---------- rodapé ---------- */
const canContinue = computed(() => {
  if (step.value === 'foto') return !!draft.value.photo
  if (step.value === 'jogos') return draft.value.games.length > 0
  return true
})
const cta = computed(() => {
  if (step.value === 'bio' && !draft.value.bio.trim()) return 'Pular'
  if (step.value === 'fotos') return draft.value.photos.length ? 'Concluir' : 'Pular e concluir'
  return 'Continuar'
})

const doneRef = ref<HTMLElement | null>(null)
function primary() {
  if (!canContinue.value) return
  if (step.value === 'fotos') return finish()
  next()
}
function finish() {
  draft.value.bio = draft.value.bio.trim()
  store.profile = JSON.parse(JSON.stringify(draft.value))
  store.finishOnboarding()
  go('pronto')
  haptic([20, 40, 30])
  window.setTimeout(() => { if (doneRef.value) celebrate(doneRef.value) }, 60)
}
</script>

<template>
  <main class="onb">
    <header v-if="step !== 'pronto'" class="onb-top">
      <button class="icon-btn" :style="{ visibility: index > 0 ? 'visible' : 'hidden' }" aria-label="Voltar" @click="back">
        <ChevronLeft :size="26" aria-hidden="true" />
      </button>
      <div class="steps" role="progressbar" :aria-valuenow="index + 1" aria-valuemin="1" :aria-valuemax="STEPS.length" :aria-label="`Etapa ${index + 1} de ${STEPS.length}`">
        <span v-for="(s, i) in STEPS" :key="s" class="seg" :class="{ on: i <= index }" />
      </div>
      <button v-if="step === 'foto'" class="skip" @click="next">Pular</button>
      <span v-else class="skip-space" />
    </header>

    <Transition :css="false" mode="out-in" @enter="enter" @leave="leave">
      <!-- 1. foto -->
      <section v-if="step === 'foto'" key="foto" class="stage">
        <div class="intro">
          <h1>Sua foto de perfil</h1>
          <p>É o que aparece no deck. Uma foto em que dê pra ver seu rosto rende mais match.</p>
        </div>
        <label class="photo-pick">
          <Avatar :name="draft.tag || 'Você'" :photo="draft.photo" :size="180" />
          <span class="photo-pick-btn"><Camera :size="20" aria-hidden="true" /></span>
          <span class="visually-hidden">Escolher foto de perfil</span>
          <input type="file" accept="image/*" class="visually-hidden" @change="pickMain" />
        </label>
        <p class="nick">{{ draft.tag }}</p>
        <p v-if="photoError" class="field-error center" role="alert">{{ photoError }}</p>
      </section>

      <!-- 2. jogos -->
      <section v-else-if="step === 'jogos'" key="jogos" class="stage">
        <div class="intro">
          <h1>O que você joga?</h1>
          <p>Digite qualquer jogo ou escolha nos populares. Até {{ limit === Infinity ? 'quantos quiser' : limit }} no plano grátis.</p>
        </div>
        <GamePicker v-model="draft.games" :limit="limit" @limit="plusOpen = true" />
      </section>

      <!-- 3. bio -->
      <section v-else-if="step === 'bio'" key="bio" class="stage">
        <div class="intro">
          <h1>Conta um pouco de você</h1>
          <p>Como você joga e quem você procura. Dá pra mudar depois.</p>
        </div>
        <label class="field">
          <span class="visually-hidden">Bio</span>
          <textarea v-model="draft.bio" class="input bio" :maxlength="BIO_MAX" placeholder="Ex.: Main suporte, jogo depois das 21h e quero um duo fixo pra subir." />
          <span class="count muted">{{ draft.bio.length }}/{{ BIO_MAX }}</span>
        </label>
        <div class="ideas">
          <p class="section-title">Ideias</p>
          <div class="chips">
            <button v-for="t in IDEAS" :key="t" type="button" class="chip" @click="addIdea(t)">+ {{ t }}</button>
          </div>
        </div>
      </section>

      <!-- 4. fotos -->
      <section v-else-if="step === 'fotos'" key="fotos" class="stage">
        <div class="intro">
          <h1>Mostre seu setup</h1>
          <p>Fotos que ficam no seu perfil: setup, prints de partidas, seu gato no colo. Até {{ MAX_PHOTOS }}.</p>
        </div>
        <ul class="gallery">
          <li v-for="i in MAX_PHOTOS" :key="i" class="slot">
            <template v-if="draft.photos[i - 1]">
              <img :src="draft.photos[i - 1]" alt="" />
              <button type="button" class="slot-remove" :aria-label="`Remover foto ${i}`" @click="draft.photos.splice(i - 1, 1)"><X :size="14" aria-hidden="true" /></button>
            </template>
            <label v-else-if="i === draft.photos.length + 1" class="slot-add">
              <ImagePlus :size="24" aria-hidden="true" />
              <span>Adicionar</span>
              <input type="file" accept="image/*" multiple class="visually-hidden" @change="addGallery" />
            </label>
            <span v-else class="slot-empty" aria-hidden="true" />
          </li>
        </ul>
        <p v-if="photoError" class="field-error" role="alert">{{ photoError }}</p>
      </section>

      <!-- pronto -->
      <section v-else key="pronto" ref="doneRef" class="stage done">
        <div class="burst" aria-hidden="true" />
        <p class="match-title done-title">Perfil pronto!</p>
        <div class="preview">
          <Avatar :name="draft.tag" :photo="draft.photo" :size="120" ring class="face--me" />
        </div>
        <p class="match-line"><strong>{{ draft.tag }}</strong>, agora é achar seu duo.</p>
        <ul class="preview-games">
          <li v-for="g in draft.games" :key="g.game"><span>{{ gameLabel(g.game) }}</span><strong>{{ g.rank || '—' }}</strong></li>
        </ul>
        <div class="match-actions">
          <button class="btn btn--lg btn--block" @click="router.replace('/')">Começar a procurar</button>
        </div>
      </section>
    </Transition>

    <footer v-if="step !== 'pronto'" class="onb-foot">
      <button class="btn btn--lg btn--block" :disabled="!canContinue" @click="primary">{{ cta }}</button>
    </footer>

    <PlusSheet :open="plusOpen" reason="No plano grátis dá pra procurar em até 3 jogos. Com o Plus, quantos quiser." @close="plusOpen = false" />
  </main>
</template>

<style scoped>
.onb { min-height: 100dvh; display: flex; flex-direction: column; background: var(--color-bg); }

.onb-top {
  position: sticky; top: 0; z-index: 5;
  display: grid; grid-template-columns: 2.5rem 1fr 3.5rem; align-items: center; gap: var(--space-sm);
  padding: calc(env(safe-area-inset-top) + var(--space-xs)) var(--space-sm) var(--space-xs);
  background: var(--color-bg);
}
.steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.seg { height: 4px; border-radius: 2px; background: var(--color-surface-3); transition: background-color var(--dur-short); }
.seg.on { background: var(--color-brand); }
.skip { justify-self: end; background: none; border: 0; color: var(--color-muted); font-weight: 600; font-size: var(--text-sm); cursor: pointer; padding: var(--space-xs); }
.skip:hover { color: var(--color-text); }

.stage { flex: 1; display: flex; flex-direction: column; gap: var(--space-lg); padding: var(--space-md) var(--space-lg) var(--space-lg); }
.intro { display: grid; gap: var(--space-xs); }
.intro h1 { font-size: var(--text-2xl); font-weight: 800; letter-spacing: -0.03em; }
.intro p { color: var(--color-text-2); }
.center { text-align: center; }

/* foto */
.photo-pick { position: relative; align-self: center; margin-top: var(--space-lg); cursor: pointer; border-radius: 50%; }
.photo-pick:focus-within { outline: 2px solid var(--color-focus); outline-offset: 4px; }
.photo-pick :deep(.avatar) { box-shadow: 0 0 0 4px var(--color-bg), 0 0 0 6px var(--color-surface-3); }
.photo-pick-btn {
  position: absolute; right: 8px; bottom: 8px;
  width: 3rem; height: 3rem; display: grid; place-items: center;
  border-radius: 50%; background: #000; color: var(--color-brand-2);
  box-shadow: 0 0 0 4px var(--color-bg);
}
.nick { text-align: center; font-size: var(--text-xl); font-weight: 700; }

/* jogos */

/* bio */
.bio { min-height: 9rem; }
.count { justify-self: end; font-size: var(--text-xs); }
.ideas { display: grid; gap: var(--space-sm); }

/* fotos */
.gallery { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-xs); }
.slot { position: relative; aspect-ratio: 4 / 5; border-radius: var(--radius-btn); overflow: hidden; }
.slot img { width: 100%; height: 100%; object-fit: cover; display: block; }
.slot-remove { position: absolute; top: 6px; right: 6px; width: 1.75rem; height: 1.75rem; display: grid; place-items: center; border: 0; border-radius: var(--radius-btn); background: rgb(0 0 0 / 0.6); color: #fff; cursor: pointer; }
.slot-add { width: 100%; height: 100%; display: grid; place-content: center; justify-items: center; gap: var(--space-2xs); border: 1.5px dashed var(--color-brand-2); border-radius: var(--radius-btn); color: var(--color-text-2); font-size: var(--text-xs); cursor: pointer; }
.slot-add:focus-within { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.slot-empty { display: block; width: 100%; height: 100%; border-radius: var(--radius-btn); background: var(--color-surface); }

/* pronto */
.done { position: relative; justify-content: center; align-items: center; text-align: center; gap: var(--space-lg); min-height: 100dvh; }
.done > :not(.burst) { position: relative; z-index: 1; }
.done-title { font-size: 2.75rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1; color: #fff; text-shadow: 0 6px 40px color-mix(in srgb, var(--color-brand) 70%, transparent); }
.match-line { color: var(--color-text-2); font-size: var(--text-lg); }
.match-line strong { color: var(--color-text); }
.preview-games { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-xs); width: 100%; }
.preview-games li { display: flex; justify-content: space-between; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.preview-games strong { color: var(--color-brand-2); }
.match-actions { width: 100%; }
.burst { position: absolute; left: 50%; top: 40%; width: 0; height: 0; z-index: 0; pointer-events: none; }
.burst :deep(.spark) { position: absolute; left: 0; top: 0; translate: -50% -50%; line-height: 1; }

.onb-foot {
  position: sticky; bottom: 0;
  padding: var(--space-sm) var(--space-lg) calc(env(safe-area-inset-bottom) + var(--space-md));
  background: linear-gradient(to top, var(--color-bg) 75%, transparent);
}
</style>
