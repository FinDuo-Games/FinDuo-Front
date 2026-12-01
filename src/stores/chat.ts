/** Conversas e matches. */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { UserId } from '@/domain/types'
import { db } from '@/services/local/db'
import { chatView, messagesService, type SendInput } from '@/services/messages.service'
import { matchesService } from '@/services/matches.service'
import { discoverService } from '@/services/discover.service'

export const useChat = defineStore('chat', () => {
  const conversations = computed(() => messagesService.list())
  const matches = computed(() => matchesService.list())
  const unreadTotal = computed(() => messagesService.unreadTotal())
  /** Número da aba Matches: mensagens não lidas + curtidas esperando resposta. */
  const badge = computed(() => unreadTotal.value + discoverService.likedYou().length)

  return {
    conversations, matches, unreadTotal, badge,
    simulations: computed(() => db.privacy.simulations),
    get: (id: string) => messagesService.get(id),
    peerOf: messagesService.peerOf,
    send: (id: string, input: SendInput) => messagesService.send(id, input),
    startDm: (userId: UserId) => messagesService.startDm(userId),
    markRead: (id: string) => messagesService.markRead(id),
    isTyping: (id: string) => messagesService.isTyping(id),
    unmatch: (cardId: string) => matchesService.unmatch(cardId),
    reportMessage: messagesService.reportMessage,
    setActive: (id: string | null) => (chatView.active = id),
  }
})
