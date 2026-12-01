/** Feed gamer: clipes, prints, jogadas, conquistas, "procurando" e divulgação de partidas. */
import { hash, pickBy, uid } from '@/domain/hash'
import { ME, POST_KINDS, fail, ok, type Post, type PostKind, type Result } from '@/domain/types'
import type { FeedService } from '@/services/contracts'
import { USERS } from '@/mocks/users'
import { POST_COMMENTS } from '@/mocks/world'
import { db } from '@/services/local/db'
import { deleteMedia } from '@/services/local/media'
import { cancelSims, onSim, schedule } from '@/services/local/simulator'
import { notify } from '@/services/notifications.service'
import { nameOf } from '@/services/users.service'

export const KIND_LABEL: Record<PostKind, string> = {
  clipe: 'Clipe',
  imagem: 'Imagem',
  print: 'Print',
  jogada: 'Melhor jogada',
  conquista: 'Conquista',
  engracado: 'Momento engraçado',
  procurando: 'Procurando jogadores',
  partida: 'Divulgação de partida',
}

export interface PostDraft {
  kind: PostKind
  game?: string
  text: string
  mediaId?: string
  link?: string
  partyId?: string
  communityId?: string
}

export interface FeedFilter {
  game?: string
  kind?: PostKind
  saved?: boolean
  communityId?: string
  authorId?: string
}

export const postById = (id: string) => db.posts.find((p) => p.id === id)

/** Post visível pra você: autor não bloqueado e, se for de comunidade privada, você é membro. */
function visible(p: Post): boolean {
  if (db.blocked.includes(p.authorId)) return false
  if (!p.communityId) return true
  const c = db.communities.find((x) => x.id === p.communityId)
  return !c || c.visibility === 'publica' || c.members.includes(ME)
}

export function list(f: FeedFilter = {}): Post[] {
  return db.posts
    .filter((p) => visible(p) && (!f.game || p.game === f.game) && (!f.kind || p.kind === f.kind) && (!f.saved || p.saves.includes(ME)) && (!f.communityId || p.communityId === f.communityId) && (!f.authorId || p.authorId === f.authorId))
    .sort((a, b) => b.at - a.at)
}

function validate(d: PostDraft): string | null {
  if (!POST_KINDS.includes(d.kind)) return 'Escolha o tipo da publicação.'
  const t = d.text.trim()
  if (!t && !d.mediaId) return 'Escreva algo ou adicione uma imagem.'
  if (t.length > 500) return 'Use até 500 caracteres.'
  if (d.link && !/^https?:\/\/\S+\.\S+/.test(d.link.trim())) return 'O link precisa começar com http:// ou https://.'
  if (d.kind === 'partida' && !d.partyId) return 'Escolha a partida que você quer divulgar.'
  return null
}

/* ---------- simulador ---------- */

onSim('post-reaction', ({ postId, userId, comment }, now) => {
  const p = postById(postId)
  if (!p || p.authorId !== ME || db.blocked.includes(userId)) return
  if (!p.likes.includes(userId)) {
    p.likes.push(userId)
    notify('curtidas', 'Curtida no seu post', `${nameOf(userId)} curtiu sua publicação.`, { link: `/feed/${p.id}`, actorId: userId, simulated: true, now })
  }
  if (comment === '1') {
    const text = pickBy(POST_COMMENTS, p.id + userId)
    p.comments.push({ id: uid('k'), authorId: userId, text, at: now, simulated: true })
    notify('feed', 'Comentário novo', `${nameOf(userId)}: ${text}`, { link: `/feed/${p.id}`, actorId: userId, simulated: true, now })
  }
})

/* ---------- comandos ---------- */

