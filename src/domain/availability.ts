import type { Schedule } from '@/domain/games'
import type { Availability, DayAvailability, TimeRange, Weekday } from '@/domain/types'
import { hhmm, toDate } from '@/domain/time'

export const WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6]
const WORKDAYS: Weekday[] = [1, 2, 3, 4, 5]

/** O que cada período "de etiqueta" significa na agenda. */
export const PERIODS: Record<Schedule, { days: Weekday[]; range: TimeRange }> = {
  Manhã: { days: WORKDAYS, range: { start: 8 * 60, end: 12 * 60 } },
  Tarde: { days: WORKDAYS, range: { start: 13 * 60, end: 18 * 60 } },
  Noite: { days: WORKDAYS, range: { start: 19 * 60, end: 24 * 60 } },
  Madrugada: { days: WEEKDAYS, range: { start: 0, end: 3 * 60 } },
  'Fim de semana': { days: [0, 6], range: { start: 14 * 60, end: 24 * 60 } },
}

export function emptyWeek(): Record<Weekday, DayAvailability> {
  return Object.fromEntries(WEEKDAYS.map((d) => [d, { off: true, ranges: [] }])) as unknown as Record<Weekday, DayAvailability>
}

/** Ordena, corta nos limites do dia e junta faixas que se encostam. */
export function normalizeRanges(ranges: TimeRange[]): TimeRange[] {
  const clean = ranges
    .map((r) => ({ start: Math.max(0, Math.min(1440, r.start)), end: Math.max(0, Math.min(1440, r.end)) }))
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start)
  const out: TimeRange[] = []
  for (const r of clean) {
    const last = out[out.length - 1]
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end)
    else out.push({ ...r })
  }
  return out
}

/** Agenda montada a partir dos períodos de etiqueta (Manhã, Noite...). */
export function availabilityFromPeriods(periods: readonly Schedule[]): Availability {
  const week = emptyWeek()
  for (const p of periods) {
    const def = PERIODS[p]
    for (const d of def.days) {
      week[d].off = false
      week[d].ranges = normalizeRanges([...week[d].ranges, def.range])
    }
  }
  return { week, exceptions: [] }
}

const overlapMinutes = (a: TimeRange[], b: TimeRange[]) => overlapRanges(a, b).reduce((n, r) => n + r.end - r.start, 0)

/** Períodos de etiqueta que a agenda cobre (pelo menos 1h dentro do período). */
export function periodsOf(av: Availability): Schedule[] {
  return (Object.keys(PERIODS) as Schedule[]).filter((p) => {
    const def = PERIODS[p]
    return def.days.some((d) => !av.week[d].off && overlapMinutes(av.week[d].ranges, [def.range]) >= 60)
  })
}

export function overlapRanges(a: TimeRange[], b: TimeRange[]): TimeRange[] {
  const out: TimeRange[] = []
  for (const x of a) {
    for (const y of b) {
      const start = Math.max(x.start, y.start)
      const end = Math.min(x.end, y.end)
      if (end > start) out.push({ start, end })
    }
  }
  return normalizeRanges(out)
}

const dayOf = (av: Availability, d: Weekday) => (av.week[d].off ? [] : av.week[d].ranges)

/** Minutos por semana na agenda fixa. */
export function weeklyMinutes(av: Availability): number {
  return WEEKDAYS.reduce<number>((n, d) => n + dayOf(av, d).reduce((m, r) => m + r.end - r.start, 0), 0)
}

/** Horários em comum na semana fixa, dia a dia. */
export function weeklyOverlap(a: Availability, b: Availability) {
  const days = WEEKDAYS.map((day) => ({ day, ranges: overlapRanges(dayOf(a, day), dayOf(b, day)) })).filter((x) => x.ranges.length)
  const minutes = days.reduce((n, x) => n + x.ranges.reduce((m, r) => m + r.end - r.start, 0), 0)
  return { minutes, days }
}

/** Faixas de um dia de calendário, levando em conta exceções. */
export function rangesOn(av: Availability, date: string): TimeRange[] {
  const ex = av.exceptions.find((e) => e.date === date)
  if (ex) return ex.off ? [] : normalizeRanges(ex.ranges)
  return dayOf(av, toDate(date).getDay() as Weekday)
}

/** Está na agenda nesse instante? */
export function isAvailableAt(av: Availability, at: Date): boolean {
  const date = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`
  const m = at.getHours() * 60 + at.getMinutes()
  return rangesOn(av, date).some((r) => m >= r.start && m < r.end)
}

/** Validação de uma faixa digitada. */
export function rangeError(r: TimeRange): string | null {
  if (r.end <= r.start) return 'O fim precisa ser depois do início.'
  if (r.end - r.start < 30) return 'Use pelo menos 30 minutos.'
  return null
}

export const rangeLabel = (r: TimeRange) => `${hhmm(r.start)}–${hhmm(r.end)}`

/** "Xh por semana" arredondado. */
export const hoursLabel = (minutes: number) => `${Math.round(minutes / 6) / 10}h`.replace('.', ',')
