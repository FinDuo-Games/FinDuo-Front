<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarCheck, CalendarX, Minus, Plus } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { GAMES, PLATFORMS, gameById } from '@/domain/games'
import { rangeLabel, rangesOn } from '@/domain/availability'
import { validateParty, type PartyDraft } from '@/domain/parties'
import { addDays, durationLabel, isoDate, toMinutes } from '@/domain/time'
import { ME } from '@/domain/types'
import { db } from '@/services/local/db'
import { partiesService } from '@/services/parties.service'
import { groupsService } from '@/services/groups.service'
import { communityById } from '@/services/communities.service'
import { feedback } from '@/shared/composables/feedback'

/** Criar ou editar partida. Aceita ?comunidade=ID e ?grupo=1 (traz o grupo junto). */
const props = defineProps<{ id?: string }>()
const route = useRoute()
const router = useRouter()

const editing = computed(() => (props.id ? partiesService.get(props.id) : undefined))
const community = computed(() => (typeof route.query.comunidade === 'string' ? communityById(route.query.comunidade) : undefined))
const fromGroup = computed(() => route.query.grupo === '1' && !!db.group)

function initial(): PartyDraft {
  const e = editing.value
  if (e) return { game: e.game, mode: e.mode, title: e.title, description: e.description, size: e.size, rankMin: e.rankMin, rankMax: e.rankMax, platform: e.platform, mic: e.mic, date: e.date, time: e.time, durationMin: e.durationMin, visibility: e.visibility }
  const g = db.group
  const game = fromGroup.value ? g!.game : community.value?.game ?? db.me.games.find((x) => gameById(x.game))?.game ?? 'valorant'
  const now = new Date()
  const time = now.getHours() < 20 ? '21:00' : '22:00'
  return {
    game, mode: gameById(game)?.modes[0] ?? '', title: fromGroup.value ? `Partida do ${g!.name}` : community.value ? `Partida da ${community.value.name}` : '',
    description: '', size: fromGroup.value ? g!.size : gameById(game)?.sizes.at(-1) ?? 5, rankMin: fromGroup.value ? g!.rankMin : undefined, rankMax: fromGroup.value ? g!.rankMax : undefined,
    platform: db.me.platform, mic: 'opcional', date: now.getHours() < 21 ? isoDate() : addDays(isoDate(), 1), time, durationMin: 120,
    visibility: fromGroup.value ? 'privada' : 'publica',
  }
}
const d = ref<PartyDraft>(initial())
const tried = ref(false)
const game = computed(() => gameById(d.value.game))
watch(() => d.value.game, (g, old) => {
  if (!old || g === old) return
  d.value.mode = gameById(g)?.modes[0] ?? ''
  d.value.rankMin = d.value.rankMax = undefined
})
const errors = computed(() => validateParty(d.value, Date.now(), editing.value?.participants.length ?? (fromGroup.value ? groupsService.memberIds().length : 1)))
const err = (k: keyof PartyDraft) => (tried.value ? errors.value[k] : undefined)

/* encaixa na sua agenda? */
const free = computed(() => (d.value.date ? rangesOn(db.me.availability, d.value.date) : []))
const fits = computed(() => {
  const m = toMinutes(d.value.time)
  return free.value.some((r) => m >= r.start && m < r.end)
})

function submit() {
  tried.value = true
  const first = Object.keys(errors.value)[0]
  if (first) {
    document.getElementById(`f-${first}`)?.focus()
    return
  }
  const r = editing.value
    ? partiesService.update(editing.value.id, d.value)
    : partiesService.create(d.value, {
        communityId: community.value?.id,
        groupId: fromGroup.value ? db.group!.id : undefined,
        participants: fromGroup.value ? groupsService.memberIds() : undefined,
      })
  if (feedback(r, editing.value ? 'Partida atualizada.' : 'Partida criada! Quem combina vai pedir pra entrar.')) router.replace(`/partidas/${r.value.id}`)
}
const DURATIONS = [30, 60, 90, 120, 180, 240, 360]
</script>

