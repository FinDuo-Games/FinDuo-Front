<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Camera, ChevronLeft, ImagePlus, X } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import GamePicker from '@/shared/components/GamePicker.vue'
import { INTERESTS, PLATFORMS, SCHEDULES, VIBES, type Schedule } from '@/domain/games'
import { MAX_PHOTOS, useFinduo, type Profile } from '@/stores/finduo'
import { readPhoto } from '@/shared/lib/photo'

const store = useFinduo()
const router = useRouter()

/* edita uma cópia; só grava ao salvar */
const draft = ref<Profile>(JSON.parse(JSON.stringify(store.profile)))
const tried = ref(false)
const photoError = ref('')

const tagError = computed(() => {
  const t = draft.value.tag.trim()
  if (!t) return 'Escolha um nick pra aparecer no deck.'
  if (t.length < 3) return 'O nick precisa de pelo menos 3 letras.'
  return ''
})

async function pickMain(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  photoError.value = ''
  if (!file) return
  try { draft.value.photo = await readPhoto(file, 480, 1) } catch (err) { photoError.value = err instanceof Error ? err.message : 'Não deu pra abrir essa imagem.' }
}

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

function toggle<T>(list: T[], v: T, max = Infinity): T[] {
  if (list.includes(v)) return list.filter((x) => x !== v)
  return list.length >= max ? list : [...list, v]
}
const toggleSchedule = (s: Schedule) => (draft.value.schedule = toggle(draft.value.schedule, s))
const MAX_INTERESTS = 8
const toggleInterest = (i: string) => (draft.value.interests = toggle(draft.value.interests, i, MAX_INTERESTS))

const plusOpen = ref(false)
const gamesError = ref('')

function save() {
  tried.value = true
  if (tagError.value) {
    document.getElementById('tag')?.focus()
    return
  }
  gamesError.value = draft.value.games.length ? '' : 'Escolha pelo menos um jogo.'
  if (gamesError.value) return
  draft.value.tag = draft.value.tag.trim()
  store.profile = JSON.parse(JSON.stringify(draft.value))
  router.push('/perfil')
}
</script>

<template>
  <header class="topbar edit-top">
    <RouterLink to="/perfil" class="icon-btn" aria-label="Voltar sem salvar"><ChevronLeft :size="26" aria-hidden="true" /></RouterLink>
    <h1>Editar perfil</h1>
    <button class="btn btn--sm" type="submit" form="edit-form">Salvar</button>
  </header>

  <main class="page">
    <form id="edit-form" class="form" novalidate @submit.prevent="save">
      <!-- fotos -->
      <section class="card" aria-labelledby="photos-title">
        <div class="main-photo">
          <div class="photo-wrap">
            <Avatar :name="draft.tag || 'Você'" :photo="draft.photo" :size="96" />
            <label class="photo-btn" title="Trocar foto principal">
              <Camera :size="16" aria-hidden="true" />
              <span class="visually-hidden">Trocar foto principal</span>
              <input type="file" accept="image/*" class="visually-hidden" @change="pickMain" />
            </label>
          </div>
          <div>
            <p class="strong">Foto principal</p>
            <p class="muted small">Aparece no deck e nos matches.</p>
            <button v-if="draft.photo" type="button" class="link" @click="draft.photo = undefined">Remover</button>
          </div>
        </div>

        <div class="block">
          <div class="block-head">
            <h2 id="photos-title" class="section-title">Galeria</h2>
            <span class="muted small">{{ draft.photos.length }}/{{ MAX_PHOTOS }}</span>
          </div>
          <ul class="gallery">
            <li v-for="(src, i) in draft.photos" :key="i" class="tile">
              <img :src="src" alt="" />
              <button type="button" class="tile-remove" :aria-label="`Remover foto ${i + 1}`" @click="draft.photos.splice(i, 1)"><X :size="14" aria-hidden="true" /></button>
            </li>
            <li v-if="draft.photos.length < MAX_PHOTOS">
              <label class="tile tile--add">
                <ImagePlus :size="22" aria-hidden="true" />
                <span>Adicionar</span>
                <input type="file" accept="image/*" multiple class="visually-hidden" @change="addGallery" />
              </label>
            </li>
          </ul>
        </div>
        <p v-if="photoError" class="field-error" role="alert">{{ photoError }}</p>
      </section>

      <!-- básico -->
      <section class="card">
        <label class="field">
          <span>Nick</span>
          <input
            id="tag" v-model="draft.tag" class="input" maxlength="20" autocomplete="nickname" placeholder="Seu nick"
            :aria-invalid="tried && !!tagError" aria-describedby="tag-err"
          />
          <span v-if="tried && tagError" id="tag-err" class="field-error">{{ tagError }}</span>
        </label>
        <label class="field">
          <span>Cidade</span>
          <input v-model="draft.region" class="input" maxlength="40" autocomplete="address-level2" placeholder="Ex.: São Paulo" />
        </label>
        <label class="field">
          <span>Bio</span>
          <textarea v-model="draft.bio" class="input" maxlength="200" placeholder="Como você joga e quem você procura" />
        </label>
      </section>

      <!-- jogos -->
      <section class="card" aria-labelledby="games-title">
        <h2 id="games-title" class="section-title">Jogos e elo</h2>
        <GamePicker v-model="draft.games" :limit="store.gameLimit" @limit="plusOpen = true" />
        <p v-if="gamesError" class="field-error" role="alert">{{ gamesError }}</p>
      </section>

      <!-- gostos -->
      <section class="card">
        <fieldset class="field">
          <legend class="label">Gostos <span class="muted">({{ draft.interests.length }}/{{ MAX_INTERESTS }})</span></legend>
          <div class="chips">
            <button
              v-for="i in INTERESTS" :key="i" type="button" class="chip"
              :aria-pressed="draft.interests.includes(i)"
              :disabled="!draft.interests.includes(i) && draft.interests.length >= MAX_INTERESTS"
              @click="toggleInterest(i)"
            >{{ i }}</button>
          </div>
        </fieldset>
        <fieldset class="field">
          <legend class="label">Clima</legend>
          <div class="chips">
            <button v-for="v in VIBES" :key="v" type="button" class="chip" :aria-pressed="draft.vibe === v" @click="draft.vibe = v">{{ v }}</button>
          </div>
        </fieldset>
        <fieldset class="field">
          <legend class="label">Quando você joga</legend>
          <div class="chips">
            <button v-for="s in SCHEDULES" :key="s" type="button" class="chip" :aria-pressed="draft.schedule.includes(s)" @click="toggleSchedule(s)">{{ s }}</button>
          </div>
        </fieldset>
        <fieldset class="field">
          <legend class="label">Plataforma</legend>
          <div class="chips">
            <button v-for="pl in PLATFORMS" :key="pl" type="button" class="chip" :aria-pressed="draft.platform === pl" @click="draft.platform = pl">{{ pl }}</button>
          </div>
        </fieldset>
        <div class="switch-row">
          <span>
            <span class="switch-title">Jogo com microfone</span>
            <span class="muted switch-sub">{{ draft.mic ? 'Aparece “Com mic” no seu card' : 'Aparece “Só chat” no seu card' }}</span>
          </span>
          <button type="button" role="switch" class="switch" :aria-checked="draft.mic" aria-label="Jogo com microfone" @click="draft.mic = !draft.mic">
            <span />
          </button>
        </div>
      </section>

      <button class="btn btn--lg btn--block" type="submit">Salvar perfil</button>
    </form>
  </main>

  <PlusSheet :open="plusOpen" reason="No plano grátis dá pra ter até 3 jogos no perfil. Com o Plus, quantos quiser." @close="plusOpen = false" />
