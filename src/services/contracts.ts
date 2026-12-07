/**
 * Contratos dos serviços. Hoje cada um tem uma implementação local (`*.service.ts`, sobre o banco local).
 * Quando o back existir, a implementação troca (HTTP via `services/http.ts`) e as telas continuam iguais.
 * Consultas são síncronas aqui; no back elas viram chamadas com cache no store.
 */
import type { Compatibility } from '@/domain/compatibility'
import type { DeckEntry, DeckFilters } from '@/domain/deck'
import type { ReputationSummary, Badge } from '@/domain/reputation'
import type { PartyDraft } from '@/domain/parties'
import type {
  AppNotification, Application, Availability, AvailabilityException, Card, ChatMessage, Community, CommunityEvent,
  Conversation, Decision, DemoUser, Experience, Group, IntegrationId, IntegrationState, NotifCategory, Party, Plan,
  Post, Presence, PrivacySettings, Report, ReportTarget, Result, Review, ReviewCategory, SteamProfile, Team, TimeRange, UserId, Vacancy,
} from '@/domain/types'
import type { CommunityDraft, CommunityRole } from '@/services/communities.service'
import type { TeamDraft } from '@/services/teams.service'
import type { FeedFilter, PostDraft } from '@/services/feed.service'
import type { GroupDraft } from '@/services/groups.service'
import type { SendInput } from '@/services/messages.service'
import type { NowFilters } from '@/services/availability.service'

export interface AuthService {
  signIn(email: string, nick?: string, delayMs?: number, password?: string, birthDate?: string): Promise<void>
  signOut(): void
  finishOnboarding(): void
  setPlan(plan: Plan): Promise<Result>
  deleteAccount(): Promise<void>
}

export interface UsersService {
  all(): DemoUser[]
  get(id: UserId): DemoUser | undefined
  nameOf(id: UserId): string
  photoOf(id: UserId): string | undefined
  presenceOf(id: UserId): Presence
  compatWithUser(id: UserId, focusGame?: string): Compatibility | null
  compatWithCard(card: Card, focusGame?: string): Compatibility
  isMatched(id: UserId): boolean
  isFavorite(id: UserId): boolean
  toggleFavorite(id: UserId): boolean
}

export interface DiscoverService {
  deck(filters?: DeckFilters): DeckEntry[]
  decide(card: Card, decision: Decision, now?: number): Card | null
  undo(): string | null
  revisit(cardId: string): boolean
  resetSkipped(): void
  likedYou(): Card[]
  seen(): { card: Card; decision: Decision }[]
}

export interface MatchesService {
  list(): Conversation[]
  isMatch(cardId: string): boolean
  unmatch(cardId: string): void
}

export interface Peer {
  name: string
  photo?: string
  userIds: UserId[]
  game?: string
  subtitle: string
  profileId?: UserId
  card?: Card
}

export interface MessagesService {
  list(): Conversation[]
  get(id: string): Conversation | undefined
  peerOf(conv: Pick<Conversation, 'kind' | 'peerId'>): Peer | null
  send(convId: string, input: SendInput, now?: number): Result<ChatMessage>
  startDm(userId: UserId, now?: number): Result<string>
  markRead(convId: string): void
  isTyping(convId: string): boolean
  unreadTotal(): number
  photoOf(id: UserId): string | undefined
  reportMessage(convId: string, msgId: string): void
}

export interface GroupsService {
  current(): Group | null
  open(d: GroupDraft, now?: number): Result<Group>
  update(d: Partial<GroupDraft>): Result<Group>
  close(): void
  invite(cardId: string): Result
  uninvite(cardId: string): Result
  declineRequest(cardId: string): void
  requests(): (Card & { fitsRank: boolean })[]
  seatsOf(cardId: string): number
  seatsTaken(): number
  memberIds(): UserId[]
  isLeader(): boolean
  canManage(): boolean
  transferLeadership(userId: UserId): Result
  toggleModerator(userId: UserId): Result<boolean>
  regenerateInvite(): string | null
  inviteLink(): string
  sendMessage(text: string, now?: number): Result
}

export interface PartiesService {
  all(): Party[]
  get(id: string): Party | undefined
  create(d: PartyDraft, extra?: Partial<Pick<Party, 'communityId' | 'teamId' | 'groupId' | 'participants'>>, now?: number): Result<Party>
  update(id: string, d: PartyDraft, now?: number): Result<Party>
  requestJoin(id: string, now?: number): Result
  cancelRequest(id: string): Result
  approve(id: string, userId: UserId): Result
  decline(id: string, userId: UserId): Result
  invite(id: string, userId: UserId, now?: number): Result
  removeParticipant(id: string, userId: UserId): Result
  acceptInvite(id: string, now?: number): Result
  declineInvite(id: string): Result
  leave(id: string): Result
  start(id: string): Result<Party>
  finish(id: string): Result<Party>
  cancel(id: string): Result<Party>
  blocker(p: Party, now?: number): string | null
  likelyJoiners(p: Party, now?: number, limit?: number): UserId[]
  modesOf(game: string): string[]
}

