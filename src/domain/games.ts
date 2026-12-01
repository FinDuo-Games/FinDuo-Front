export type GroupSize = 2 | 3 | 4 | 5

export const SIZE_LABEL: Record<GroupSize, string> = {
  2: 'Duo',
  3: 'Trio',
  4: 'Squad',
  5: 'Time',
}

export interface Game {
  id: string
  name: string
  short: string
  sizes: GroupSize[]
  ranks: string[]
  roles: string[]
  /** Modos de jogo pra organizar partidas. */
  modes: string[]
}

export const GAMES: Game[] = [
  {
    id: 'valorant',
    name: 'Valorant',
    short: 'VAL',
    sizes: [2, 3, 5],
    ranks: ['Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Ascendente', 'Imortal', 'Radiante'],
    roles: ['Duelista', 'Controlador', 'Iniciador', 'Sentinela'],
    modes: ['Competitivo', 'Premier', 'Sem classificação', 'Spike Rush', 'Personalizada'],
  },
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    short: 'CS2',
    sizes: [2, 3, 5],
    ranks: ['Prata', 'Ouro', 'AK', 'Xerife', 'Águia', 'Supremo', 'Global'],
    roles: ['Entry', 'AWP', 'Suporte', 'Lurker', 'IGL'],
    modes: ['Premier', 'Competitivo', 'Faceit', 'Wingman', 'Casual'],
  },
  {
    id: 'lol',
    name: 'League of Legends',
    short: 'LOL',
    sizes: [2, 5],
    ranks: ['Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante', 'Mestre'],
    roles: ['Top', 'Jungle', 'Mid', 'ADC', 'Suporte'],
    modes: ['Ranqueada Solo/Duo', 'Ranqueada Flex', 'Normal', 'ARAM', 'Clash'],
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    short: 'FN',
    sizes: [2, 3, 4],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Elite', 'Campeão', 'Unreal'],
    roles: ['Construtor', 'Fragger', 'Suporte'],
    modes: ['Ranqueada', 'Zero Build', 'Battle Royale', 'Cash Cup', 'Criativo'],
  },
  {
    id: 'apex',
    name: 'Apex Legends',
    short: 'APX',
    sizes: [2, 3],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Mestre', 'Predador'],
    roles: ['Assalto', 'Escaramuça', 'Reconhecimento', 'Suporte', 'Controle'],
    modes: ['Ranqueada', 'Trios', 'Duplas', 'Mixtape'],
  },
  {
    id: 'r6',
    name: 'Rainbow Six Siege',
    short: 'R6',
    sizes: [2, 3, 5],
    ranks: ['Cobre', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante', 'Campeão'],
    roles: ['Entry', 'Suporte', 'Flex', 'Âncora', 'Roamer'],
    modes: ['Ranqueada', 'Partida rápida', 'Sem ranqueamento', 'Arcade'],
  },
  {
    id: 'rocket',
    name: 'Rocket League',
    short: 'RL',
    sizes: [2, 3],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Campeão', 'Grand Champion', 'SSL'],
    roles: ['Ataque', 'Rotação', 'Goleiro'],
    modes: ['Ranqueada 2v2', 'Ranqueada 3v3', 'Casual', 'Torneio'],
  },
  {
    id: 'warzone',
    name: 'Warzone',
    short: 'WZ',
    sizes: [2, 3, 4],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Carmesim', 'Iridescente'],
    roles: ['Sniper', 'Rusher', 'Suporte', 'IGL'],
    modes: ['Ressurgência', 'Battle Royale', 'Ranqueada', 'Saque'],
  },
]

export const gameById = (id: string) => GAMES.find((g) => g.id === id)

/* ---------- elos ---------- */

/** Posição do elo na escada do jogo (0 = mais baixo); -1 se não reconhecer. */
export function rankIndex(game: string, rank: string | undefined): number {
  if (!rank) return -1
  return gameById(game)?.ranks.indexOf(rank) ?? -1
}

/** Elo dentro da faixa [min, max] (faixa vazia aceita qualquer um). Elo desconhecido só passa sem faixa. */
export function rankInRange(game: string, rank: string | undefined, min?: string, max?: string): boolean {
  if (!min && !max) return true
  const i = rankIndex(game, rank)
  if (i < 0) return false
  const lo = min ? rankIndex(game, min) : 0
  const hi = max ? rankIndex(game, max) : Infinity
  return i >= lo && i <= hi
}

/** Elo médio (arredondado pra escada do jogo) de uma lista de elos; ignora os desconhecidos. */
export function averageRank(game: string, ranks: (string | undefined)[]): string | undefined {
  const g = gameById(game)
  const idx = ranks.map((r) => rankIndex(game, r)).filter((i) => i >= 0)
  if (!g || !idx.length) return undefined
  return g.ranks[Math.round(idx.reduce((a, b) => a + b, 0) / idx.length)]
}

/** "Ouro+", "Ouro a Diamante", "Qualquer elo". */
export function rankRangeLabel(min?: string, max?: string) {
  if (min && max) return min === max ? min : `${min} a ${max}`
  if (min) return `${min}+`
  if (max) return `até ${max}`
  return 'Qualquer elo'
}

/* ---------- jogos digitados pelo usuário (fora do catálogo) ---------- */
export const CUSTOM_PREFIX = 'custom:'
export const isCustomGame = (id: string) => id.startsWith(CUSTOM_PREFIX)
export const customGameId = (name: string) => CUSTOM_PREFIX + name.trim().replace(/\s+/g, ' ')

/** Nome pra mostrar: o do catálogo, ou o que a pessoa digitou. */
export const gameLabel = (id: string) => gameById(id)?.name ?? id.slice(CUSTOM_PREFIX.length)

/** Sigla curta: a do catálogo, ou as iniciais do nome digitado. */
export function gameShort(id: string) {
  const g = gameById(id)
  if (g) return g.short
  const words = gameLabel(id).replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/)
  return (words.length > 1 ? words.map((w) => w[0]).join('') : words[0] ?? '?').slice(0, 3).toUpperCase()
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Procura no catálogo pelo nome ou sigla, ignorando acento e maiúscula. */
export function searchGames(query: string) {
  const q = norm(query)
  if (!q) return []
  return GAMES.filter((g) => norm(g.name).includes(q) || norm(g.short) === q || norm(g.id) === q)
}
export function exactGame(query: string) {
  const q = norm(query)
  return GAMES.find((g) => norm(g.name) === q || norm(g.short) === q || norm(g.id) === q)
}

export const VIBES = ['Competitivo', 'Casual', 'Tryhard', 'Só zoeira', 'Aprendendo'] as const
export type Vibe = (typeof VIBES)[number]

export const SCHEDULES = ['Manhã', 'Tarde', 'Noite', 'Madrugada', 'Fim de semana'] as const
export type Schedule = (typeof SCHEDULES)[number]

export const INTERESTS = [
  'FPS', 'MOBA', 'Battle royale', 'RPG', 'Estratégia', 'Luta', 'Corrida', 'Esporte',
  'Indie', 'Terror', 'Anime', 'Música', 'Streams', 'Memes', 'Campeonatos', 'Speedrun',
] as const

export const PLATFORMS = ['PC', 'PlayStation', 'Xbox', 'Switch', 'Mobile'] as const
export type Platform = (typeof PLATFORMS)[number]
