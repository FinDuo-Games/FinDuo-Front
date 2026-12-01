<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ImagePlus, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import Toggle from '@/shared/components/Toggle.vue'
import TeamLogo from '@/shared/components/TeamLogo.vue'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import { GAMES, gameById } from '@/domain/games'
import { ME } from '@/domain/types'
import { useTeams } from '@/stores/social'
import { useFinduo } from '@/stores/finduo'
import { TEAM_COLORS, type TeamDraft } from '@/services/teams.service'
import { putMedia } from '@/services/local/media'
import { readPhoto } from '@/shared/lib/photo'
import { feedback } from '@/shared/composables/feedback'
import { ShieldQuestion } from 'lucide-vue-next'

const EMOJIS = ['⚡', '🛡️', '🏆', '🐧', '🔥', '👾', '🎯', '🐉', '🦅', '🐺']
const COLOR_NAMES = ['Roxo', 'Âmbar', 'Verde', 'Azul', 'Rosa', 'Magenta']

const props = defineProps<{ id?: string }>()
const teams = useTeams()
const finduo = useFinduo()
const router = useRouter()

const existing = computed(() => (props.id ? teams.get(props.id) : undefined))
const editing = computed(() => !!props.id)
const missing = computed(() => editing.value && (!existing.value || !teams.isAdmin(existing.value, ME)))

const form = reactive<TeamDraft & { rankMin: string; mic: boolean; reqText: string }>({
  name: '', tag: '', emoji: EMOJIS[0], color: TEAM_COLORS[0], logoMedia: undefined, description: '',
  game: GAMES[0].id, position: '', requirements: { mic: false, text: '' }, rankMin: '', mic: false, reqText: '',
})
const game = computed(() => gameById(form.game))

function prefill() {
  const t = existing.value
  if (!t) { form.position = game.value?.roles[0] ?? ''; return }
  Object.assign(form, {
    name: t.name, tag: t.tag, emoji: t.emoji, color: t.color, logoMedia: t.logoMedia, description: t.description, game: t.game,
    position: t.members.find((m) => m.userId === ME)?.position ?? '',
    rankMin: t.requirements.rankMin ?? '', mic: t.requirements.mic, reqText: t.requirements.text,
  })
}
prefill()
watch(() => props.id, prefill)
watch(() => form.game, () => { if (!editing.value) { form.position = game.value?.roles[0] ?? ''; form.rankMin = '' } })

const onTag = (e: Event) => {
  form.tag = (e.target as HTMLInputElement).value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 5)
  ;(e.target as HTMLInputElement).value = form.tag
}

/* logo (Plus) */
const plusOpen = ref(false)
const fileEl = ref<HTMLInputElement | null>(null)
const logoError = ref('')
function pickLogo() {
  if (!finduo.isPlus) { plusOpen.value = true; return }
  fileEl.value?.click()
}
async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  input.value = ''
  if (!f) return
  logoError.value = ''
  try { form.logoMedia = await putMedia(await readPhoto(f, 256, 1)) } catch (err) { logoError.value = err instanceof Error ? err.message : 'Não deu pra abrir a imagem.' }
}

const busy = ref(false)
function submit() {
  const draft: TeamDraft = {
    name: form.name, tag: form.tag, emoji: form.emoji, color: form.color, logoMedia: form.logoMedia, description: form.description,
    game: form.game, position: form.position, requirements: { rankMin: form.rankMin || undefined, mic: form.mic, text: form.reqText.trim() },
  }
  busy.value = true
  const r = editing.value ? teams.update(props.id!, draft, finduo.isPlus) : teams.create(draft, finduo.isPlus)
  busy.value = false
  if (feedback(r, editing.value ? 'Time atualizado!' : 'Time criado!')) router.replace(`/times/${r.value.id}`)
}
</script>

