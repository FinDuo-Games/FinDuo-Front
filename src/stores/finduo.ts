import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { CARDS, type Card } from '@/mocks/cards'
import type { GroupSize, Platform, Schedule, Vibe } from '@/domain/games'

export interface GameProfile {
  game: string
  rank: string
  role: string
}

export interface Profile {
  tag: string
  platform: Platform
  region: string
  mic: boolean
  vibe: Vibe
  schedule: Schedule[]
  games: GameProfile[]
  bio: string
  /** Foto principal como data URL, redimensionada no aparelho. */
  photo?: string
  /** Fotos que ficam no perfil pros outros verem (até MAX_PHOTOS). */
  photos: string[]
  /** Gostos: gêneros e assuntos. */
  interests: string[]
}

export const MAX_PHOTOS = 6

export interface Message {
  from: 'me' | 'them'
  text: string
  at: number
}

export interface Match {
  cardId: string
  at: number
  unread: number
  messages: Message[]
}

export interface Lobby {
  game: string
  size: GroupSize
  vibe: Vibe
  note: string
  invited: string[]
}

type Decision = 'like' | 'pass'

/** Sessão local. Mock até existir back-end: a senha nunca é guardada, só o e-mail. */
export interface Account {
  email: string
  since: number
  /** Já passou pelo cadastro guiado (foto, jogos, bio, fotos). */
  onboarded: boolean
  plan: 'free' | 'plus'
}

/** Quantos jogos dá pra ter no perfil em cada plano. */
export const GAME_LIMIT = { free: 3, plus: Infinity } as const

interface Saved {
  account: Account | null
  profile: Profile
  decisions: Record<string, Decision>
  history: string[]
  matches: Match[]
  lobby: Lobby | null
}

const KEY = 'finduo:v1'

const DEFAULT_PROFILE: Profile = {
  tag: '',
  platform: 'PC',
  region: '',
  mic: true,
  vibe: 'Competitivo',
  schedule: ['Noite'],
  games: [{ game: 'valorant', rank: 'Ouro', role: 'Iniciador' }],
  bio: '',
  photos: [],
  interests: [],
}

function load(): Partial<Saved> {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Partial<Saved>) : {}
  } catch {
    return {}
  }
}

const OPENERS = [
  'Deu match! Bora uma hoje?',
  'Opa, curti teu perfil. Que horas você costuma jogar?',
  'Salve! Tem Discord?',
]
const REPLIES = [
  'Fechou. Te mando convite quando eu logar.',
  'Hoje depois das 21h eu tô on.',
  'Pode ser! Qual teu nick lá no jogo?',
  'Boa, chama no Discord que a gente marca.',
  'Tô dentro. Sem tilt, hein.',
]
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

