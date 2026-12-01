<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Camera, Check, ImagePlus, SearchX, Trash2 } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import CommunityCard from '@/shared/components/CommunityCard.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import MediaImg from '@/shared/components/MediaImg.vue'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import { GAMES } from '@/domain/games'
import { ME, type Community } from '@/domain/types'
import { CATEGORIES, COVERS, EMOJIS, type CommunityDraft } from '@/services/communities.service'
import { useCommunities } from '@/stores/social'
import { useFinduo } from '@/stores/finduo'
import { feedback, toast } from '@/shared/composables/feedback'
import { readPhoto } from '@/shared/lib/photo'
import { putMedia } from '@/services/local/media'

const props = defineProps<{ id?: string }>()
const router = useRouter()
const communities = useCommunities()
const finduo = useFinduo()

const existing = computed(() => (props.id ? communities.get(props.id) : undefined))
const editing = computed(() => !!props.id)
const forbidden = computed(() => editing.value && (!existing.value || !(existing.value.ownerId === ME || existing.value.admins.includes(ME))))

const c = existing.value
const form = reactive<CommunityDraft>({
  name: c?.name ?? '',
  description: c?.description ?? '',
  emoji: c?.emoji ?? EMOJIS[0],
  cover: c?.cover ?? COVERS[0],
  coverMedia: c?.coverMedia,
  avatarMedia: c?.avatarMedia,
  game: c?.game,
  categories: [...(c?.categories ?? [])],
  visibility: c?.visibility ?? 'publica',
  rules: c?.rules ?? '',
})

const plusOpen = ref(false)
const busy = ref(false)

const preview = computed<Community>(() => ({
  id: 'previa', ...form, categories: [...form.categories], name: form.name.trim() || 'Nome da comunidade', description: form.description.trim() || 'A descrição aparece aqui.',
  ownerId: ME, admins: [ME], moderators: [], members: existing.value?.members ?? [ME], requests: [], invites: [], events: [], createdAt: 0,
}))

const nameOk = computed(() => form.name.trim().length >= 3 && form.name.trim().length <= 40)
const descOk = computed(() => form.description.trim().length >= 10 && form.description.length <= 300)
const catsOk = computed(() => form.categories.length >= 1 && form.categories.length <= 4)
const valid = computed(() => nameOk.value && descOk.value && catsOk.value)

function toggleCategory(cat: string) {
  const i = form.categories.indexOf(cat)
  if (i >= 0) form.categories.splice(i, 1)
  else if (form.categories.length >= 4) toast('Até 4 categorias.', 'info')
  else form.categories.push(cat)
}

function pickCover(key: string) { form.cover = key; form.coverMedia = undefined }

async function onAvatar(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try { form.avatarMedia = await putMedia(await readPhoto(file, 256, 1)) } catch { toast('Não deu pra ler essa imagem.', 'erro') }
}
async function onCover(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try { form.coverMedia = await putMedia(await readPhoto(file, 960, 0.3)) } catch { toast('Não deu pra ler essa imagem.', 'erro') }
}

function submit() {
  if (!valid.value || busy.value) return
  busy.value = true
  const draft: CommunityDraft = { ...form, categories: [...form.categories], game: form.game || undefined }
  if (editing.value && props.id) {
    if (feedback(communities.update(props.id, draft, finduo.isPlus), 'Comunidade atualizada.')) router.replace(`/comunidades/${props.id}`)
  } else {
    const r = communities.create(draft, finduo.isPlus)
    if (feedback(r, 'Comunidade criada!')) router.replace(`/comunidades/${r.value.id}`)
  }
  busy.value = false
}
</script>