export interface CommunitiesService {
  all(): Community[]
  get(id: string): Community | undefined
  roleOf(c: Community, userId: UserId): CommunityRole | null
  create(d: CommunityDraft, plusOk: boolean, now?: number): Result<Community>
  update(id: string, d: CommunityDraft, plusOk: boolean): Result<Community>
  remove(id: string): Result
  join(id: string, now?: number): Result<'entrou' | 'pedido'>
  leave(id: string): Result
  cancelRequest(id: string): Result
  acceptInvite(id: string): Result
  declineInvite(id: string): Result
  answerRequest(id: string, userId: UserId, accept: boolean): Result
  setRole(id: string, userId: UserId, role: 'admin' | 'moderador' | 'membro'): Result
  removeMember(id: string, userId: UserId): Result
  inviteUser(id: string, userId: UserId, now?: number): Result
  addEvent(id: string, e: Omit<CommunityEvent, 'id' | 'going' | 'createdBy'>, now?: number): Result<CommunityEvent>
  removeEvent(id: string, eventId: string): Result
  toggleGoing(id: string, eventId: string): Result<boolean>
}

export interface TeamsService {
  all(): Team[]
  get(id: string): Team | undefined
  isMember(t: Team, id: UserId): boolean
  isAdmin(t: Team, id: UserId): boolean
  averageRank(t: Team): string | undefined
  applyBlocker(t: Team, v?: Vacancy): string | null
  applications(teamId?: string): Application[]
  myApplications(): Application[]
  create(d: TeamDraft, plusOk: boolean, now?: number): Result<Team>
  update(id: string, d: TeamDraft, plusOk: boolean): Result<Team>
  dissolve(id: string): Result
  postVacancy(id: string, v: { role: string; rankMin?: string; description: string; featured?: boolean }, plusOk: boolean, now?: number): Result<Vacancy>
  setVacancyOpen(id: string, vacancyId: string, open: boolean): Result
  apply(id: string, vacancyId: string | undefined, message: string, now?: number): Result<Application>
  cancelApplication(applicationId: string): Result
  respond(applicationId: string, accept: boolean, now?: number): Result
  setAdmin(id: string, userId: UserId, on: boolean): Result
  transferCaptain(id: string, userId: UserId): Result
  setPosition(id: string, userId: UserId, position: string): Result
  removeMember(id: string, userId: UserId): Result
  leave(id: string): Result
}

export interface FeedService {
  list(f?: FeedFilter): Post[]
  get(id: string): Post | undefined
  create(d: PostDraft, now?: number): Result<Post>
  update(id: string, text: string, now?: number): Result<Post>
  remove(id: string): Result
  toggleLike(id: string): Result<boolean>
  toggleSave(id: string): Result<boolean>
  comment(id: string, text: string, now?: number): Result
  removeComment(id: string, commentId: string): Result
  repost(id: string, text: string, now?: number): Result<Post>
  countShare(id: string): void
}

export interface ReputationService {
  reviewsOf(userId: UserId): Review[]
  given(): Review[]
  summary(userId: UserId): ReputationSummary
  badges(userId: UserId): Badge[]
  comments(userId: UserId): { shown: Review[]; hidden: number }
  experiencesWith(userId: UserId, now?: number): Experience[]
  canReview(userId: UserId): Result<Experience>
  submit(toId: UserId, scores: Record<ReviewCategory, number>, comment: string, now?: number): Result<Review>
  report(reviewId: string): Result
}

export interface NotificationsService {
  list(category?: NotifCategory): AppNotification[]
  unreadCount(): number
  push(category: NotifCategory, title: string, body: string, opts?: { link?: string; actorId?: string; simulated?: boolean; now?: number }): AppNotification | null
  markRead(id: string): void
  markAllRead(category?: NotifCategory): void
  remove(id: string): void
  clearRead(): void
  setPref(category: NotifCategory, enabled: boolean): void
}

export interface AvailabilityService {
  mine(): Availability
  save(av: Availability): Result<Availability>
  addException(x: Omit<AvailabilityException, 'id'>, now?: number): Result<AvailabilityException>
  removeException(id: string): void
  presence(): { status: Presence; game?: string; since: number }
  setPresence(status: Presence, game?: string, now?: number): void
  lookingNow(f?: NowFilters): { user: DemoUser; compat: Compatibility }[]
  overlapWith(userId: UserId): { minutes: number; days: { day: number; ranges: TimeRange[] }[] }
}

export interface PrivacyService {
  settings(): PrivacySettings
  update(patch: Partial<PrivacySettings>): void
  block(userId: UserId): Result
  unblock(userId: UserId): void
  isBlocked(userId: UserId): boolean
  blocked(): UserId[]
  report(target: ReportTarget, targetId: string, reason: string, details: string, context?: string, now?: number): Result<Report>
  reports(): Report[]
  exportData(): string
  restoreDemo(): void
  wipe(): Promise<void>
}

/** Login com a Steam (funções em /api/steam). Única integração com back de verdade, desligada sem chave. */
export interface SteamService {
  available(): Promise<boolean>
  loginUrl(): string
  sync(now?: number): Promise<Result<SteamProfile>>
  logout(): Promise<void>
}

export interface IntegrationsService {
  state(id: IntegrationId): IntegrationState
  link(id: IntegrationId, handle: string, now?: number): Result
  unlink(id: IntegrationId): void
  discordInvite(): string
}
