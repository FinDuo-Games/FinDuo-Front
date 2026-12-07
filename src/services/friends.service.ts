/**
 * Amigos e busca por nick. Com `VITE_API_URL`: back real (`/friends`, `/users-search`).
 * Sem back: busca nos jogadores de demonstração e amizade guardada neste aparelho.
 */
import { reactive } from 'vue'
import { ME } from '@/domain/types'
import { USERS } from '@/mocks/users'
import { hasApi, http } from '@/services/http'
import { readJson, writeJson } from '@/services/local/storage'
import { privacyService } from '@/services/privacy.service'
import { usernameOf } from '@/services/remote/sync'

export interface FriendEntry {
  id: string
  name: string
  photo?: string
}

interface RemoteSummary {
  id: string
  username: string
  avatarUrl?: string | null
}

const KEY = 'finduo:friends'
const toEntry = (u: RemoteSummary): FriendEntry => ({ id: u.id, name: u.username, photo: u.avatarUrl ?? undefined })

export const friends = reactive<{ friends: FriendEntry[]; incoming: FriendEntry[]; outgoing: FriendEntry[] }>(
  (!hasApi && readJson(KEY)) || { friends: [], incoming: [], outgoing: [] },
)

const saveLocal = () => {
  if (!hasApi) writeJson(KEY, friends)
}

function demoSearch(q: string): FriendEntry[] {
  const t = q.toLowerCase()
  return USERS.filter((u) => u.id !== ME && !privacyService.isBlocked(u.id) && u.tag.toLowerCase().includes(t))
    .slice(0, 20)
    .map((u) => ({ id: u.id, name: u.tag, photo: u.photo }))
}

export const friendsService = {
  async search(q: string): Promise<FriendEntry[]> {
    const term = q.trim().replace(/^@/, '')
    if (term.length < 2) return []
    if (!hasApi) return demoSearch(term)
    const rows = await http<RemoteSummary[]>(`/users-search?q=${encodeURIComponent(usernameOf(term))}`)
    return rows.map(toEntry)
  },

  async refresh() {
    if (!hasApi) return
    const res = await http<{ friends: RemoteSummary[]; incoming: RemoteSummary[]; outgoing: RemoteSummary[] }>('/friends')
    friends.friends = res.friends.map(toEntry)
    friends.incoming = res.incoming.map(toEntry)
    friends.outgoing = res.outgoing.map(toEntry)
  },

  statusOf(id: string): 'friend' | 'incoming' | 'outgoing' | 'none' {
    if (friends.friends.some((f) => f.id === id)) return 'friend'
    if (friends.incoming.some((f) => f.id === id)) return 'incoming'
    if (friends.outgoing.some((f) => f.id === id)) return 'outgoing'
    return 'none'
  },

  /** No modo demonstração, o pedido é aceito na hora. */
  async add(user: FriendEntry) {
    if (hasApi) {
      await http(`/friends/${user.id}`, { method: 'POST' })
      return this.refresh()
    }
    if (this.statusOf(user.id) === 'none') friends.friends.unshift(user)
    saveLocal()
  },

  async accept(id: string) {
    if (hasApi) {
      await http(`/friends/${id}/accept`, { method: 'POST' })
      return this.refresh()
    }
  },

  /** Recusa, cancela ou desfaz a amizade. */
  async remove(id: string) {
    if (hasApi) {
      await http(`/friends/${id}`, { method: 'DELETE' })
      return this.refresh()
    }
    friends.friends = friends.friends.filter((f) => f.id !== id)
    saveLocal()
  },
}
