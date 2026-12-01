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
}

export const GAMES: Game[] = [
  {
    id: 'valorant',
    name: 'Valorant',
    short: 'VAL',
    sizes: [2, 3, 5],
    ranks: ['Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Ascendente', 'Imortal', 'Radiante'],
    roles: ['Duelista', 'Controlador', 'Iniciador', 'Sentinela'],
  },
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    short: 'CS2',
    sizes: [2, 3, 5],
    ranks: ['Prata', 'Ouro', 'AK', 'Xerife', 'Águia', 'Supremo', 'Global'],
    roles: ['Entry', 'AWP', 'Suporte', 'Lurker', 'IGL'],
  },
  {
    id: 'lol',
    name: 'League of Legends',
    short: 'LOL',
    sizes: [2, 5],
    ranks: ['Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante', 'Mestre'],
    roles: ['Top', 'Jungle', 'Mid', 'ADC', 'Suporte'],
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    short: 'FN',
    sizes: [2, 3, 4],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Elite', 'Campeão', 'Unreal'],
    roles: ['Construtor', 'Fragger', 'Suporte'],
  },
  {
    id: 'apex',
    name: 'Apex Legends',
    short: 'APX',
    sizes: [2, 3],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Mestre', 'Predador'],
    roles: ['Assalto', 'Escaramuça', 'Reconhecimento', 'Suporte', 'Controle'],
  },
  {
    id: 'r6',
    name: 'Rainbow Six Siege',
    short: 'R6',
    sizes: [2, 3, 5],
    ranks: ['Cobre', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante', 'Campeão'],
    roles: ['Entry', 'Suporte', 'Flex', 'Âncora', 'Roamer'],
  },
  {
    id: 'rocket',
    name: 'Rocket League',
    short: 'RL',
    sizes: [2, 3],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Campeão', 'Grand Champion', 'SSL'],
    roles: ['Ataque', 'Rotação', 'Goleiro'],
  },
  {
    id: 'warzone',
    name: 'Warzone',
    short: 'WZ',
    sizes: [2, 3, 4],
    ranks: ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Carmesim', 'Iridescente'],
    roles: ['Sniper', 'Rusher', 'Suporte', 'IGL'],
  },
]

export const gameById = (id: string) => GAMES.find((g) => g.id === id)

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