<template>
  <AppHeader :title="editing ? 'Editar partida' : 'Criar partida'" back :bell="false" />
  <main class="page">
    <EmptyState v-if="id && (!editing || editing.hostId !== ME)" :icon="CalendarX" title="Não dá pra editar essa partida" text="Ela não existe ou você não é o anfitrião.">
      <RouterLink to="/partidas" class="btn">Ver partidas</RouterLink>
    </EmptyState>

    <form v-else class="form" novalidate @submit.prevent="submit">
      <p v-if="community" class="notice">Partida da comunidade <strong>{{ community.emoji }} {{ community.name }}</strong>.</p>
      <p v-if="fromGroup" class="notice">Seu grupo entra junto: {{ groupsService.memberIds().length }} {{ groupsService.memberIds().length === 1 ? 'jogador' : 'jogadores' }}.</p>

      <div class="pair">
        <label class="field">
          <span>Jogo</span>
          <select id="f-game" v-model="d.game" class="input" :disabled="!!editing">
            <option v-for="g in GAMES" :key="g.id" :value="g.id">{{ g.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>Modo</span>
          <select id="f-mode" v-model="d.mode" class="input">
            <option v-for="m in game?.modes ?? []" :key="m" :value="m">{{ m }}</option>
          </select>
        </label>
      </div>

      <label class="field">
        <span>Título</span>
        <input id="f-title" v-model="d.title" class="input" maxlength="60" placeholder="Ex.: Ranked de quinta, falta duelista" :aria-invalid="!!err('title')" />
        <span v-if="err('title')" class="field-error">{{ err('title') }}</span>
      </label>
      <label class="field">
        <span>Descrição (opcional)</span>
        <textarea id="f-description" v-model="d.description" class="input" maxlength="300" placeholder="Combinados, call, o que você espera" />
      </label>

      <div class="field">
        <span id="size-label">Jogadores (com você)</span>
        <div class="stepper" role="group" aria-labelledby="size-label">
          <button type="button" class="icon-btn" aria-label="Menos um" :disabled="d.size <= 2" @click="d.size--"><Minus :size="18" aria-hidden="true" /></button>
          <output id="f-size" class="stepper-val" aria-live="polite">{{ d.size }}</output>
          <button type="button" class="icon-btn" aria-label="Mais um" :disabled="d.size >= 10" @click="d.size++"><Plus :size="18" aria-hidden="true" /></button>
        </div>
        <span v-if="err('size')" class="field-error">{{ err('size') }}</span>
      </div>

      <div class="pair">
        <label class="field">
          <span>Elo mínimo</span>
          <select id="f-rankMin" v-model="d.rankMin" class="input">
            <option :value="undefined">Sem mínimo</option>
            <option v-for="r in game?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
        <label class="field">
          <span>Elo máximo</span>
          <select id="f-rankMax" v-model="d.rankMax" class="input" :aria-invalid="!!err('rankMax')">
            <option :value="undefined">Sem máximo</option>
            <option v-for="r in game?.ranks ?? []" :key="r" :value="r">{{ r }}</option>
          </select>
        </label>
      </div>
      <span v-if="err('rankMax')" class="field-error">{{ err('rankMax') }}</span>

      <fieldset>
        <legend class="label">Plataforma</legend>
        <div class="chips">
          <button type="button" class="chip" :aria-pressed="d.platform === 'Qualquer'" @click="d.platform = 'Qualquer'">Qualquer (crossplay)</button>
          <button v-for="p in PLATFORMS" :key="p" type="button" class="chip" :aria-pressed="d.platform === p" @click="d.platform = p">{{ p }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend class="label">Microfone</legend>
        <div class="seg">
          <button type="button" :aria-pressed="d.mic === 'opcional'" @click="d.mic = 'opcional'">Opcional</button>
          <button type="button" :aria-pressed="d.mic === 'obrigatorio'" @click="d.mic = 'obrigatorio'">Obrigatório</button>
        </div>
      </fieldset>

      <div class="pair">
        <label class="field">
          <span>Data</span>
          <input id="f-date" v-model="d.date" type="date" class="input" :min="isoDate()" :aria-invalid="!!err('date')" />
          <span v-if="err('date')" class="field-error">{{ err('date') }}</span>
        </label>
        <label class="field">
          <span>Horário</span>
          <input id="f-time" v-model="d.time" type="time" class="input" :aria-invalid="!!err('time')" />
          <span v-if="err('time')" class="field-error">{{ err('time') }}</span>
        </label>
      </div>
      <p class="agenda" :class="fits ? 'agenda--ok' : 'agenda--warn'">
        <CalendarCheck :size="15" aria-hidden="true" />
        <template v-if="fits">Dentro da sua agenda ({{ free.map(rangeLabel).join(', ') }}).</template>
        <template v-else-if="free.length">Fora da sua agenda nesse dia ({{ free.map(rangeLabel).join(', ') }}).</template>
        <template v-else>Esse dia está como indisponível na sua agenda.</template>
      </p>

      <label class="field">
        <span>Duração</span>
        <select id="f-durationMin" v-model.number="d.durationMin" class="input">
          <option v-for="m in DURATIONS" :key="m" :value="m">{{ durationLabel(m) }}</option>
        </select>
      </label>

      <fieldset>
        <legend class="label">Quem pode ver</legend>
        <div class="seg">
          <button type="button" :aria-pressed="d.visibility === 'publica'" @click="d.visibility = 'publica'">Pública</button>
          <button type="button" :aria-pressed="d.visibility === 'privada'" @click="d.visibility = 'privada'">Privada (só convite)</button>
        </div>
      </fieldset>

      <button class="btn btn--lg btn--block" type="submit">{{ editing ? 'Salvar mudanças' : 'Criar partida' }}</button>
    </form>
  </main>
</template>

<style scoped>
.stepper { display: inline-flex; align-items: center; gap: var(--space-sm); padding: 4px; border-radius: var(--radius-md); background: var(--color-surface-2); justify-self: start; }
.stepper-val { min-width: 2rem; text-align: center; font-size: var(--text-lg); font-weight: 800; font-variant-numeric: tabular-nums; }
.agenda { display: flex; gap: 6px; align-items: flex-start; font-size: var(--text-xs); margin-top: calc(var(--space-sm) * -1); }
.agenda svg { flex: none; margin-top: 1px; }
.agenda--ok { color: #86efac; }
.agenda--warn { color: #fcd34d; }
</style>
