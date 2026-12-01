/** Central de partidas: seções e filtros. */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { rankInRange, type Platform, type Schedule } from '@/domain/games'
import { byStart, effectiveStatus, freeSeats, isActive, isPast, partyPeriod } from '@/domain/parties'
import { addDays, isoDate } from '@/domain/time'
import { ME, type Party, type PartyStatus } from '@/domain/types'
import { db } from '@/services/local/db'
import { clock } from '@/services/local/simulator'
import { partiesService } from '@/services/parties.service'

export interface PartyFilters {
  game?: string
  rank?: string
  platform?: Platform
  mode?: string
  when?: 'hoje' | 'amanha' | 'semana'
  period?: Schedule
  seats?: number
}

export const usePartiesStore = defineStore('parties', () => {
  const now = computed(() => clock.coarse)
  const statusOf = (p: Party): PartyStatus => effectiveStatus(p, now.value)
  const visible = computed(() => db.parties.filter((p) => !db.blocked.includes(p.hostId)))

  function available(f: PartyFilters = {}) {
    const today = isoDate(now.value)
    return visible.value
      .filter((p) => {
        const s = statusOf(p)
        if (p.visibility !== 'publica' || p.hostId === ME || p.participants.includes(ME) || !(s === 'aberta' || s === 'completa')) return false
        if (f.game && p.game !== f.game) return false
        if (f.rank && !rankInRange(p.game, f.rank, p.rankMin, p.rankMax)) return false
        if (f.platform && p.platform !== 'Qualquer' && p.platform !== f.platform) return false
        if (f.mode && p.mode !== f.mode) return false
        if (f.when === 'hoje' && p.date !== today) return false
        if (f.when === 'amanha' && p.date !== addDays(today, 1)) return false
        if (f.when === 'semana' && p.date > addDays(today, 7)) return false
        if (f.period && partyPeriod(p.time) !== f.period) return false
        if (f.seats && freeSeats(p) < f.seats) return false
        return true
      })
      .sort((a, b) => Number(statusOf(a) === 'completa') - Number(statusOf(b) === 'completa') || byStart(a, b))
  }

  const upcoming = computed(() => visible.value.filter((p) => p.participants.includes(ME) && isActive(statusOf(p))).sort(byStart))
  const mine = computed(() => db.parties.filter((p) => p.hostId === ME).sort((a, b) => Number(isPast(statusOf(a))) - Number(isPast(statusOf(b))) || byStart(a, b)))
  const invites = computed(() => visible.value.filter((p) => p.invites.includes(ME) && isActive(statusOf(p))).sort(byStart))
  const requested = computed(() => visible.value.filter((p) => p.requests.includes(ME) && isActive(statusOf(p))))
  const history = computed(() => db.parties.filter((p) => p.participants.includes(ME) && isPast(statusOf(p))).sort((a, b) => byStart(b, a)))
  /** Pedidos pendentes nas partidas que você organiza. */
  const incoming = computed(() => db.parties.filter((p) => p.hostId === ME && isActive(statusOf(p))).reduce((n, p) => n + p.requests.length, 0))

  return {
    ...partiesService,
    statusOf, available, upcoming, mine, invites, requested, history, incoming,
    /** Número da aba Partidas: convites recebidos + pedidos nas suas partidas. */
    badge: computed(() => invites.value.length + incoming.value),
    byCommunity: (id: string) => visible.value.filter((p) => p.communityId === id).sort(byStart),
  }
})
