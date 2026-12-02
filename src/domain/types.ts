/**
 * Modelos do FinDuo. Contratos do front que o back vai seguir quando existir.
 * Nada aqui depende de Vue, navegador ou mocks.
 */
import type { GroupSize, Platform, Schedule, Vibe } from '@/domain/games'

export type UserId = string
/** Id do usuário logado em toda relação local (participante, autor, membro...). */
export const ME: UserId = 'me'

/* ---------------- perfil ---------------- */

export interface GameProfile {
  game: string
  rank: string
  role: string
}

export const PLAY_STYLES = ['Competitivo', 'Casual', 'Tryhard', 'Aprendendo', 'Comunicativo', 'Estratégico'] as const
export type PlayStyle = (typeof PLAY_STYLES)[number]

export const GOALS = ['Duo fixo', 'Squad', 'Time competitivo', 'Jogar casualmente', 'Fazer amizades', 'Conhecer novos jogos'] as const
export type Goal = (typeof GOALS)[number]

/** IDs de plataformas de jogo. Só texto digitado pelo usuário; nada é validado em serviço externo. */
export interface GamerIds {
  riot?: string
  steam?: string
  epic?: string
  battletag?: string
  discord?: string
}

/** Faixa de horário em minutos desde a meia-noite (fim exclusivo, até 1440). */
export interface TimeRange {
  start: number
  end: number
}
/** 0 = domingo ... 6 = sábado (igual a Date#getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export interface DayAvailability {
  off: boolean
  ranges: TimeRange[]
}
export interface AvailabilityException {
  id: string
  /** AAAA-MM-DD */
  date: string
  off: boolean
  ranges: TimeRange[]
  note?: string
}
export interface Availability {
  week: Record<Weekday, DayAvailability>
  exceptions: AvailabilityException[]
}

export const PRESENCES = ['online', 'procurando', 'em-partida', 'indisponivel', 'ausente'] as const
export type Presence = (typeof PRESENCES)[number]

export interface Achievement {
  id: string
  title: string
  text: string
  at?: number
  demo?: boolean
}

/** Perfil de quem está usando o app. */
export interface Profile {
  tag: string
  platform: Platform
  region: string
  mic: boolean
  vibe: Vibe
  /** Períodos derivados da agenda (mantidos pra compatibilidade com o card e o v1). */
  schedule: Schedule[]
  games: GameProfile[]
  bio: string
  photo?: string
  photos: string[]
  interests: string[]
  styles: PlayStyle[]
  goals: Goal[]
  ids: GamerIds
  availability: Availability
  /** Horas jogadas informadas pelo próprio usuário (por jogo). */
  hours: Record<string, number>
  /** Personalização (Plus): cor de destaque do perfil. */
  accent?: string
}

/** Jogador de demonstração (mock). */
export interface DemoUser {
  id: UserId
  tag: string
  photo: string
  bio: string
  region: string
  platform: Platform
  mic: boolean
  vibe: Vibe
  games: GameProfile[]
  styles: PlayStyle[]
  goals: Goal[]
  availability: Availability
  presence: Presence
  /** Jogo que está procurando agora (quando `presence` = procurando). */
  lookingFor?: string
  ids: GamerIds
  hours: Record<string, number>
  plus?: boolean
  /** Quem pode mandar mensagem direta pra esse jogador. */
  acceptsMessages: 'todos' | 'matches'
  /** Card do deck desse jogador, se tiver. */
  cardId?: string
}

/* ---------------- deck ---------------- */

/** Um jogador dentro de um card. */
export interface Player {
  id: UserId
  tag: string
  rank: string
  role: string
  photo: string
}

/** Card do deck: um jogador procurando grupo ou um grupo com vagas. */
export interface Card {
  id: string
  kind: 'player' | 'group'
  name: string
  game: string
  size: GroupSize
  members: Player[]
  rank: string
  roles: string[]
  wants: string[]
  vibe: Vibe
  platform: Platform
  mic: boolean
  region: string
  schedule: Schedule[]
  bio: string
  /** Mock: se do outro lado já curtiram você. */
  likesYou: boolean
  /** Mock: assinante Plus (prioridade nos pedidos). */
  plus?: boolean
}

export type Decision = 'like' | 'pass'

/* ---------------- conta ---------------- */

export type Plan = 'free' | 'plus'

/** Sessão local. Mock: a senha nunca é guardada, só o e-mail. */
export interface Account {
  email: string
  since: number
  onboarded: boolean
  plan: Plan
}

