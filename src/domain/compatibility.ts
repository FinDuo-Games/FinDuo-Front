/**
 * Compatibilidade entre jogadores: pontuação 0–100 determinística e configurável.
 * Mesma entrada, mesma pontuação. Cada fator vira um motivo legível ("Por que vocês combinam?").
 */
import { gameById, gameLabel, rankIndex, type Platform, type Vibe } from '@/domain/games'
import { hoursLabel, weeklyMinutes, weeklyOverlap } from '@/domain/availability'
import type { Availability, GameProfile, Goal, PlayStyle, Presence } from '@/domain/types'

/** O que a compatibilidade precisa saber de um jogador ou grupo. */
export interface Matchable {
  games: GameProfile[]
  platform: Platform
  mic: boolean
  vibe: Vibe
  styles: PlayStyle[]
  goals: Goal[]
  availability: Availability
  presence?: Presence
  /** Funções que esse jogador/grupo procura. */
  wants?: string[]
}

export const FACTORS = ['jogos', 'elo', 'funcoes', 'plataforma', 'horarios', 'estilo', 'clima', 'microfone', 'objetivos', 'disponibilidade'] as const
export type FactorKey = (typeof FACTORS)[number]

export const FACTOR_LABEL: Record<FactorKey, string> = {
  jogos: 'Jogos em comum',
  elo: 'Elo',
  funcoes: 'Funções',
  plataforma: 'Plataforma',
  horarios: 'Horários',
  estilo: 'Estilo de jogo',
  clima: 'Clima',
  microfone: 'Microfone',
  objetivos: 'Objetivos',
  disponibilidade: 'Disponibilidade agora',
}

/** Pesos padrão (somam 100). Dá pra passar outros em `compatibility(..., { weights })`. */
export const DEFAULT_WEIGHTS: Record<FactorKey, number> = {
  jogos: 22,
  elo: 14,
  funcoes: 9,
  plataforma: 9,
  horarios: 13,
  estilo: 7,
  clima: 6,
  microfone: 5,
  objetivos: 8,
  disponibilidade: 7,
}

export interface Factor {
  key: FactorKey
  /** 0..1 */
  score: number
  weight: number
  /** Contribuição na nota final. */
  points: number
  reason?: string
  warning?: string
}

export interface Compatibility {
  score: number
  factors: Factor[]
  /** Motivos positivos, do mais forte pro mais fraco. */
  reasons: string[]
  warnings: string[]
  /** Melhor jogo em comum (o do filtro, se houver). */
  game?: string
}

const RANK_STEP = [1, 0.8, 0.5, 0.2, 0]
const NEAR_VIBES: [Vibe, Vibe][] = [['Competitivo', 'Tryhard'], ['Casual', 'Só zoeira'], ['Casual', 'Aprendendo']]
const PRESENCE_SCORE: Record<Presence, number> = { procurando: 1, online: 0.75, 'em-partida': 0.35, ausente: 0.15, indisponivel: 0 }

