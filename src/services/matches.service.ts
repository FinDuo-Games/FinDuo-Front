/** Matches: conversas abertas pelo deck. */
import type { MatchesService } from '@/services/contracts'
import { db } from '@/services/local/db'
import { cancelSims } from '@/services/local/simulator'
import { cardById } from '@/services/users.service'
import { unmatchRemote } from '@/services/remote/players'

export const matchesService = {
  list: () => db.conversations.filter((c) => c.kind === 'match' && !cardById(c.peerId)?.members.some((m) => db.blocked.includes(m.id))),
  isMatch: (cardId: string) => db.conversations.some((c) => c.kind === 'match' && c.peerId === cardId),
  /** Desfaz o match: some a conversa e o card sai do seu grupo. */
  unmatch(cardId: string) {
    const conv = db.conversations.find((c) => c.id === cardId)
    if (conv?.remoteMatchId) void unmatchRemote(conv)
    db.conversations = db.conversations.filter((c) => c.id !== cardId)
    cancelSims((j) => j.payload.convId === cardId)
    if (db.group) db.group.invited = db.group.invited.filter((id) => id !== cardId)
  },
} satisfies MatchesService
