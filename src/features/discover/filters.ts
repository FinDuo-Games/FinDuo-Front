/** Filtros do deck moram na URL (dá pra compartilhar o link filtrado). Aqui vira DeckFilters e volta. */
import type { LocationQuery } from 'vue-router'
import { PLATFORMS, SCHEDULES, gameById, type GroupSize, type Platform, type Schedule } from '@/domain/games'
import { ADVANCED_FILTERS, type DeckFilters } from '@/domain/deck'
import { GOALS, PLAY_STYLES, type Goal, type PlayStyle } from '@/domain/types'

const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

export function fromQuery(q: LocationQuery): DeckFilters {
  const game = str(q.jogo) && gameById(str(q.jogo)!) ? str(q.jogo) : undefined
  const ranks = game ? gameById(game)!.ranks : []
  const size = Number(q.tamanho)
  return {
    game,
    size: ([2, 3, 4, 5] as const).includes(size as GroupSize) ? (size as GroupSize) : undefined,
    kind: q.tipo === 'grupo' ? 'group' : q.tipo === 'jogador' ? 'player' : undefined,
    platform: PLATFORMS.includes(str(q.plataforma) as Platform) ? (str(q.plataforma) as Platform) : undefined,
    mic: q.mic === 'sim' ? true : q.mic === 'nao' ? false : undefined,
    rankMin: ranks.includes(str(q.elomin) ?? '') ? str(q.elomin) : undefined,
    rankMax: ranks.includes(str(q.elomax) ?? '') ? str(q.elomax) : undefined,
    role: game && gameById(game)!.roles.includes(str(q.funcao) ?? '') ? str(q.funcao) : undefined,
    period: SCHEDULES.includes(str(q.horario) as Schedule) ? (str(q.horario) as Schedule) : undefined,
    goal: GOALS.includes(str(q.objetivo) as Goal) ? (str(q.objetivo) as Goal) : undefined,
    style: PLAY_STYLES.includes(str(q.estilo) as PlayStyle) ? (str(q.estilo) as PlayStyle) : undefined,
    now: q.agora === '1' ? true : undefined,
  }
}

export function toQuery(f: DeckFilters): Record<string, string> {
  const q: Record<string, string> = {}
  if (f.game) q.jogo = f.game
  if (f.size) q.tamanho = String(f.size)
  if (f.kind) q.tipo = f.kind === 'group' ? 'grupo' : 'jogador'
  if (f.platform) q.plataforma = f.platform
  if (f.mic !== undefined) q.mic = f.mic ? 'sim' : 'nao'
  if (f.rankMin) q.elomin = f.rankMin
  if (f.rankMax) q.elomax = f.rankMax
  if (f.role) q.funcao = f.role
  if (f.period) q.horario = f.period
  if (f.goal) q.objetivo = f.goal
  if (f.style) q.estilo = f.style
  if (f.now) q.agora = '1'
  return q
}

/** Sem Plus, os filtros avançados são ignorados (e a tela avisa). */
export function allowed(f: DeckFilters, plus: boolean): DeckFilters {
  if (plus) return f
  const out = { ...f }
  for (const k of ADVANCED_FILTERS) delete out[k]
  return out
}