<template>
  <AppHeader :title="editing ? 'Editar comunidade' : 'Criar comunidade'" :back="editing && id ? `/comunidades/${id}` : '/comunidades'" />

  <main class="page">
    <EmptyState v-if="forbidden" :icon="SearchX" title="Você não pode editar essa comunidade" text="Só o dono e os admins editam.">
      <RouterLink to="/comunidades" class="btn">Ver comunidades</RouterLink>
    </EmptyState>

    <form v-else class="form" novalidate @submit.prevent="submit">
      <section class="stack" aria-labelledby="cf-previa">
        <h2 id="cf-previa" class="section-title">Prévia</h2>
        <div inert><CommunityCard :community="preview" /></div>
      </section>

      <label class="field">
        <span>Nome</span>
        <input v-model="form.name" class="input" maxlength="40" autocomplete="off" placeholder="Ex.: Duo Noturno" :aria-invalid="!!form.name && !nameOk" />
        <small class="hint">3 a 40 letras.</small>
      </label>

      <label class="field">
        <span>Descrição</span>
        <textarea v-model="form.description" class="input" maxlength="300" rows="3" placeholder="Sobre o que é a comunidade?" :aria-invalid="!!form.description && !descOk" />
        <small class="hint">{{ form.description.length }}/300 · mínimo 10</small>
      </label>

      <fieldset>
        <legend class="label">Emoji</legend>
        <div class="chips">
          <button v-for="e in EMOJIS" :key="e" type="button" class="chip emoji" :aria-pressed="form.emoji === e" :aria-label="`Emoji ${e}`" @click="form.emoji = e">{{ e }}</button>
        </div>
      </fieldset>

      <div class="field">
        <span>Foto do avatar (opcional)</span>
        <div class="row-wrap">
          <span class="thumb" aria-hidden="true"><MediaImg v-if="form.avatarMedia" :id="form.avatarMedia" /><template v-else>{{ form.emoji }}</template></span>
          <label class="btn btn--ghost btn--sm file"><Camera :size="16" aria-hidden="true" /> {{ form.avatarMedia ? 'Trocar foto' : 'Enviar foto' }}<input type="file" accept="image/*" class="visually-hidden" @change="onAvatar" /></label>
          <button v-if="form.avatarMedia" type="button" class="btn btn--ghost btn--sm" @click="form.avatarMedia = undefined"><Trash2 :size="16" aria-hidden="true" /> Remover</button>
        </div>
      </div>

      <fieldset>
        <legend class="label">Capa</legend>
        <div class="chips">
          <button v-for="k in COVERS" :key="k" type="button" class="chip cover-chip" :aria-pressed="form.cover === k && !form.coverMedia" @click="pickCover(k)">
            <span class="swatch" :class="`cover--${k}`" aria-hidden="true" />{{ k }}
          </button>
        </div>
        <div class="row-wrap upload">
          <label v-if="finduo.isPlus" class="btn btn--ghost btn--sm file">
            <ImagePlus :size="16" aria-hidden="true" /> {{ form.coverMedia ? 'Trocar capa' : 'Capa com foto' }}
            <input type="file" accept="image/*" class="visually-hidden" @change="onCover" />
          </label>
          <button v-else type="button" class="btn btn--ghost btn--sm" @click="plusOpen = true">
            <ImagePlus :size="16" aria-hidden="true" /> Capa com foto <span class="plus-tag">Plus</span>
          </button>
          <button v-if="form.coverMedia" type="button" class="btn btn--ghost btn--sm" @click="form.coverMedia = undefined"><Trash2 :size="16" aria-hidden="true" /> Remover foto</button>
        </div>
      </fieldset>

      <label class="field">
        <span>Jogo principal (opcional)</span>
        <select v-model="form.game" class="input">
          <option :value="undefined">Vários jogos</option>
          <option v-for="g in GAMES" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </label>

      <fieldset>
        <legend class="label">Categorias ({{ form.categories.length }}/4)</legend>
        <div class="chips">
          <button v-for="cat in CATEGORIES" :key="cat" type="button" class="chip" :aria-pressed="form.categories.includes(cat)" @click="toggleCategory(cat)">{{ cat }}</button>
        </div>
        <small class="hint">Escolha de 1 a 4.</small>
      </fieldset>

      <fieldset>
        <legend class="label">Visibilidade</legend>
        <div class="seg">
          <button type="button" :aria-pressed="form.visibility === 'publica'" @click="form.visibility = 'publica'">Pública</button>
          <button type="button" :aria-pressed="form.visibility === 'privada'" @click="form.visibility = 'privada'">Privada</button>
        </div>
        <small class="hint">{{ form.visibility === 'publica' ? 'Qualquer pessoa entra na hora.' : 'Quem quiser entrar manda um pedido. Posts e membros só aparecem pra membros.' }}</small>
      </fieldset>

      <label class="field">
        <span>Regras (opcional)</span>
        <textarea v-model="form.rules" class="input" rows="3" maxlength="600" placeholder="Ex.: respeito sempre, sem spoiler, avise se faltar." />
      </label>

      <p class="notice small">No grátis: 1 comunidade. Plus: até 5 e capa com foto.</p>

      <button type="submit" class="btn btn--lg btn--block" :disabled="!valid || busy"><Check :size="18" aria-hidden="true" /> {{ editing ? 'Salvar alterações' : 'Criar comunidade' }}</button>
    </form>
  </main>

  <PlusSheet :open="plusOpen" reason="Capa com foto é do Plus." @close="plusOpen = false" />
</template>

<style scoped>
.emoji { font-size: 1.25rem; }
.cover-chip { display: inline-flex; align-items: center; gap: 6px; text-transform: capitalize; }
.swatch { width: 1.1rem; height: 1.1rem; border-radius: var(--radius-full); display: inline-block; }
.thumb { width: 3rem; height: 3rem; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius-md); background: #000; font-size: 1.5rem; }
.upload { margin-top: var(--space-xs); }
.file { cursor: pointer; }
.file:focus-within { outline: 2px solid var(--color-focus); outline-offset: 2px; }
</style>
