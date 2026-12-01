<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ImagePlus, X } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import { GAMES, gameLabel } from '@/domain/games'
import { isActive, effectiveStatus } from '@/domain/parties'
import { ME, POST_KINDS, type PostKind } from '@/domain/types'
import { db } from '@/services/local/db'
import { putMedia, deleteMedia } from '@/services/local/media'
import { KIND_LABEL, feedService, postById } from '@/services/feed.service'
import { readPhoto } from '@/shared/lib/photo'
import { feedback, toast } from '@/shared/composables/feedback'

/** Criar ou editar publicação. Na edição só o texto muda (imagem e tipo ficam). */
const props = defineProps<{ open: boolean; communityId?: string; editId?: string; partyId?: string }>()
const emit = defineEmits<{ close: [] }>()
const router = useRouter()

const kind = ref<PostKind>('jogada')
const game = ref('')
const text = ref('')
const link = ref('')
const party = ref('')
const community = ref('')
const mediaId = ref<string | undefined>()
const mediaUrl = ref('')
const busy = ref(false)

const editing = computed(() => (props.editId ? postById(props.editId) : undefined))
const myGames = computed(() => [...new Set([...db.me.games.map((g) => g.game), ...GAMES.map((g) => g.id)])])
const myParties = computed(() => db.parties.filter((p) => (p.hostId === ME || p.participants.includes(ME)) && isActive(effectiveStatus(p))))
const myCommunities = computed(() => db.communities.filter((c) => c.members.includes(ME)))

watch(() => props.open, (o) => {
  if (!o) return
  const e = editing.value
  kind.value = e?.kind ?? (props.partyId ? 'partida' : 'jogada')
  game.value = e?.game ?? db.me.games[0]?.game ?? ''
  text.value = e?.text ?? ''
  link.value = ''
  party.value = props.partyId ?? myParties.value[0]?.id ?? ''
  community.value = props.communityId ?? ''
  mediaId.value = undefined
  mediaUrl.value = ''
})
watch(party, (id) => {
  const p = db.parties.find((x) => x.id === id)
  if (p && kind.value === 'partida') game.value = p.game
})

async function pick(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    mediaUrl.value = await readPhoto(file, 960, 0.625)
    mediaId.value = await putMedia(mediaUrl.value)
  } catch (err) {
    toast(err instanceof Error ? err.message : 'Não deu pra abrir essa imagem.', 'erro')
  }
}
function clearMedia() {
  if (mediaId.value) void deleteMedia(mediaId.value)
  mediaId.value = undefined
  mediaUrl.value = ''
}

function submit() {
  busy.value = true
  if (editing.value) {
    if (feedback(feedService.update(editing.value.id, text.value), 'Publicação atualizada.')) emit('close')
    busy.value = false
    return
  }
  const r = feedService.create({
    kind: kind.value, game: game.value || undefined, text: text.value, mediaId: mediaId.value,
    link: link.value || undefined, partyId: kind.value === 'partida' ? party.value || undefined : undefined,
    communityId: community.value || undefined,
  })
  busy.value = false
  if (feedback(r, 'Publicado!')) {
    emit('close')
    if (router.currentRoute.value.name !== 'feed' && !props.communityId) router.push('/feed')
  }
}
function close() {
  if (!editing.value && mediaId.value) clearMedia()
  emit('close')
}
</script>

<template>
  <Sheet :open="open" :title="editing ? 'Editar publicação' : 'Nova publicação'" @close="close">
    <div class="form">
      <fieldset v-if="!editing">
        <legend class="label">Tipo</legend>
        <div class="chips">
          <button v-for="k in POST_KINDS" :key="k" type="button" class="chip" :aria-pressed="kind === k" @click="kind = k">{{ KIND_LABEL[k] }}</button>
        </div>
      </fieldset>

      <div v-if="!editing" class="pair">
        <label class="field">
          <span>Jogo</span>
          <select v-model="game" class="input">
            <option value="">Nenhum</option>
            <option v-for="g in myGames" :key="g" :value="g">{{ gameLabel(g) }}</option>
          </select>
        </label>
        <label v-if="!communityId" class="field">
          <span>Comunidade</span>
          <select v-model="community" class="input">
            <option value="">Feed geral</option>
            <option v-for="c in myCommunities" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
      </div>

      <label v-if="!editing && kind === 'partida'" class="field">
        <span>Partida pra divulgar</span>
        <select v-model="party" class="input">
          <option v-if="!myParties.length" value="">Você não está em nenhuma partida aberta</option>
          <option v-for="p in myParties" :key="p.id" :value="p.id">{{ p.title }}</option>
        </select>
      </label>

      <label class="field">
        <span>Texto</span>
        <textarea v-model="text" class="input" maxlength="500" :placeholder="kind === 'procurando' ? 'Ex.: procuro duo Ouro pra hoje às 21h, tenho mic.' : 'Conta o que rolou'" />
        <span class="hint">{{ text.length }}/500</span>
      </label>

      <template v-if="!editing">
        <div v-if="mediaUrl" class="preview">
          <img :src="mediaUrl" alt="Prévia da imagem" />
          <button type="button" class="icon-btn preview-x" aria-label="Tirar imagem" @click="clearMedia"><X :size="18" aria-hidden="true" /></button>
        </div>
        <label v-else class="btn btn--ghost upload">
          <ImagePlus :size="18" aria-hidden="true" /> Adicionar imagem ou print
          <input type="file" accept="image/*" class="visually-hidden" @change="pick" />
        </label>
        <label v-if="kind === 'clipe' || kind === 'jogada'" class="field">
          <span>Link do clipe (opcional)</span>
          <input v-model="link" class="input" inputmode="url" placeholder="https://..." />
          <span class="hint">O link abre fora do FinDuo. Vídeo dentro do app chega com o servidor.</span>
        </label>
      </template>

      <button class="btn btn--lg btn--block" :disabled="busy" @click="submit">{{ editing ? 'Salvar' : 'Publicar' }}</button>
    </div>
  </Sheet>
</template>

<style scoped>
.preview { position: relative; border-radius: var(--radius-md); overflow: hidden; aspect-ratio: 16 / 10; }
.preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.preview-x { position: absolute; top: 6px; right: 6px; background: rgb(0 0 0 / 0.6); color: #fff; }
.upload { cursor: pointer; }
.upload:focus-within { outline: 2px solid var(--color-focus); outline-offset: 2px; }
</style>
