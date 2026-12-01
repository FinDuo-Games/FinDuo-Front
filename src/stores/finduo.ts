/**
 * Store principal: sessão, plano, perfil, status e deck. As outras áreas têm store própria
 * (chat, grupo, partidas, comunidades, times, feed, notificações, segurança).
 */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { clone } from '@/domain/clone'
import { periodsOf } from '@/domain/availability'
import type { DeckFilters } from '@/domain/deck'
import { PLAN_LIMITS, type PlusFeature } from '@/domain/plans'
import type { Card, Decision, Plan, Presence, Profile, UserId } from '@/domain/types'
import { db } from '@/services/local/db'
import { authService } from '@/services/auth.service'
import { availabilityService } from '@/services/availability.service'
import { discoverService } from '@/services/discover.service'
import { cardById, usersService } from '@/services/users.service'

export type { Account, GameProfile, Profile } from '@/domain/types'

export const MAX_PHOTOS = 6
/** Quantos jogos dá pra ter no perfil em cada plano. */
export const GAME_LIMIT = { free: PLAN_LIMITS.free.games, plus: PLAN_LIMITS.plus.games } as const

export const useFinduo = defineStore('finduo', () => {
  /* ---------- sessão e plano ---------- */
  const account = computed(() => db.account)
  const loggedIn = computed(() => db.account !== null)
  const needsOnboarding = computed(() => !!db.account && !db.account.onboarded)
  const plan = computed<Plan>(() => db.account?.plan ?? 'free')
  const isPlus = computed(() => plan.value === 'plus')
  const gameLimit = computed(() => PLAN_LIMITS[plan.value].games)
  const can = (_f: PlusFeature) => isPlus.value

  /* ---------- perfil ---------- */
  const profile = computed(() => db.me)
  const hasProfile = computed(() => db.me.tag.trim().length > 0)
  function saveProfile(p: Profile) {
    const next = clone(p)
    next.tag = next.tag.trim()
    next.schedule = periodsOf(next.availability)
    db.me = next
  }
  function addPhoto(url: string): boolean {
    if (db.me.photos.length >= MAX_PHOTOS) return false
    db.me.photos.push(url)
    return true
  }
  const removePhoto = (i: number) => db.me.photos.splice(i, 1)

  /* ---------- status agora ---------- */
  const presence = computed(() => db.presence)
  const setPresence = (s: Presence, game?: string) => availabilityService.setPresence(s, game)

  /* ---------- deck ---------- */
  const decisions = computed(() => db.decisions)
  const history = computed(() => db.history)
  const likedYou = computed(() => discoverService.likedYou())
  const seen = computed(() => discoverService.seen())
  const favorites = computed(() => db.favorites)

  return {
    account, loggedIn, needsOnboarding, plan, isPlus, gameLimit, can,
    signIn: authService.signIn,
    signOut: authService.signOut,
    finishOnboarding: authService.finishOnboarding,
    setPlan: authService.setPlan,
    profile, hasProfile, saveProfile, addPhoto, removePhoto,
    presence, setPresence,
    decisions, history, likedYou, seen, favorites,
    deck: (f: DeckFilters = {}) => discoverService.deck(f),
    decide: (card: Card, d: Decision) => discoverService.decide(card, d),
    undo: () => discoverService.undo(),
    revisit: (cardId: string) => discoverService.revisit(cardId),
    resetDeck: () => discoverService.resetSkipped(),
    cardById,
    toggleFavorite: (id: UserId) => usersService.toggleFavorite(id),
  }
})
