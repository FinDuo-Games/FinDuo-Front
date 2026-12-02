/**
 * Conteúdo da landing. Os jogadores aqui são de demonstração (mesmas fotos de exemplo do deck),
 * e a página diz isso no rodapé: nada de número de usuário ou depoimento inventado.
 */
import { photoFor } from '@/mocks/cards'

export interface LandingPlayer {
  id: string
  tag: string
  game: string
  gameName: string
  rank: string
  role: string
  /** Números do card: só ilustram como o card mostra reputação, compatibilidade e sequência. */
  rep: string
  compat: number
  streak: number
  region: string
  hours: string
  mic: boolean
  /** Cor de fundo do retrato no crachá. */
  tint: string
  photo: string
}

const pl = (id: string, d: Omit<LandingPlayer, 'id' | 'photo'>): LandingPlayer => ({ id, photo: photoFor(id), ...d })

export const PLAYERS: LandingPlayer[] = [
  pl('u1', { tag: 'nyx.wav', game: 'valorant', gameName: 'Valorant', rank: 'Diamante', role: 'Controlador', rep: '4,9', compat: 94, streak: 21, region: 'São Paulo', hours: 'Noite e madrugada', mic: true, tint: '#d4d4d8' }),
  pl('u5', { tag: 'lu_frag', game: 'cs2', gameName: 'CS2', rank: 'Supremo', role: 'AWP', rep: '4,8', compat: 88, streak: 34, region: 'Curitiba', hours: 'Noite e fim de semana', mic: true, tint: '#a1a1aa' }),
  pl('u2', { tag: 'kaiozin', game: 'lol', gameName: 'League of Legends', rank: 'Esmeralda', role: 'Jungle', rep: '4,7', compat: 91, streak: 12, region: 'Rio de Janeiro', hours: 'Noite', mic: true, tint: '#a6ff00' }),
  pl('u3', { tag: 'brisa', game: 'fortnite', gameName: 'Fortnite', rank: 'Elite', role: 'Construtor', rep: '5,0', compat: 97, streak: 8, region: 'Recife', hours: 'Tarde e noite', mic: false, tint: '#e4e4e7' }),
  pl('u4', { tag: 'tchelo', game: 'apex', gameName: 'Apex Legends', rank: 'Platina', role: 'Suporte', rep: '4,6', compat: 83, streak: 17, region: 'Belo Horizonte', hours: 'Madrugada', mic: true, tint: '#71717a' }),
]

export const GAME_COVERS = ['valorant', 'cs2', 'lol', 'fortnite', 'apex', 'r6', 'rocket', 'warzone'] as const

export const GAME_NAMES: Record<(typeof GAME_COVERS)[number], string> = {
  valorant: 'Valorant',
  cs2: 'Counter-Strike 2',
  lol: 'League of Legends',
  fortnite: 'Fortnite',
  apex: 'Apex Legends',
  r6: 'Rainbow Six Siege',
  rocket: 'Rocket League',
  warzone: 'Warzone',
}

/** Pílulas que caem na seção de jogos: funções, modos e jeitos de jogar que o app já usa. */
export const TAGS: { label: string; tone: 'white' | 'yellow' | 'green' | 'pink' | 'black' }[] = [
  { label: 'Duelista', tone: 'yellow' },
  { label: 'IGL', tone: 'black' },
  { label: 'Premier', tone: 'white' },
  { label: 'ARAM', tone: 'green' },
  { label: 'Zero Build', tone: 'pink' },
  { label: 'Suporte', tone: 'white' },
  { label: 'Ranqueada Flex', tone: 'yellow' },
  { label: 'Sem tilt', tone: 'green' },
  { label: 'Faceit', tone: 'black' },
  { label: 'Mid', tone: 'pink' },
  { label: 'Call no Discord', tone: 'white' },
  { label: 'Entry', tone: 'yellow' },
  { label: 'Madrugada', tone: 'black' },
  { label: 'Tryhard', tone: 'pink' },
  { label: 'Só diversão', tone: 'green' },
]

export const SIZES = ['duo', 'trio', 'squad', 'time'] as const

/** Cards do anel 3D do hero (desenhados em canvas, sem foto). Também de demonstração. */
export interface RingCard { tag: string; game: (typeof GAME_COVERS)[number]; rank: string; role: string; rep: string; compat: number }
export const RING: RingCard[] = [
  { tag: 'nyx.wav', game: 'valorant', rank: 'Diamante', role: 'Controlador', rep: '4,9', compat: 94 },
  { tag: 'lu_frag', game: 'cs2', rank: 'Supremo', role: 'AWP', rep: '4,8', compat: 88 },
  { tag: 'kaiozin', game: 'lol', rank: 'Esmeralda', role: 'Jungle', rep: '4,7', compat: 91 },
  { tag: 'brisa', game: 'fortnite', rank: 'Elite', role: 'Construtor', rep: '5,0', compat: 97 },
  { tag: 'tchelo', game: 'apex', rank: 'Platina', role: 'Suporte', rep: '4,6', compat: 83 },
  { tag: 'zeca.mp3', game: 'r6', rank: 'Ouro', role: 'Entry', rep: '4,8', compat: 89 },
  { tag: 'mavi', game: 'rocket', rank: 'Diamante', role: 'Atacante', rep: '4,9', compat: 92 },
  { tag: 'pedrao', game: 'warzone', rank: 'Cristal', role: 'Fragger', rep: '4,5', compat: 80 },
  { tag: 'luma', game: 'valorant', rank: 'Ascendente', role: 'Iniciador', rep: '4,9', compat: 95 },
  { tag: 'rato.exe', game: 'cs2', rank: 'Águia', role: 'IGL', rep: '4,7', compat: 86 },
  { tag: 'ju.mid', game: 'lol', rank: 'Diamante', role: 'Mid', rep: '4,8', compat: 90 },
  { tag: 'bia', game: 'apex', rank: 'Diamante', role: 'Assalto', rep: '5,0', compat: 93 },
]
