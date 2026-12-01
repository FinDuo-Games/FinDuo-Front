<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarOff, Plus, Trash2 } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import WeekView from '@/shared/components/WeekView.vue'
import Toggle from '@/shared/components/Toggle.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import { PARTY_TABS } from '@/app/nav'
import { availabilityFromPeriods, hoursLabel, rangeLabel, weeklyMinutes, weeklyOverlap } from '@/domain/availability'
import { clone } from '@/domain/clone'
import { dayLabel, hhmm, isoDate, toMinutes, WEEKDAY_LONG, WEEK_ORDER } from '@/domain/time'
import type { Availability, TimeRange, Weekday } from '@/domain/types'
import type { Schedule } from '@/domain/games'
import { availabilityService, PRESENCE_LABEL } from '@/services/availability.service'
import { usersService, userOf } from '@/services/users.service'
import { useFinduo } from '@/stores/finduo'
import { useChat } from '@/stores/chat'
import { confirmAction, feedback, toast } from '@/shared/composables/feedback'

const store = useFinduo()
const chat = useChat()

/* agenda semanal: edita um rascunho, salva de uma vez */
const draft = ref<Availability>(clone(availabilityService.mine()))
const dirty = computed(() => JSON.stringify(draft.value.week) !== JSON.stringify(availabilityService.mine().week))
const today = new Date().getDay() as Weekday

function setOff(d: Weekday, off: boolean) {
  const day = draft.value.week[d]
  day.off = off
  if (!off && !day.ranges.length) day.ranges = [{ start: 19 * 60, end: 23 * 60 }]
}
function setTime(r: TimeRange, key: 'start' | 'end', v: string) {
  if (!v) return
  r[key] = v === '00:00' && key === 'end' ? 1440 : toMinutes(v)
}
function addRange(d: Weekday) {
  const day = draft.value.week[d]
  const last = day.ranges[day.ranges.length - 1]
  const start = last ? Math.min(last.end + 60, 1380) : 19 * 60
  day.ranges.push({ start, end: Math.min(start + 120, 1440) })
}
function preset(periods: Schedule[]) {
  draft.value = { ...availabilityFromPeriods(periods), exceptions: draft.value.exceptions }
  toast('Modelo aplicado. Ajuste e salve.', 'info')
}
function save() {
  const r = availabilityService.save({ ...draft.value, exceptions: availabilityService.mine().exceptions })
  if (feedback(r, 'Agenda salva. Ela já conta no deck e no Bora jogar agora.')) draft.value = clone(r.value)
}
async function discard() {
  if (await confirmAction({ title: 'Descartar mudanças?', confirm: 'Descartar' })) draft.value = clone(availabilityService.mine())
}

/* horários excepcionais */
const exDate = ref(isoDate())
const exOff = ref(true)
const exStart = ref('19:00')
const exEnd = ref('23:00')
const exNote = ref('')
function addException() {
  const r = availabilityService.addException({ date: exDate.value, off: exOff.value, ranges: exOff.value ? [] : [{ start: toMinutes(exStart.value), end: exEnd.value === '00:00' ? 1440 : toMinutes(exEnd.value) }], note: exNote.value })
  if (feedback(r, 'Exceção adicionada.')) exNote.value = ''
}

/* horários em comum com alguém */
const people = computed(() => {
  const ids = new Set<string>([...store.favorites, ...chat.conversations.flatMap((c) => chat.peerOf(c)?.userIds ?? [])])
  if (ids.size < 4) availabilityService.lookingNow().slice(0, 6).forEach((x) => ids.add(x.user.id))
  return [...ids].filter((id) => userOf(id))
})
const compareWith = ref<string>(people.value[0] ?? '')
const other = computed(() => (compareWith.value ? userOf(compareWith.value) : undefined))
const overlap = computed(() => (other.value ? weeklyOverlap(availabilityService.mine(), other.value.availability) : null))
</script>