export function create(d: PostDraft, now = Date.now()): Result<Post> {
  const err = validate(d)
  if (err) return fail(err)
  if (d.communityId) {
    const c = db.communities.find((x) => x.id === d.communityId)
    if (!c?.members.includes(ME)) return fail('Entre na comunidade pra publicar nela.')
  }
  const p: Post = {
    id: uid('f'), authorId: ME, kind: d.kind, game: d.game || undefined, text: d.text.trim(), mediaId: d.mediaId,
    link: d.link?.trim() || undefined, partyId: d.partyId, communityId: d.communityId, likes: [], saves: [], comments: [], shares: 0, at: now,
  }
  db.posts.unshift(p)
  /* reações de demonstração: quem joga o mesmo jogo, fixo por hash */
  USERS.filter((u) => !db.blocked.includes(u.id) && (!p.game || u.games.some((g) => g.game === p.game)))
    .sort((a, b) => (hash(p.id + a.id) % 89) - (hash(p.id + b.id) % 89))
    .slice(0, 2)
    .forEach((u, i) => schedule('post-reaction', { postId: p.id, userId: u.id, comment: i === 1 ? '1' : '0' }, 5000 + i * 5000, now))
  return ok(p)
}

export function update(id: string, text: string, now = Date.now()): Result<Post> {
  const p = postById(id)
  if (!p || p.authorId !== ME) return fail('Só dá pra editar suas publicações.')
  const t = text.trim()
  if (!t && !p.mediaId) return fail('A publicação não pode ficar vazia.')
  if (t.length > 500) return fail('Use até 500 caracteres.')
  p.text = t
  p.editedAt = now
  return ok(p)
}

export function remove(id: string): Result {
  const p = postById(id)
  if (!p || p.authorId !== ME) return fail('Só dá pra excluir suas publicações.')
  db.posts = db.posts.filter((x) => x.id !== id)
  if (p.mediaId && !db.posts.some((x) => x.mediaId === p.mediaId)) void deleteMedia(p.mediaId)
  cancelSims((j) => j.payload.postId === id)
  return ok(undefined)
}

export function toggleLike(id: string): Result<boolean> {
  const p = postById(id)
  if (!p) return fail('Publicação não encontrada.')
  const on = !p.likes.includes(ME)
  p.likes = on ? [...p.likes, ME] : p.likes.filter((x) => x !== ME)
  return ok(on)
}

export function toggleSave(id: string): Result<boolean> {
  const p = postById(id)
  if (!p) return fail('Publicação não encontrada.')
  const on = !p.saves.includes(ME)
  p.saves = on ? [...p.saves, ME] : p.saves.filter((x) => x !== ME)
  return ok(on)
}

export function comment(id: string, text: string, now = Date.now()): Result {
  const p = postById(id)
  const t = text.trim()
  if (!p) return fail('Publicação não encontrada.')
  if (!t) return fail('Escreva um comentário.')
  if (t.length > 300) return fail('Comentário com até 300 caracteres.')
  p.comments.push({ id: uid('k'), authorId: ME, text: t, at: now })
  return ok(undefined)
}

export function removeComment(id: string, commentId: string): Result {
  const p = postById(id)
  const c = p?.comments.find((x) => x.id === commentId)
  if (!p || !c) return fail('Comentário não encontrado.')
  if (c.authorId !== ME && p.authorId !== ME) return fail('Só o autor do comentário ou do post pode apagar.')
  p.comments = p.comments.filter((x) => x.id !== commentId)
  return ok(undefined)
}

/** Compartilhar dentro do FinDuo: repostar no feed (com comentário opcional). */
export function repost(id: string, text: string, now = Date.now()): Result<Post> {
  const src = postById(id)
  if (!src) return fail('Publicação não encontrada.')
  if (text.length > 500) return fail('Use até 500 caracteres.')
  src.shares += 1
  const p: Post = { id: uid('f'), authorId: ME, kind: src.kind, game: src.game, text: text.trim(), sharedFrom: src.id, likes: [], saves: [], comments: [], shares: 0, at: now }
  db.posts.unshift(p)
  return ok(p)
}

export const feedService = {
  list,
  get: postById,
  create,
  update,
  remove,
  toggleLike,
  toggleSave,
  comment,
  removeComment,
  repost,
  /** Contou um compartilhamento por mensagem. */
  countShare(id: string) {
    const p = postById(id)
    if (p) p.shares += 1
  },
} satisfies FeedService
