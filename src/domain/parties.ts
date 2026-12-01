/** Regras das partidas: status efetivo, vagas, quem pode entrar e validação do formulário. */
import { gameById, rankIndex, rankInRange, type Platform, type Schedule } from '@/domain/games'
import { isoDate, toDate, toMinutes } from '@/domain/time'
import type { GameProfile, Party, PartyStatus, UserId } from '@/domain/types'

export const STATUS_LABEL: Record<PartyStatus, string> = {
  aberta: 'Aberta',
  completa: 'Completa',
  'em-andamento': 'Em andamento',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
}

export const partyStart = (p: Pick<Party, 'date' | 'time'>) => toDate(p.date, p.time)
export const partyEnd = (p: Pick<Party, 'date' | 'time' | 'durationMin'>) => new Date(partyStart(p).getTime() + p.durationMin * 60_000)

/**
 * Status que a tela mostra. Cancelada/finalizada/em andamento valem como foram salvas.
 * Aberta vira "finalizada" quando o horário já passou e "completa" quando não sobra vaga.
 */
export function effectiveStatus(p: Party, now = Date.now()): PartyStatus {
  if (p.status !== 'aberta') return p.status
  if (now >= partyEnd(p).getTime()) return 'finalizada'
  return p.participants.length >= p.size ? 'completa' : 'aberta'
}

export const freeSeats = (p: Party) => Math.max(0, p.size - p.participants.length)
export const isActive = (s: PartyStatus) => s === 'aberta' || s === 'completa' || s === 'em-andamento'
export const isPast = (s: PartyStatus) => s === 'finalizada' || s === 'cancelada'

/** Período do dia em que a partida começa. */
export function partyPeriod(time: string): Schedule {
  const m = toMinutes(time)
  if (m < 5 * 60) return 'Madrugada'
  if (m < 12 * 60) return 'Manhã'
  if (m < 18 * 60) return 'Tarde'
  return 'Noite'
}

export interface Joiner {
  id: UserId
  games: GameProfile[]
  platform: Platform
  mic: boolean
}

/** Motivo pelo qual o jogador não pode pedir pra entrar, ou null se pode. */
export function joinBlocker(p: Party, who: Joiner, now = Date.now()): string | null {
  const status = effectiveStatus(p, now)
  if (p.hostId === who.id) return 'Você é o anfitrião.'
  if (p.participants.includes(who.id)) return 'Você já está na partida.'
  if (p.requests.includes(who.id)) return 'Pedido já enviado.'
  if (status === 'cancelada') return 'A partida foi cancelada.'
  if (status === 'finalizada') return 'A partida já acabou.'
  if (status === 'em-andamento') return 'A partida já começou.'
  if (status === 'completa') return 'Não tem vaga.'
  if (p.visibility === 'privada' && !p.invites.includes(who.id)) return 'Partida privada: só entra com convite.'
  if (p.platform !== 'Qualquer' && p.platform !== who.platform) return `É pra quem joga no ${p.platform}.`
  if (p.mic === 'obrigatorio' && !who.mic) return 'Essa partida pede microfone.'
  if (p.rankMin || p.rankMax) {
    const rank = who.games.find((g) => g.game === p.game)?.rank
    if (!rankInRange(p.game, rank, p.rankMin, p.rankMax)) return rank ? `Seu elo (${rank}) está fora da faixa.` : 'Coloque seu elo nesse jogo no perfil.'
  }
  return null
}

export interface PartyDraft {
  game: string
  mode: string
  title: string
  description: string
  size: number
  rankMin?: string
  rankMax?: string
  platform: Party['platform']
  mic: Party['mic']
  date: string
  time: string
  durationMin: number
  visibility: Party['visibility']
}

/** Erros por campo; objeto vazio = válido. */
export function validateParty(d: PartyDraft, now = Date.now(), minParticipants = 1): Partial<Record<keyof PartyDraft, string>> {
  const e: Partial<Record<keyof PartyDraft, string>> = {}
  const g = gameById(d.game)
  if (!g) e.game = 'Escolha um jogo.'
  if (!d.mode.trim()) e.mode = 'Escolha o modo.'
  const t = d.title.trim()
  if (t.length < 3) e.title = 'Dê um título de pelo menos 3 letras.'
  else if (t.length > 60) e.title = 'Use até 60 caracteres.'
  if (d.description.length > 300) e.description = 'Use até 300 caracteres.'
  if (!Number.isInteger(d.size) || d.size < 2 || d.size > 10) e.size = 'De 2 a 10 jogadores.'
  else if (d.size < minParticipants) e.size = `Já tem ${minParticipants} na partida.`
  if (g && d.rankMin && d.rankMax && rankIndex(d.game, d.rankMin) > rankIndex(d.game, d.rankMax)) e.rankMax = 'O máximo precisa ser maior que o mínimo.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e.date = 'Escolha a data.'
  else if (d.date < isoDate(now)) e.date = 'Essa data já passou.'
  if (!/^\d{2}:\d{2}$/.test(d.time)) e.time = 'Escolha o horário.'
  else if (!e.date && toDate(d.date, d.time).getTime() < now - 5 * 60_000) e.time = 'Esse horário já passou.'
  if (d.durationMin < 15 || d.durationMin > 600) e.durationMin = 'Entre 15 min e 10 h.'
  return e
}

export const byStart = (a: Party, b: Party) => partyStart(a).getTime() - partyStart(b).getTime()