<template>
  <AppHeader title="Agenda" />
  <SectionTabs label="Seção de partidas" :items="PARTY_TABS" />

  <main class="page">
    <RouterLink to="/agora" class="panel status-link">
      <StatusIndicator :status="store.presence.status" :size="12" />
      <span class="item-main">
        <span class="strong">Agora: {{ PRESENCE_LABEL[store.presence.status] }}</span>
        <span class="muted xsmall">Toque pra mudar seu status e ver quem está on</span>
      </span>
    </RouterLink>

    <section class="section" aria-labelledby="week-title">
      <div class="section-head">
        <h2 id="week-title" class="section-title">Sua semana</h2>
        <span class="muted small">{{ hoursLabel(weeklyMinutes(availabilityService.mine())) }} por semana</span>
      </div>
      <div class="panel"><WeekView :mine="availabilityService.mine()" :today="today" /></div>
      <p class="hint">Sua agenda entra na compatibilidade do deck, no Bora jogar agora e nas partidas.</p>
    </section>

    <section class="section" aria-labelledby="edit-title">
      <h2 id="edit-title" class="section-title">Editar horários</h2>
      <div class="chips">
        <button type="button" class="chip" @click="preset(['Noite'])">Noites de semana</button>
        <button type="button" class="chip" @click="preset(['Noite', 'Fim de semana'])">Noites + fim de semana</button>
        <button type="button" class="chip" @click="preset(['Madrugada', 'Fim de semana'])">Madrugada + fim de semana</button>
        <button type="button" class="chip" @click="preset(['Tarde', 'Noite'])">Tarde e noite</button>
      </div>
      <ul class="days">
        <li v-for="d in WEEK_ORDER" :key="d" class="day panel">
          <Toggle :model-value="!draft.week[d].off" :label="WEEKDAY_LONG[d]" :description="draft.week[d].off ? 'Indisponível' : draft.week[d].ranges.map(rangeLabel).join(', ')" @update:model-value="(v) => setOff(d, !v)" />
          <template v-if="!draft.week[d].off">
            <div v-for="(r, i) in draft.week[d].ranges" :key="i" class="range">
              <label class="field"><span class="visually-hidden">Início {{ WEEKDAY_LONG[d] }}</span>
                <input type="time" class="input" :value="hhmm(r.start)" step="900" @change="setTime(r, 'start', ($event.target as HTMLInputElement).value)" />
              </label>
              <span class="muted" aria-hidden="true">até</span>
              <label class="field"><span class="visually-hidden">Fim {{ WEEKDAY_LONG[d] }}</span>
                <input type="time" class="input" :value="r.end === 1440 ? '00:00' : hhmm(r.end)" step="900" @change="setTime(r, 'end', ($event.target as HTMLInputElement).value)" />
              </label>
              <button class="icon-btn" :aria-label="`Tirar horário ${i + 1} de ${WEEKDAY_LONG[d]}`" :disabled="draft.week[d].ranges.length === 1" @click="draft.week[d].ranges.splice(i, 1)"><Trash2 :size="16" aria-hidden="true" /></button>
            </div>
            <button v-if="draft.week[d].ranges.length < 3" type="button" class="link-btn small" @click="addRange(d)"><Plus :size="14" aria-hidden="true" /> Outro horário</button>
          </template>
        </li>
      </ul>
      <p class="hint">Fim em 00:00 = até a meia-noite.</p>
      <div v-if="dirty" class="save-row">
        <button class="btn btn--ghost" @click="discard">Descartar</button>
        <button class="btn" @click="save">Salvar agenda</button>
      </div>
    </section>

    <section class="section" aria-labelledby="ex-title">
      <h2 id="ex-title" class="section-title">Horários excepcionais</h2>
      <ul v-if="availabilityService.mine().exceptions.length" class="item-list">
        <li v-for="x in availabilityService.mine().exceptions" :key="x.id" class="item">
          <span class="ex-icon"><CalendarOff :size="16" aria-hidden="true" /></span>
          <span class="item-main">
            <span class="item-title">{{ dayLabel(x.date) }}</span>
            <span class="item-meta">{{ x.off ? 'Indisponível' : x.ranges.map(rangeLabel).join(', ') }}<template v-if="x.note"> · {{ x.note }}</template></span>
          </span>
          <button class="icon-btn" :aria-label="`Tirar exceção de ${dayLabel(x.date)}`" @click="availabilityService.removeException(x.id); toast('Exceção removida.')"><Trash2 :size="16" aria-hidden="true" /></button>
        </li>
      </ul>
      <div class="panel form">
        <div class="pair">
          <label class="field"><span>Data</span><input v-model="exDate" type="date" class="input" :min="isoDate()" /></label>
          <label class="field"><span>Nota (opcional)</span><input v-model="exNote" class="input" maxlength="40" placeholder="Ex.: viagem" /></label>
        </div>
        <Toggle v-model="exOff" label="Dia todo indisponível" />
        <div v-if="!exOff" class="pair">
          <label class="field"><span>Das</span><input v-model="exStart" type="time" class="input" /></label>
          <label class="field"><span>Até</span><input v-model="exEnd" type="time" class="input" /></label>
        </div>
        <button class="btn btn--ghost btn--block" @click="addException">Adicionar exceção</button>
      </div>
    </section>

    <section class="section" aria-labelledby="cmp-title">
      <h2 id="cmp-title" class="section-title">Horários em comum</h2>
      <label class="field">
        <span>Comparar com</span>
        <select v-model="compareWith" class="input">
          <option v-for="id in people" :key="id" :value="id">{{ usersService.nameOf(id) }}</option>
        </select>
      </label>
      <div v-if="other && overlap" class="panel">
        <p class="small"><strong>{{ overlap.minutes ? hoursLabel(overlap.minutes) : 'Nenhuma hora' }}</strong> em comum por semana com {{ other.tag }}.</p>
        <WeekView :mine="availabilityService.mine()" :other="other.availability" :other-name="other.tag" :today="today" />
        <span class="demo-tag">agenda de demonstração</span>
      </div>
    </section>
  </main>
</template>

<style scoped>
.status-link { display: flex; align-items: center; gap: var(--space-sm); color: inherit; text-decoration: none; grid-template-columns: none; }
.days { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-xs); }
.day { gap: var(--space-xs); }
.range { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto; align-items: center; gap: var(--space-xs); }
.range .field { min-width: 0; }
.range .input { min-height: 2.5rem; min-width: 0; padding-inline: var(--space-sm); }
.save-row { position: sticky; bottom: calc(var(--tabbar-space) + var(--space-xs)); z-index: 5; display: grid; grid-template-columns: 1fr 2fr; gap: var(--space-sm); }
.ex-icon { flex: none; width: 2.25rem; height: 2.25rem; display: grid; place-items: center; border-radius: var(--radius-md); background: var(--color-surface-2); color: var(--color-warn); }
</style>
