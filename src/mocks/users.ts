/**
 * Jogadores de demonstração. A base vem dos cards do deck (elo, função, plataforma, horários) e o resto
 * (estilo, objetivos, status, IDs) desta tabela. Nada é aleatório: o mesmo jogador sempre tem os mesmos dados.
 */
import { CARDS } from '@/mocks/cards'
import { availabilityFromPeriods } from '@/domain/availability'
import { hash } from '@/domain/hash'
import type { DemoUser, GameProfile, GamerIds, Goal, PlayStyle, Presence } from '@/domain/types'

interface Extra {
  styles: PlayStyle[]
  goals: Goal[]
  presence: Presence
  also?: GameProfile[]
  ids?: GamerIds
  /** Só aceita mensagem direta de matches. */
  onlyMatches?: boolean
}

const EXTRA: Record<string, Extra> = {
  u1: { styles: ['Estratégico', 'Competitivo'], goals: ['Duo fixo'], presence: 'procurando', also: [{ game: 'cs2', rank: 'AK', role: 'Suporte' }], ids: { riot: 'nyx#wav', discord: 'nyx.wav' } },
  u2: { styles: ['Tryhard', 'Comunicativo'], goals: ['Time competitivo', 'Squad'], presence: 'em-partida', ids: { riot: 'kaiozin#BR1' } },
  u3: { styles: ['Comunicativo', 'Estratégico'], goals: ['Time competitivo'], presence: 'online' },
  u4: { styles: ['Tryhard'], goals: ['Time competitivo'], presence: 'ausente' },
  u5: { styles: ['Competitivo', 'Estratégico'], goals: ['Time competitivo'], presence: 'procurando', also: [{ game: 'valorant', rank: 'Platina', role: 'Sentinela' }], ids: { steam: 'lu_frag' } },
  u6: { styles: ['Casual', 'Comunicativo'], goals: ['Squad', 'Fazer amizades'], presence: 'online', ids: { epic: 'mari.exe' } },
  u7: { styles: ['Casual'], goals: ['Squad', 'Jogar casualmente'], presence: 'indisponivel' },
  u8: { styles: ['Estratégico', 'Competitivo'], goals: ['Duo fixo'], presence: 'procurando', onlyMatches: true },
  u9: { styles: ['Comunicativo', 'Competitivo'], goals: ['Squad'], presence: 'em-partida' },
  u10: { styles: ['Competitivo'], goals: ['Squad'], presence: 'em-partida' },
  u11: { styles: ['Tryhard', 'Estratégico'], goals: ['Squad', 'Time competitivo'], presence: 'procurando', also: [{ game: 'valorant', rank: 'Ouro', role: 'Sentinela' }] },
  u12: { styles: ['Aprendendo', 'Casual'], goals: ['Duo fixo', 'Fazer amizades'], presence: 'online' },
  u13: { styles: ['Casual', 'Comunicativo'], goals: ['Jogar casualmente', 'Squad'], presence: 'online' },
  u14: { styles: ['Casual'], goals: ['Jogar casualmente'], presence: 'procurando' },
  u15: { styles: ['Casual'], goals: ['Fazer amizades'], presence: 'indisponivel' },
  u16: { styles: ['Casual', 'Comunicativo'], goals: ['Squad', 'Fazer amizades'], presence: 'procurando' },
  u17: { styles: ['Estratégico', 'Comunicativo'], goals: ['Time competitivo'], presence: 'online', ids: { steam: 'muralha' } },
  u18: { styles: ['Tryhard'], goals: ['Time competitivo'], presence: 'em-partida' },
  u19: { styles: ['Competitivo'], goals: ['Time competitivo'], presence: 'ausente' },
  u20: { styles: ['Estratégico'], goals: ['Time competitivo'], presence: 'online' },
  u21: { styles: ['Tryhard', 'Competitivo'], goals: ['Time competitivo', 'Squad'], presence: 'procurando', ids: { riot: 'sol mid#BR1' } },
  u22: { styles: ['Competitivo', 'Tryhard'], goals: ['Duo fixo'], presence: 'online', onlyMatches: true },
  u23: { styles: ['Competitivo', 'Estratégico'], goals: ['Squad'], presence: 'procurando' },
  u24: { styles: ['Casual', 'Comunicativo'], goals: ['Duo fixo', 'Fazer amizades'], presence: 'procurando', also: [{ game: 'fortnite', rank: 'Ouro', role: 'Fragger' }], ids: { riot: 'mel#gg', discord: 'mel.gg' } },
  u25: { styles: ['Competitivo'], goals: ['Time competitivo'], presence: 'online' },
  u26: { styles: ['Estratégico', 'Competitivo'], goals: ['Duo fixo'], presence: 'procurando', also: [{ game: 'valorant', rank: 'Ouro', role: 'Controlador' }] },
  u27: { styles: ['Casual', 'Estratégico'], goals: ['Squad', 'Jogar casualmente'], presence: 'ausente' },
  u28: { styles: ['Casual', 'Comunicativo'], goals: ['Fazer amizades', 'Conhecer novos jogos'], presence: 'online' },
  u29: { styles: ['Tryhard', 'Estratégico'], goals: ['Time competitivo'], presence: 'procurando', ids: { riot: 'kenji#0001' } },
  u30: { styles: ['Aprendendo', 'Comunicativo'], goals: ['Fazer amizades', 'Duo fixo'], presence: 'procurando' },
  u31: { styles: ['Competitivo'], goals: ['Duo fixo'], presence: 'indisponivel' },
}

function build(): DemoUser[] {
  const out: DemoUser[] = []
  for (const card of CARDS) {
    for (const m of card.members) {
      const x = EXTRA[m.id] ?? { styles: [], goals: [], presence: 'ausente' as const }
      const games: GameProfile[] = [{ game: card.game, rank: m.rank, role: m.role }, ...(x.also ?? [])]
      const h = hash(m.id)
      out.push({
        id: m.id,
        tag: m.tag,
        photo: m.photo,
        bio: card.kind === 'player' ? card.bio : `Joga no grupo ${card.name}. ${card.bio}`,
        region: card.region,
        platform: card.platform,
        mic: card.mic,
        vibe: card.vibe,
        games,
        styles: x.styles,
        goals: x.goals,
        availability: availabilityFromPeriods(card.schedule),
        presence: x.presence,
        lookingFor: x.presence === 'procurando' ? card.game : undefined,
        ids: x.ids ?? {},
        /* horas de demonstração, fixas por jogador */
        hours: Object.fromEntries(games.map((g, i) => [g.game, i === 0 ? 150 + (h % 900) : 20 + ((h >> 4) % 160)])),
        plus: card.plus,
        acceptsMessages: x.onlyMatches ? 'matches' : 'todos',
        cardId: card.kind === 'player' ? card.id : undefined,
      })
    }
  }
  return out
}

export const USERS: DemoUser[] = build()
export const USER_BY_ID = new Map(USERS.map((u) => [u.id, u]))
/** Card do deck em que o jogador aparece (o dele, ou o do grupo dele). */
export const CARD_OF_USER = new Map(CARDS.flatMap((c) => c.members.map((m) => [m.id, c.id] as const)))