/* ---------------- conversa ---------------- */

export type MessageStatus = 'enviando' | 'enviada' | 'entregue' | 'lida' | 'falhou'
export type MessageKind = 'text' | 'image' | 'link' | 'profile' | 'party' | 'group' | 'post' | 'system'

export interface ChatMessage {
  id: string
  /** `ME` ou o id do jogador que mandou. */
  from: UserId
  kind: MessageKind
  text: string
  at: number
  status: MessageStatus
  /** Imagem guardada no IndexedDB. */
  mediaId?: string
  /** Link, perfil, partida, grupo ou post referenciado. */
  ref?: string
  /** Gerada pelo simulador local (não é uma pessoa real). */
  simulated?: boolean
  reported?: boolean
}

/** Conversa: com um match (id = id do card) ou direta (id = `dm-<userId>`). */
export interface Conversation {
  id: string
  kind: 'match' | 'dm'
  /** Card do match ou jogador da conversa direta. */
  peerId: string
  at: number
  unread: number
  messages: ChatMessage[]
  /** Match id on the server, for conversations with real players. */
  remoteMatchId?: string
}

/* ---------------- grupo (lobby) ---------------- */

export const GROUP_GOALS = ['Subir de elo', 'Jogar casualmente', 'Formar squad fixo', 'Jogar diariamente', 'Participar de campeonatos', 'Aprender'] as const
export type GroupGoal = (typeof GROUP_GOALS)[number]

export interface GroupEvent {
  at: number
  type: 'criado' | 'entrou' | 'saiu' | 'removido' | 'lider' | 'moderador' | 'editado' | 'partida'
  /** Card ou jogador envolvido. */
  who?: string
  text: string
}

export interface Group {
  id: string
  name: string
  game: string
  size: GroupSize
  vibe: Vibe
  note: string
  goal: GroupGoal
  visibility: 'publico' | 'privado'
  rankMin?: string
  rankMax?: string
  leaderId: UserId
  moderators: UserId[]
  /** Cards (jogadores ou grupos) que estão no grupo. */
  invited: string[]
  declined: string[]
  inviteCode: string
  history: GroupEvent[]
  messages: ChatMessage[]
  createdAt: number
}

/* ---------------- partidas ---------------- */

export type PartyStatus = 'aberta' | 'completa' | 'em-andamento' | 'finalizada' | 'cancelada'
export type MicRule = 'obrigatorio' | 'opcional'

export interface Party {
  id: string
  hostId: UserId
  game: string
  mode: string
  title: string
  description: string
  /** Total de vagas, contando o anfitrião. */
  size: number
  rankMin?: string
  rankMax?: string
  platform: Platform | 'Qualquer'
  mic: MicRule
  /** AAAA-MM-DD */
  date: string
  /** HH:MM */
  time: string
  durationMin: number
  visibility: 'publica' | 'privada'
  /** Status guardado; "completa" e o fim por horário são derivados (ver `domain/parties.ts`). */
  status: 'aberta' | 'em-andamento' | 'finalizada' | 'cancelada'
  participants: UserId[]
  requests: UserId[]
  invites: UserId[]
  declined: UserId[]
  communityId?: string
  teamId?: string
  groupId?: string
  createdAt: number
  demo?: boolean
}

/* ---------------- comunidades ---------------- */

export interface CommunityEvent {
  id: string
  title: string
  description: string
  date: string
  time: string
  game?: string
  going: UserId[]
  createdBy: UserId
}

export interface Community {
  id: string
  name: string
  description: string
  /** Emoji do avatar, ou imagem (id de mídia). */
  emoji: string
  avatarMedia?: string
  /** Chave do degradê da capa, ou imagem (id de mídia). */
  cover: string
  coverMedia?: string
  game?: string
  categories: string[]
  visibility: 'publica' | 'privada'
  ownerId: UserId
  admins: UserId[]
  moderators: UserId[]
  members: UserId[]
  requests: UserId[]
  /** Convites pendentes (pra quem foi convidado). */
  invites: UserId[]
  events: CommunityEvent[]
  rules: string
  createdAt: number
  demo?: boolean
}

/* ---------------- times ---------------- */

