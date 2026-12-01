<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Lock, Sparkles } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import { GAMES, PLATFORMS, SCHEDULES, SIZE_LABEL, gameById, type GroupSize } from '@/domain/games'
import type { DeckFilters } from '@/domain/deck'
import { GOALS, PLAY_STYLES } from '@/domain/types'

/** Filtros do deck. Básicos pra todos; avançados (elo, função, horário, objetivo, estilo, agora) no Plus. */
const props = defineProps<{ open: boolean; value: DeckFilters; plus: boolean }>()
const emit = defineEmits<{ close: []; apply: [f: DeckFilters]; upgrade: [] }>()

const d = ref<DeckFilters>({})
watch(() => props.open, (o) => { if (o) d.value = { ...props.value } })
const game = computed(() => (d.value.game ? gameById(d.value.game) : undefined))
const sizes = computed<GroupSize[]>(() => game.value?.sizes ?? [2, 3, 4, 5])
watch(() => d.value.game, (g, old) => {
  if (g === old) return
  if (d.value.size && !sizes.value.includes(d.value.size)) d.value.size = undefined
  d.value.rankMin = d.value.rankMax = d.value.role = undefined
})

/** No grátis, mexer num filtro avançado abre a oferta. */
function adv(fn: () => void) {
  if (!props.plus) return emit('upgrade')
  fn()
}
const toggle = <K extends keyof DeckFilters>(k: K, v: DeckFilters[K]) => adv(() => { d.value[k] = d.value[k] === v ? undefined : v })
</script>

<template>
  <Sheet :open="open" title="Filtros" @close="emit('close')">
    <div class="form">
      <fieldset>
        <legend class="label">Jogo</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!d.game" @click="d.game = undefined">Todos</button>
          <button v-for="g in GAMES" :key="g.id" type="button" class="chip" :aria-pressed="d.game === g.id" @click="d.game = g.id">{{ g.name }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Tamanho</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!d.size" @click="d.size = undefined">Qualquer</button>
          <button v-for="s in ([2, 3, 4, 5] as GroupSize[])" :key="s" type="button" class="chip" :aria-pressed="d.size === s" :disabled="!sizes.includes(s)" @click="d.size = s">{{ SIZE_LABEL[s] }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Mostrar</legend>
        <div class="seg">
          <button type="button" :aria-pressed="!d.kind" @click="d.kind = undefined">Todos</button>
          <button type="button" :aria-pressed="d.kind === 'player'" @click="d.kind = 'player'">Jogadores</button>
          <button type="button" :aria-pressed="d.kind === 'group'" @click="d.kind = 'group'">Grupos</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Plataforma</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!d.platform" @click="d.platform = undefined">Qualquer</button>
          <button v-for="p in PLATFORMS" :key="p" type="button" class="chip" :aria-pressed="d.platform === p" @click="d.platform = p">{{ p }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Microfone</legend>
        <div class="seg">
          <button type="button" :aria-pressed="d.mic === undefined" @click="d.mic = undefined">Tanto faz</button>
          <button type="button" :aria-pressed="d.mic === true" @click="d.mic = true">Com mic</button>
          <button type="button" :aria-pressed="d.mic === false" @click="d.mic = false">Só chat</button>
        </div>
      </fieldset>

      <div class="adv-head">
        <h3 class="section-title">Avançados</h3>
        <span v-if="!plus" class="plus-tag"><Sparkles :size="11" aria-hidden="true" /> Plus</span>
      </div>
      <p v-if="!plus" class="notice"><Lock :size="15" aria-hidden="true" /> Elo, função, horário, objetivo, estilo e "disponível agora" são do Plus.</p>

      <div class="pair" :class="{ locked: !plus }">
        <label class="field">
          <span>Elo mínimo</span>
          <select v-model="d.rankMin" class="input" :disabled="!game" @mousedown="!plus && ($event.preventDefault(), emit('upgrade'))">
            <option :value="undefined">{{ game ? 'Qualquer' : 'Escolha um jogo' }}</option>
            <option v-for="r in game?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
        <label class="field">
          <span>Elo máximo</span>
          <select v-model="d.rankMax" class="input" :disabled="!game" @mousedown="!plus && ($event.preventDefault(), emit('upgrade'))">
            <option :value="undefined">{{ game ? 'Qualquer' : 'Escolha um jogo' }}</option>
            <option v-for="r in game?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
      </div>
      <fieldset v-if="game">
        <legend class="label">Função</legend>
        <div class="chips">
          <button v-for="r in game.roles" :key="r" type="button" class="chip" :aria-pressed="d.role === r" @click="toggle('role', r)">{{ r }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Horário</legend>
        <div class="chips">
          <button v-for="s in SCHEDULES" :key="s" type="button" class="chip" :aria-pressed="d.period === s" @click="toggle('period', s)">{{ s }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Objetivo</legend>
        <div class="chips">
          <button v-for="g in GOALS" :key="g" type="button" class="chip" :aria-pressed="d.goal === g" @click="toggle('goal', g)">{{ g }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Estilo de jogador</legend>
        <div class="chips">
          <button v-for="s in PLAY_STYLES" :key="s" type="button" class="chip" :aria-pressed="d.style === s" @click="toggle('style', s)">{{ s }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Disponibilidade</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="!!d.now" @click="toggle('now', true)">Online ou procurando agora</button>
        </div>
      </fieldset>

      <div class="sheet-actions">
        <button class="btn btn--ghost" @click="d = {}">Limpar</button>
        <button class="btn" @click="emit('apply', d)">Aplicar</button>
      </div>
    </div>
  </Sheet>
</template>

<style scoped>
.adv-head { display: flex; align-items: center; gap: var(--space-xs); margin-bottom: calc(var(--space-md) * -1); }
.locked { opacity: 0.6; }
.sheet-actions { position: sticky; bottom: 0; display: grid; grid-template-columns: 1fr 2fr; gap: var(--space-sm); padding-top: var(--space-xs); background: var(--color-surface); }
</style>