</template>

<style scoped>
.edit-top { border-bottom: 1px solid var(--color-line); padding-left: var(--space-xs); }
.edit-top h1 { flex: 1; font-size: var(--text-lg); }
.small { font-size: var(--text-sm); }
.strong { font-weight: 600; }
.link { background: none; border: 0; padding: 0; color: var(--color-brand-2); font-size: var(--text-sm); font-weight: 600; cursor: pointer; }

.form { display: grid; gap: var(--space-md); padding-bottom: var(--space-lg); }
.card { display: grid; gap: var(--space-lg); padding: var(--space-lg) var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
legend { padding: 0; margin-bottom: var(--space-xs); }

.main-photo { display: flex; align-items: center; gap: var(--space-md); }
.photo-wrap { position: relative; flex: none; }
.photo-btn {
  position: absolute; right: -2px; bottom: -2px;
  width: 2.25rem; height: 2.25rem; display: grid; place-items: center;
  border-radius: var(--radius-btn); background: var(--gradient-brand); color: #fff;
  box-shadow: 0 0 0 3px var(--color-surface); cursor: pointer;
}
.photo-btn:focus-within { outline: 2px solid var(--color-focus); outline-offset: 2px; }

.block { display: grid; gap: var(--space-sm); }
.block-head { display: flex; justify-content: space-between; align-items: baseline; }
.gallery { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-xs); }
.tile { position: relative; display: block; aspect-ratio: 4 / 5; border-radius: var(--radius-btn); overflow: hidden; background: var(--color-surface-2); }
.tile img { width: 100%; height: 100%; object-fit: cover; display: block; }
.tile-remove {
  position: absolute; top: 6px; right: 6px; width: 1.75rem; height: 1.75rem;
  display: grid; place-items: center; border: 0; border-radius: var(--radius-btn);
  background: rgb(0 0 0 / 0.6); color: #fff; cursor: pointer;
}
.tile--add { display: grid; place-content: center; justify-items: center; gap: var(--space-2xs); color: var(--color-muted); border: 1.5px dashed var(--color-line-strong); background: transparent; font-size: var(--text-xs); cursor: pointer; }
.tile--add:hover { color: var(--color-text); border-color: var(--color-brand-2); }
.tile--add:focus-within { outline: 2px solid var(--color-focus); outline-offset: 2px; }

.game { display: grid; gap: var(--space-sm); padding-bottom: var(--space-md); border-bottom: 1px solid var(--color-line); }
.game-head { display: flex; gap: var(--space-xs); align-items: center; }
.game-head .input { font-weight: 600; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-sm); }
.add { justify-self: start; }

.switch-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.switch-title { display: block; font-weight: 500; }
.switch-sub { display: block; font-size: var(--text-xs); }
.switch { flex: none; width: 3.25rem; height: 2rem; padding: 3px; border: 0; border-radius: var(--radius-btn); background: var(--color-surface-3); cursor: pointer; transition: background var(--dur-micro); }
.switch span { display: block; width: calc(2rem - 6px); height: calc(2rem - 6px); border-radius: calc(var(--radius-btn) - 3px); background: #fff; transition: transform var(--dur-short) var(--ease-spring); }
.switch[aria-checked="true"] { background: var(--gradient-brand); }
.switch[aria-checked="true"] span { transform: translateX(1.25rem); }
</style>