function jaccard<T>(a: readonly T[], b: readonly T[]) {
  const common = a.filter((x) => b.includes(x))
  const union = new Set([...a, ...b]).size
  return { common, value: union ? common.length / union : 0 }
}
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}` : xs[0] ?? '')

export function compatibility(
  me: Matchable,
  other: Matchable,
  opts: { weights?: Partial<Record<FactorKey, number>>; focusGame?: string } = {},
): Compatibility {
  const weights = { ...DEFAULT_WEIGHTS, ...opts.weights }
  const f: Record<FactorKey, Omit<Factor, 'key' | 'weight' | 'points'>> = {} as never

  /* jogos */
  const theirGames = other.games.map((g) => g.game)
  const common = me.games.map((g) => g.game).filter((g) => theirGames.includes(g))
  const best = opts.focusGame && common.includes(opts.focusGame) ? opts.focusGame : common[0]
  f.jogos = common.length
    ? { score: Math.min(1, 0.75 + 0.25 * (common.length - 1)), reason: common.length > 1 ? `Jogam ${common.length} jogos em comum: ${list(common.map(gameLabel))}` : `Mesmo jogo: ${gameLabel(common[0])}` }
    : { score: 0, warning: 'Nenhum jogo em comum' }

  /* elo e função no melhor jogo em comum */
  const mine = me.games.find((g) => g.game === best)
  const theirs = other.games.find((g) => g.game === best)
  if (!mine || !theirs) {
    f.elo = { score: 0 }
    f.funcoes = { score: 0 }
  } else {
    const a = rankIndex(best!, mine.rank)
    const b = rankIndex(best!, theirs.rank)
    if (a < 0 || b < 0) f.elo = { score: 0.5 }
    else {
      const diff = Math.abs(a - b)
      f.elo = {
        score: RANK_STEP[Math.min(diff, 4)],
        reason: diff === 0 ? `Mesmo elo em ${gameLabel(best!)} (${mine.rank})` : diff === 1 ? `Elos próximos (${mine.rank} e ${theirs.rank})` : undefined,
        warning: diff >= 3 ? `Elos distantes (${mine.rank} e ${theirs.rank})` : undefined,
      }
    }
    const known = gameById(best!)?.roles
    if (!mine.role || !theirs.role || (known && !known.includes(mine.role))) f.funcoes = { score: 0.5 }
    else if (other.wants?.includes(mine.role)) f.funcoes = { score: 1, reason: `Procura a sua função (${mine.role})` }
    else if (mine.role !== theirs.role) f.funcoes = { score: 0.75, reason: `Funções que se completam (${mine.role} + ${theirs.role})` }
    else f.funcoes = { score: 0.35, warning: `Mesma função (${mine.role})` }
  }

  /* plataforma */
  f.plataforma = me.platform === other.platform
    ? { score: 1, reason: `Mesma plataforma (${me.platform})` }
    : { score: 0.35, warning: `Plataformas diferentes (${me.platform} e ${other.platform})` }

  /* horários */
  const overlap = weeklyOverlap(me.availability, other.availability).minutes
  const base = Math.min(weeklyMinutes(me.availability), weeklyMinutes(other.availability))
  f.horarios = base === 0
    ? { score: 0.3 }
    : overlap === 0
      ? { score: 0, warning: 'Sem horário em comum na semana' }
      : { score: Math.min(1, (overlap / base) * 1.25), reason: overlap >= 180 ? `Horários compatíveis (${hoursLabel(overlap)} por semana em comum)` : undefined }

  /* estilo */
  const st = jaccard(me.styles, other.styles)
  f.estilo = !me.styles.length || !other.styles.length
    ? { score: 0.5 }
    : st.common.length
      ? { score: 0.5 + 0.5 * st.value, reason: `Mesmo estilo: ${list(st.common)}` }
      : { score: 0.2 }

  /* clima */
  if (me.vibe === other.vibe) f.clima = { score: 1, reason: `Mesmo clima: ${me.vibe}` }
  else if (NEAR_VIBES.some(([x, y]) => (x === me.vibe && y === other.vibe) || (y === me.vibe && x === other.vibe))) f.clima = { score: 0.6 }
  else f.clima = { score: 0.2, warning: `Climas diferentes (${me.vibe} e ${other.vibe})` }

  /* microfone */
  f.microfone = me.mic === other.mic
    ? { score: 1, reason: me.mic ? 'Os dois jogam com mic' : 'Os dois preferem chat de texto' }
    : { score: 0.3, warning: 'Um usa mic e o outro não' }

  /* objetivos */
  const go = jaccard(me.goals, other.goals)
  f.objetivos = !me.goals.length || !other.goals.length
    ? { score: 0.5 }
    : go.common.length
      ? { score: 0.6 + 0.4 * go.value, reason: `Objetivos semelhantes: ${list(go.common)}` }
      : { score: 0.15 }

  /* disponibilidade agora */
  const pres = other.presence
  f.disponibilidade = !pres
    ? { score: 0.4 }
    : { score: PRESENCE_SCORE[pres], reason: pres === 'procurando' ? 'Procurando jogadores agora' : pres === 'online' ? 'Online agora' : undefined }

  const totalWeight = FACTORS.reduce((n, k) => n + weights[k], 0) || 1
  const factors: Factor[] = FACTORS.map((key) => ({
    key,
    weight: weights[key],
    ...f[key],
    points: (weights[key] * f[key].score * 100) / totalWeight,
  }))
  const score = Math.round(factors.reduce((n, x) => n + x.points, 0))
  const ranked = [...factors].sort((a, b) => b.points - a.points)
  return {
    score,
    factors,
    reasons: ranked.filter((x) => x.reason).map((x) => x.reason!),
    warnings: ranked.filter((x) => x.warning).map((x) => x.warning!),
    game: best,
  }
}

/** Faixa de leitura da nota. */
export function compatLevel(score: number): { label: string; tone: 'alta' | 'boa' | 'media' | 'baixa' } {
  if (score >= 80) return { label: 'Combinação alta', tone: 'alta' }
  if (score >= 65) return { label: 'Boa combinação', tone: 'boa' }
  if (score >= 45) return { label: 'Combinação média', tone: 'media' }
  return { label: 'Pouca afinidade', tone: 'baixa' }
}
