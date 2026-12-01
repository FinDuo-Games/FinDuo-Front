/** Datas e horários sempre no fuso do aparelho. Datas de calendário viajam como 'AAAA-MM-DD'. */

export const MINUTE_MS = 60_000
export const HOUR_MS = 3_600_000
export const DAY_MS = 86_400_000

const pad = (n: number) => String(n).padStart(2, '0')

/** 'AAAA-MM-DD' da data local. */
export function isoDate(d: Date | number = Date.now()): string {
  const x = typeof d === 'number' ? new Date(d) : d
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}

/** Data local a partir de 'AAAA-MM-DD' e 'HH:MM'. */
export function toDate(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0)
}

export function addDays(date: string, n: number): string {
  const d = toDate(date)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

/** 'HH:MM' → minutos desde a meia-noite. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
/** Minutos → 'HH:MM' (1440 vira '24:00'). */
export function hhmm(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const
export const WEEKDAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const
/** Ordem de exibição: segunda a domingo. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

const monthFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })

/** 'Hoje', 'Amanhã', 'Ontem' ou 'qua, 3 de dez.'. */
export function dayLabel(date: string, today = isoDate()): string {
  if (date === today) return 'Hoje'
  if (date === addDays(today, 1)) return 'Amanhã'
  if (date === addDays(today, -1)) return 'Ontem'
  const d = toDate(date)
  return `${WEEKDAY_SHORT[d.getDay()].toLowerCase()}, ${monthFmt.format(d)}`
}

/** 'agora', 'há 5 min', 'há 3 h', 'ontem', 'há 4 dias' ou a data. */
export function timeAgo(at: number, now = Date.now()): string {
  const diff = Math.max(0, now - at)
  if (diff < MINUTE_MS) return 'agora'
  if (diff < HOUR_MS) return `há ${Math.floor(diff / MINUTE_MS)} min`
  if (diff < DAY_MS) return `há ${Math.floor(diff / HOUR_MS)} h`
  const days = Math.floor(diff / DAY_MS)
  if (days === 1) return 'ontem'
  if (days < 7) return `há ${days} dias`
  return monthFmt.format(at)
}

export function durationLabel(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h${pad(m)}` : `${h}h`
}