<template>
  <AppHeader :title="editing ? 'Editar time' : 'Criar time'" :back="editing ? `/times/${id}` : '/times'" :bell="false" />

  <main class="page">
    <EmptyState v-if="missing" :icon="ShieldQuestion" title="Você não pode editar esse time" text="Só capitão e admins editam. Ou o time não existe mais.">
      <RouterLink to="/times" class="btn">Ver times</RouterLink>
    </EmptyState>

    <form v-else class="form" novalidate @submit.prevent="submit">
      <section class="panel preview" aria-label="Prévia do time">
        <TeamLogo :team="{ emoji: form.emoji, color: form.color, logoMedia: form.logoMedia, tag: form.tag }" :size="64" />
        <div class="item-main">
          <p class="item-title">{{ form.name || 'Nome do time' }} <span class="muted">[{{ form.tag || 'TAG' }}]</span></p>
          <p class="item-meta">{{ game?.name }}</p>
        </div>
      </section>
      <p class="hint">No grátis: 1 time. Plus: até 3, logo com foto e vaga em destaque.</p>

      <label class="field">
        <span>Nome</span>
        <input v-model="form.name" class="input" maxlength="32" autocomplete="off" placeholder="Ex.: Pinguins do Sul" />
      </label>
      <label class="field">
        <span>Tag (2 a 5 letras ou números)</span>
        <input :value="form.tag" class="input" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="PNG" @input="onTag" />
      </label>

      <fieldset>
        <legend class="label">Emoji</legend>
        <div class="chips">
          <button v-for="e in EMOJIS" :key="e" type="button" class="chip" :aria-pressed="form.emoji === e" :aria-label="`Emoji ${e}`" @click="form.emoji = e">{{ e }}</button>
        </div>
      </fieldset>

      <fieldset>
        <legend class="label">Cor</legend>
        <div class="swatches">
          <button
            v-for="(c, i) in TEAM_COLORS" :key="c" type="button" class="swatch" :style="{ '--c': c }"
            :aria-label="`Cor ${COLOR_NAMES[i] ?? c}`" :aria-pressed="form.color === c" @click="form.color = c"
          />
        </div>
      </fieldset>

      <div class="field">
        <span>Logo com foto <span class="plus-tag">Plus</span></span>
        <div class="row-wrap">
          <button type="button" class="btn btn--ghost btn--sm" @click="pickLogo"><ImagePlus :size="16" aria-hidden="true" /> {{ form.logoMedia ? 'Trocar foto' : 'Enviar foto' }}</button>
          <button v-if="form.logoMedia" type="button" class="btn btn--ghost btn--sm" @click="form.logoMedia = undefined"><X :size="16" aria-hidden="true" /> Tirar foto</button>
        </div>
        <input ref="fileEl" type="file" accept="image/*" class="visually-hidden" tabindex="-1" aria-label="Arquivo da logo" @change="onFile" />
        <p v-if="logoError" class="notice notice--warn small" role="alert">{{ logoError }}</p>
      </div>

      <label class="field">
        <span>Descrição</span>
        <textarea v-model="form.description" class="input" rows="4" maxlength="300" placeholder="Qual é a vibe do time? Horários, objetivo, estilo de jogo." />
        <span class="hint">{{ form.description.length }}/300</span>
      </label>

      <div class="pair">
        <label class="field">
          <span>Jogo</span>
          <select v-model="form.game" class="input" :disabled="editing">
            <option v-for="g in GAMES" :key="g.id" :value="g.id">{{ g.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>Sua posição</span>
          <select v-model="form.position" class="input">
            <option v-for="r in new Set([...(game?.roles ?? []), ...(form.position ? [form.position] : [])])" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
      </div>

      <fieldset class="form">
        <legend class="label">Requisitos pra entrar</legend>
        <label class="field">
          <span>Elo mínimo</span>
          <select v-model="form.rankMin" class="input">
            <option value="">Sem mínimo</option>
            <option v-for="r in game?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
        <Toggle v-model="form.mic" label="Microfone obrigatório" />
        <label class="field">
          <span>Outros requisitos</span>
          <input v-model="form.reqText" class="input" maxlength="80" placeholder="Ex.: ter 18+, jogar à noite" />
        </label>
      </fieldset>

      <button class="btn btn--lg btn--block" type="submit" :disabled="busy">{{ editing ? 'Salvar alterações' : 'Criar time' }}</button>
    </form>
  </main>

  <PlusSheet :open="plusOpen" reason="Logo com foto do time é do Plus." @close="plusOpen = false" />
</template>

<style scoped>
.preview { display: flex; align-items: center; gap: var(--space-md); flex-direction: row; }
.chip { font-size: 1.25rem; }
.swatches { display: flex; gap: var(--space-sm); flex-wrap: wrap; }
.swatch { width: 2.5rem; height: 2.5rem; border-radius: 50%; border: 2px solid transparent; background: var(--c); cursor: pointer; }
.swatch[aria-pressed='true'] { border-color: var(--color-text); box-shadow: 0 0 0 2px var(--c); }
</style>
