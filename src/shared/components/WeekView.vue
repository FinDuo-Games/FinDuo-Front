<script setup lang="ts">
import { computed } from 'vue'
import { overlapRanges, rangeLabel } from '@/domain/availability'
import { WEEKDAY_SHORT, WEEK_ORDER } from '@/domain/time'
import type { Availability, TimeRange, Weekday } from '@/domain/types'

/**
 * Semana em barras (00h–24h). Com `other`, desenha a agenda da outra pessoa por baixo
 * e destaca em verde os horários em comum.
 */
const props = defineProps<{ mine: Availability; other?: Availability; otherName?: string; today?: Weekday }>()

const pct = (m: number) => `${(m / 1440) * 100}%`
const span = (r: TimeRange) => ({ left: pct(r.start), width: pct(r.end - r.start) })
const day = (av: Availability, d: Weekday) => (av.week[d].off ? [] : av.week[d].ranges)
const rows = computed(() =>
  WEEK_ORDER.map((d) => {
    const mine = day(props.mine, d)
    const other = props.other ? day(props.other, d) : []
    return { d, mine, other, both: props.other ? overlapRanges(mine, other) : [] }
  }),
)
</script>

<template>
  <div class="week" role="table" :aria-label="other ? `Agenda: você e ${otherName}` : 'Sua agenda da semana'">
    <div class="scale" aria-hidden="true"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
    <div v-for="r in rows" :key="r.d" class="day" role="row" :class="{ 'day--today': today === r.d }">
      <span class="day-name" role="rowheader">{{ WEEKDAY_SHORT[r.d] }}</span>
      <span class="track" role="cell" :aria-label="r.mine.length ? r.mine.map(rangeLabel).join(', ') : 'livre de jogo'">
        <span v-for="(x, i) in r.other" :key="`o${i}`" class="bar bar--other" :style="span(x)" />
        <span v-for="(x, i) in r.mine" :key="`m${i}`" class="bar bar--mine" :class="{ 'bar--thin': other }" :style="span(x)" />
        <span v-for="(x, i) in r.both" :key="`b${i}`" class="bar bar--both" :style="span(x)" />
      </span>
    </div>
    <div v-if="other" class="legend" aria-hidden="true">
      <span><i class="sw sw--mine" /> Você</span>
      <span><i class="sw sw--other" /> {{ otherName }}</span>
      <span><i class="sw sw--both" /> Em comum</span>
    </div>
  </div>
</template>

<style scoped>
.week { display: grid; gap: 6px; }
.scale { display: flex; justify-content: space-between; margin-left: 2.5rem; color: var(--color-muted); font-size: 0.625rem; }
.day { display: grid; grid-template-columns: 2rem 1fr; gap: 0.5rem; align-items: center; }
.day-name { font-size: var(--text-xs); font-weight: 600; color: var(--color-text-2); }
.day--today .day-name { color: var(--color-brand-2); }
.track { position: relative; height: 18px; border-radius: 6px; background: repeating-linear-gradient(90deg, var(--color-surface-2) 0 calc(25% - 1px), var(--color-surface-3) calc(25% - 1px) 25%); overflow: hidden; }
.bar { position: absolute; top: 0; bottom: 0; border-radius: 5px; }
.bar--mine { background: var(--gradient-brand); }
.bar--mine.bar--thin { top: 0; bottom: 50%; border-radius: 5px 5px 0 0; }
.bar--other { top: 50%; bottom: 0; background: color-mix(in srgb, #38bdf8 60%, transparent); border-radius: 0 0 5px 5px; }
.bar--both { top: 3px; bottom: 3px; background: var(--color-like); box-shadow: 0 0 10px color-mix(in srgb, var(--color-like) 60%, transparent); }
.legend { display: flex; flex-wrap: wrap; gap: var(--space-md); margin-top: 4px; font-size: var(--text-xs); color: var(--color-text-2); }
.legend span { display: inline-flex; align-items: center; gap: 5px; }
.sw { width: 12px; height: 8px; border-radius: 3px; display: inline-block; }
.sw--mine { background: var(--gradient-brand); }
.sw--other { background: color-mix(in srgb, #38bdf8 60%, transparent); }
.sw--both { background: var(--color-like); }
</style>
