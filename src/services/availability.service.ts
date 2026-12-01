/** Agenda semanal, exceções e status "agora" (Bora jogar agora?). Sem localização. */
import { normalizeRanges, periodsOf, rangeError, weeklyOverlap } from '@/domain/availability'
import { compatibility, type Compatibility } from '@/domain/compatibility'
import { type Platform } from '@/domain/games'
import { uid } from '@/domain/hash'
import { isoDate } from '@/domain/time'
import { ME, fail, ok, type Availability, type AvailabilityException, type DemoUser, type Presence, type Result, type TimeRange, type UserId } from '@/domain/types'
import type { AvailabilityService } from '@/services/contracts'
import { USERS } from '@/mocks/users'
import { db } from '@/services/local/db'
import { matchableOfUser, myMatchable, userOf } from '@/services/users.service'

export const PRESENCE_LABEL: Record<Presence, string> = {
  online: 'Online',
  procurando: 'Procurando jogadores',
  'em-partida': 'Em partida',
  indisponivel: 'Indisponível',
  ausente: 'Ausente',
}

function checkRanges(ranges: TimeRange[]): string | null {
  for (const r of ranges) {
    const e = rangeError(r)
    if (e) return e
  }
  return null
}

export function save(av: Availability): Result<Availability> {
  for (const d of Object.values(av.week)) {
    if (d.off) continue
    if (!d.ranges.length) return fail('Dia marcado como livre precisa de pelo menos um horário.')
    const e = checkRanges(d.ranges)
    if (e) return fail(e)
  }
  const clean: Availability = {
    week: Object.fromEntries(Object.entries(av.week).map(([k, d]) => [k, { off: d.off, ranges: d.off ? [] : normalizeRanges(d.ranges) }])) as Availability['week'],
    exceptions: av.exceptions,
  }
  db.me.availability = clean
  db.me.schedule = periodsOf(clean)
  return ok(clean)
}

export function addException(x: Omit<AvailabilityException, 'id'>, now = Date.now()): Result<AvailabilityException> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return fail('Escolha a data.')
  if (x.date < isoDate(now)) return fail('Escolha uma data a partir de hoje.')
  if (!x.off) {
    if (!x.ranges.length) return fail('Coloque o horário excepcional.')
    const e = checkRanges(x.ranges)
    if (e) return fail(e)
  }
  const ex: AvailabilityException = { ...x, id: uid('ex'), ranges: x.off ? [] : normalizeRanges(x.ranges), note: x.note?.trim() || undefined }
  db.me.availability.exceptions = [...db.me.availability.exceptions.filter((e) => e.date !== x.date), ex].sort((a, b) => a.date.localeCompare(b.date))
  return ok(ex)
}

export function removeException(id: string) {
  db.me.availability.exceptions = db.me.availability.exceptions.filter((e) => e.id !== id)
}

export function setPresence(status: Presence, game?: string, now = Date.now()) {
  db.presence = { status, game: status === 'procurando' ? game ?? db.presence.game ?? db.me.games[0]?.game : undefined, since: now }
}

export interface NowFilters {
  game?: string
  platform?: Platform
  includeOnline?: boolean
  favorites?: boolean
}

/** Quem está disponível agora, mais compatível primeiro. */
export function lookingNow(f: NowFilters = {}): { user: DemoUser; compat: Compatibility }[] {
  const me = myMatchable()
  return USERS.filter(
    (u) =>
      !db.blocked.includes(u.id) &&
      (u.presence === 'procurando' || (f.includeOnline && u.presence === 'online')) &&
      (!f.game || u.games.some((g) => g.game === f.game)) &&
      (!f.platform || u.platform === f.platform) &&
      (!f.favorites || db.favorites.includes(u.id)),
  )
    .map((user) => ({ user, compat: compatibility(me, matchableOfUser(user), { focusGame: f.game ?? user.lookingFor }) }))
    .sort((a, b) => Number(b.user.presence === 'procurando') - Number(a.user.presence === 'procurando') || b.compat.score - a.compat.score || a.user.id.localeCompare(b.user.id))
}

export const availabilityService = {
  mine: () => db.me.availability,
  save,
  addException,
  removeException,
  presence: () => db.presence,
  setPresence,
  lookingNow,
  overlapWith(userId: UserId) {
    const other = userId === ME ? db.me.availability : userOf(userId)?.availability
    return other ? weeklyOverlap(db.me.availability, other) : { minutes: 0, days: [] }
  },
} satisfies AvailabilityService