export interface TeamMember {
  userId: UserId
  position: string
}
export interface TeamMatch {
  id: string
  date: string
  opponent: string
  result: 'vitoria' | 'derrota' | 'empate'
  score: string
  event?: string
  demo?: boolean
}
export interface Vacancy {
  id: string
  role: string
  rankMin?: string
  description: string
  open: boolean
  featured?: boolean
  createdAt: number
}
export interface Application {
  id: string
  teamId: string
  vacancyId?: string
  userId: UserId
  message: string
  status: 'pendente' | 'aceita' | 'recusada' | 'cancelada'
  createdAt: number
  respondedAt?: number
  simulated?: boolean
}
export interface Team {
  id: string
  name: string
  tag: string
  emoji: string
  logoMedia?: string
  color: string
  description: string
  game: string
  captainId: UserId
  admins: UserId[]
  members: TeamMember[]
  requirements: { rankMin?: string; mic: boolean; text: string }
  history: TeamMatch[]
  vacancies: Vacancy[]
  createdAt: number
  demo?: boolean
}

/* ---------------- feed ---------------- */

export const POST_KINDS = ['clipe', 'imagem', 'print', 'jogada', 'conquista', 'engracado', 'procurando', 'partida'] as const
export type PostKind = (typeof POST_KINDS)[number]

export interface Comment {
  id: string
  authorId: UserId
  text: string
  at: number
  simulated?: boolean
}
export interface Post {
  id: string
  authorId: UserId
  kind: PostKind
  game?: string
  text: string
  mediaId?: string
  /** Link de clipe externo (só mostrado como link; sem embed). */
  link?: string
  /** Visual de demonstração pra posts mock sem imagem real. */
  demoVisual?: { label: string; tone: string }
  partyId?: string
  communityId?: string
  sharedFrom?: string
  likes: UserId[]
  saves: UserId[]
  comments: Comment[]
  shares: number
  at: number
  editedAt?: number
  demo?: boolean
}

/* ---------------- reputação ---------------- */

export const REVIEW_CATEGORIES = ['comunicacao', 'equipe', 'respeito', 'compromisso', 'comportamento'] as const
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number]
export const REVIEW_LABEL: Record<ReviewCategory, string> = {
  comunicacao: 'Comunicação',
  equipe: 'Trabalho em equipe',
  respeito: 'Respeito',
  compromisso: 'Comprometimento',
  comportamento: 'Comportamento',
}

export interface Experience {
  kind: 'partida' | 'grupo' | 'time' | 'conversa'
  ref: string
  label: string
  at: number
}
export interface Review {
  id: string
  fromId: UserId
  toId: UserId
  experience: Experience
  scores: Record<ReviewCategory, number>
  comment: string
  at: number
  demo?: boolean
  reported?: boolean
}

/* ---------------- notificações ---------------- */

export const NOTIF_CATEGORIES = ['matches', 'mensagens', 'curtidas', 'grupos', 'partidas', 'comunidades', 'times', 'feed'] as const
export type NotifCategory = (typeof NOTIF_CATEGORIES)[number]

export interface AppNotification {
  id: string
  category: NotifCategory
  title: string
  body: string
  at: number
  read: boolean
  link?: string
  actorId?: string
  simulated?: boolean
  demo?: boolean
}

/* ---------------- privacidade e moderação ---------------- */

export type Audience = 'todos' | 'matches' | 'ninguem'
export interface PrivacySettings {
  invites: Audience
  messages: Audience
  profile: 'publico' | 'matches' | 'privado'
  showPresence: boolean
  /** Respostas simuladas (chat, aprovações, reações de jogadores de demonstração). */
  simulations: boolean
}

export type ReportTarget = 'perfil' | 'mensagem' | 'publicacao' | 'comentario' | 'comunidade' | 'avaliacao' | 'time'
export interface Report {
  id: string
  target: ReportTarget
  targetId: string
  /** Onde estava (conversa, post...), pra contexto. */
  context?: string
  reason: string
  details: string
  at: number
  status: 'enviada'
}

/* ---------------- integrações (só interface) ---------------- */

export type IntegrationId = 'discord' | 'steam' | 'riot'
export interface IntegrationState {
  linked: boolean
  handle?: string
  at?: number
  /** true quando veio do login oficial (hoje só Steam); false/ausente = digitado, modo demonstração */
  verified?: boolean
  steam?: SteamProfile
}

/** O que o login com a Steam traz (via /api/steam/me). */
export interface SteamProfile {
  steamId: string
  name: string
  avatar: string | null
  profileUrl: string
  gamesPrivate: boolean
  games: { appid: number; name: string; hours: number; icon?: string }[]
  fetchedAt: number
}

/* ---------------- resultado de comandos ---------------- */

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string }
export const ok = <T>(value: T): Result<T> => ({ ok: true, value })
export const fail = (error: string): Result<never> => ({ ok: false, error })