export const useFinduo = defineStore('finduo', () => {
  const saved = load()
  const profile = ref<Profile>({ ...structuredClone(DEFAULT_PROFILE), ...saved.profile })

  function addPhoto(url: string): boolean {
    if (profile.value.photos.length >= MAX_PHOTOS) return false
    profile.value.photos.push(url)
    return true
  }
  function removePhoto(i: number) {
    profile.value.photos.splice(i, 1)
  }
  const decisions = ref<Record<string, Decision>>(saved.decisions ?? {})
  const history = ref<string[]>(saved.history ?? [])
  const matches = ref<Match[]>(saved.matches ?? [])
  const lobby = ref<Lobby | null>(saved.lobby ?? null)
  const account = ref<Account | null>(saved.account ? ({ ...saved.account, onboarded: saved.account.onboarded ?? true, plan: saved.account.plan ?? 'free' }) : null)
  const loggedIn = computed(() => account.value !== null)
  const needsOnboarding = computed(() => !!account.value && !account.value.onboarded)
  const gameLimit = computed(() => GAME_LIMIT[account.value?.plan ?? 'free'])
  function finishOnboarding() {
    if (account.value) account.value.onboarded = true
  }

  /** Entra (ou cria a conta). Quando houver API, isso vira a chamada de autenticação. */
  async function signIn(email: string, nick?: string) {
    await new Promise((r) => setTimeout(r, 700))
    const isNew = !!nick?.trim()
    account.value = { email: email.trim().toLowerCase(), since: Date.now(), onboarded: !isNew, plan: account.value?.plan ?? 'free' }
    if (isNew) {
      /* conta nova começa do zero, só com o nick */
      profile.value = { ...structuredClone(DEFAULT_PROFILE), tag: nick!.trim(), games: [] }
      decisions.value = {}
      history.value = []
      matches.value = []
      lobby.value = null
    }
  }
  function signOut() {
    account.value = null
  }

  watch(
    [account, profile, decisions, history, matches, lobby],
    () => {
      try {
        const data: Saved = {
          account: account.value,
          profile: profile.value,
          decisions: decisions.value,
          history: history.value,
          matches: matches.value,
          lobby: lobby.value,
        }
        localStorage.setItem(KEY, JSON.stringify(data))
      } catch {
        /* armazenamento indisponível: o app segue funcionando só na memória */
      }
    },
    { deep: true },
  )

  const cardById = (id: string) => CARDS.find((c) => c.id === id)

  const hasProfile = computed(() => profile.value.tag.trim().length > 0)

  function deck(filter: { game?: string; size?: GroupSize; kind?: Card['kind'] }) {
    return CARDS.filter(
      (c) =>
        !decisions.value[c.id] &&
        (!filter.game || c.game === filter.game) &&
        (!filter.size || c.size === filter.size) &&
        (!filter.kind || c.kind === filter.kind),
    )
  }

  /** Devolve o card se deu match. */
  function decide(card: Card, decision: Decision): Card | null {
    decisions.value[card.id] = decision
    history.value.push(card.id)
    if (decision === 'like' && card.likesYou && !matches.value.some((m) => m.cardId === card.id)) {
      matches.value.unshift({
        cardId: card.id,
        at: Date.now(),
        unread: 1,
        messages: [{ from: 'them', text: pick(OPENERS), at: Date.now() }],
      })
      return card
    }
    return null
  }

  /** Desfaz a última escolha. Um match desfeito some junto. */
  function undo(): string | null {
    const id = history.value.pop()
    if (!id) return null
    delete decisions.value[id]
    matches.value = matches.value.filter((m) => m.cardId !== id || m.messages.some((x) => x.from === 'me'))
    return id
  }

  function resetDeck() {
    const keep = new Set(matches.value.map((m) => m.cardId))
    for (const id of Object.keys(decisions.value)) if (!keep.has(id)) delete decisions.value[id]
    history.value = history.value.filter((id) => keep.has(id))
  }

  const matchFor = (cardId: string) => matches.value.find((m) => m.cardId === cardId)
  const unreadTotal = computed(() => matches.value.reduce((n, m) => n + m.unread, 0))

  function send(cardId: string, text: string) {
    const m = matchFor(cardId)
    if (!m || !text.trim()) return
    m.messages.push({ from: 'me', text: text.trim(), at: Date.now() })
    window.setTimeout(() => {
      const again = matchFor(cardId)
      if (again) again.messages.push({ from: 'them', text: pick(REPLIES), at: Date.now() })
    }, 1200 + Math.random() * 1200)
  }

  function markRead(cardId: string) {
    const m = matchFor(cardId)
    if (m) m.unread = 0
  }

  function unmatch(cardId: string) {
    matches.value = matches.value.filter((m) => m.cardId !== cardId)
    if (lobby.value) lobby.value.invited = lobby.value.invited.filter((id) => id !== cardId)
  }

  function openLobby(data: Omit<Lobby, 'invited'>) {
    lobby.value = { ...data, invited: lobby.value?.invited ?? [] }
  }

  function closeLobby() {
    lobby.value = null
  }

  /** Quantas vagas um convite ocupa: um jogador = 1, um grupo = seus membros. */
  const seatsOf = (cardId: string) => cardById(cardId)?.members.length ?? 1
  const seatsTaken = computed(() =>
    lobby.value ? 1 + lobby.value.invited.reduce((n, id) => n + seatsOf(id), 0) : 0,
  )

  function invite(cardId: string): boolean {
    if (!lobby.value || lobby.value.invited.includes(cardId)) return false
    if (seatsTaken.value + seatsOf(cardId) > lobby.value.size) return false
    lobby.value.invited.push(cardId)
    return true
  }

  function uninvite(cardId: string) {
    if (lobby.value) lobby.value.invited = lobby.value.invited.filter((id) => id !== cardId)
  }

  return {
    account, loggedIn, signIn, signOut, needsOnboarding, finishOnboarding, gameLimit,
    profile, decisions, history, matches, lobby, addPhoto, removePhoto,
    cardById, hasProfile, deck, decide, undo, resetDeck,
    matchFor, unreadTotal, send, markRead, unmatch,
    openLobby, closeLobby, invite, uninvite, seatsOf, seatsTaken,
  }
})
