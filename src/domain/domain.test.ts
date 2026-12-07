import { describe, expect, it } from 'vitest'
import { availabilityFromPeriods, isAvailableAt, normalizeRanges, periodsOf, rangesOn, weeklyMinutes, weeklyOverlap } from '@/domain/availability'
import { compatibility, DEFAULT_WEIGHTS, type Matchable } from '@/domain/compatibility'
import { averageRank, rankInRange } from '@/domain/games'
import { effectiveStatus, joinBlocker, validateParty, type PartyDraft } from '@/domain/parties'
import { badgesFor, canReview, summarize, visibleComments } from '@/domain/reputation'
import { rankDeck, passesFilters, countFilters, type DeckEntry } from '@/domain/deck'
import { audienceAllows } from '@/domain/privacy'
import { hash, pickBy } from '@/domain/hash'
import { ME, type Party, type Review } from '@/domain/types'
import { CARDS } from '@/mocks/cards'

const base: Matchable = {
  games: [{ game: 'valorant', rank: 'Ouro', role: 'Iniciador' }],
  platform: 'PC', mic: true, vibe: 'Competitivo', styles: ['Competitivo'], goals: ['Duo fixo'],
  availability: availabilityFromPeriods(['Noite']), presence: 'procurando',
}

describe('compatibilidade', () => {
  it('é determinística e vai de 0 a 100', () => {
    const a = compatibility(base, { ...base, games: [{ game: 'valorant', rank: 'Platina', role: 'Duelista' }] })
    const b = compatibility(base, { ...base, games: [{ game: 'valorant', rank: 'Platina', role: 'Duelista' }] })
    expect(a).toEqual(b)
    expect(a.score).toBeGreaterThan(0)
    expect(a.score).toBeLessThanOrEqual(100)
  })

  it('perfis iguais com função complementar passam de 90 e explicam o porquê', () => {
    const c = compatibility(base, { ...base, games: [{ game: 'valorant', rank: 'Ouro', role: 'Duelista' }], wants: ['Iniciador'] })
    expect(c.score).toBeGreaterThanOrEqual(90)
    expect(c.reasons).toContain('Mesmo jogo: Valorant')
    expect(c.reasons.some((r) => r.startsWith('Mesmo elo'))).toBe(true)
    expect(c.reasons).toContain('Procura a sua função (Iniciador)')
    expect(c.reasons.some((r) => r.startsWith('Horários compatíveis'))).toBe(true)
  })

  it('sem jogo em comum cai bastante e avisa', () => {
    const c = compatibility(base, { ...base, games: [{ game: 'lol', rank: 'Ouro', role: 'Mid' }] })
    expect(c.warnings).toContain('Nenhum jogo em comum')
    expect(c.score).toBeLessThan(65)
  })

  it('elo distante pesa contra', () => {
    const near = compatibility(base, { ...base, games: [{ game: 'valorant', rank: 'Platina', role: 'Duelista' }] })
    const far = compatibility(base, { ...base, games: [{ game: 'valorant', rank: 'Radiante', role: 'Duelista' }] })
    expect(near.score).toBeGreaterThan(far.score)
    expect(far.warnings.some((w) => w.startsWith('Elos distantes'))).toBe(true)
  })

  it('pesos são configuráveis', () => {
    const other: Matchable = { ...base, platform: 'Xbox' }
    const normal = compatibility(base, other)
    const platformHeavy = compatibility(base, other, { weights: { ...DEFAULT_WEIGHTS, plataforma: 80 } })
    expect(platformHeavy.score).toBeLessThan(normal.score)
  })

  it('usa o jogo do filtro como foco', () => {
    const me: Matchable = { ...base, games: [...base.games, { game: 'cs2', rank: 'AK', role: 'Entry' }] }
    const other: Matchable = { ...base, games: [{ game: 'valorant', rank: 'Ouro', role: 'Duelista' }, { game: 'cs2', rank: 'AK', role: 'AWP' }] }
    expect(compatibility(me, other, { focusGame: 'cs2' }).game).toBe('cs2')
  })
})

describe('agenda', () => {
  it('converte períodos e volta', () => {
    const av = availabilityFromPeriods(['Noite', 'Fim de semana'])
    expect(periodsOf(av)).toEqual(['Noite', 'Fim de semana'])
    expect(weeklyMinutes(av)).toBe(5 * 300 + 2 * 600)
  })
  it('acha horários em comum', () => {
    const o = weeklyOverlap(availabilityFromPeriods(['Noite']), availabilityFromPeriods(['Noite', 'Madrugada']))
    expect(o.minutes).toBe(5 * 300)
    expect(weeklyOverlap(availabilityFromPeriods(['Manhã']), availabilityFromPeriods(['Noite'])).minutes).toBe(0)
  })
  it('junta faixas sobrepostas', () => {
    expect(normalizeRanges([{ start: 600, end: 700 }, { start: 650, end: 800 }, { start: 900, end: 850 }])).toEqual([{ start: 600, end: 800 }])
  })
  it('exceção substitui o dia', () => {
    const av = availabilityFromPeriods(['Noite'])
    av.exceptions.push({ id: 'x', date: '2026-12-01', off: true, ranges: [] })
    expect(rangesOn(av, '2026-12-01')).toEqual([])
    expect(rangesOn(av, '2026-12-02').length).toBe(1)
    expect(isAvailableAt(av, new Date(2026, 11, 2, 20, 0))).toBe(true)
    expect(isAvailableAt(av, new Date(2026, 11, 1, 20, 0))).toBe(false)
  })
})

describe('elos', () => {
  it('faixa e média', () => {
    expect(rankInRange('valorant', 'Ouro', 'Prata', 'Platina')).toBe(true)
    expect(rankInRange('valorant', 'Ferro', 'Prata')).toBe(false)
    expect(rankInRange('valorant', undefined)).toBe(true)
    expect(averageRank('valorant', ['Ouro', 'Diamante'])).toBe('Platina')
  })
})

const NOW = new Date(2026, 10, 29, 12, 0).getTime()
const party = (x: Partial<Party> = {}): Party => ({
  id: 'p', hostId: 'u1', game: 'valorant', mode: 'Competitivo', title: 'Teste', description: '', size: 3,
  platform: 'PC', mic: 'opcional', date: '2026-11-29', time: '20:00', durationMin: 120, visibility: 'publica', status: 'aberta',
  participants: ['u1'], requests: [], invites: [], declined: [], createdAt: NOW, ...x,
})
const me = { id: ME, games: [{ game: 'valorant', rank: 'Ouro', role: 'Iniciador' }], platform: 'PC' as const, mic: true }

describe('partidas', () => {
  it('status efetivo', () => {
    expect(effectiveStatus(party(), NOW)).toBe('aberta')
    expect(effectiveStatus(party({ participants: ['u1', 'u2', 'u3'] }), NOW)).toBe('completa')
    expect(effectiveStatus(party({ date: '2026-11-28' }), NOW)).toBe('finalizada')
    expect(effectiveStatus(party({ status: 'cancelada' }), NOW)).toBe('cancelada')
  })
  it('requisitos pra entrar', () => {
    expect(joinBlocker(party(), me, NOW)).toBeNull()
    expect(joinBlocker(party({ rankMin: 'Platina' }), me, NOW)).toMatch(/fora da faixa/)
    expect(joinBlocker(party({ platform: 'Xbox' }), me, NOW)).toMatch(/Xbox/)
    expect(joinBlocker(party({ visibility: 'privada' }), me, NOW)).toMatch(/convite/)
    expect(joinBlocker(party({ participants: ['u1', 'u2', 'u3'] }), me, NOW)).toMatch(/vaga/)
    expect(joinBlocker(party({ mic: 'obrigatorio' }), { ...me, mic: false }, NOW)).toMatch(/microfone/)
  })
  it('valida o formulário', () => {
    const d: PartyDraft = { game: 'valorant', mode: 'Competitivo', title: 'Ok', description: '', size: 11, platform: 'PC', mic: 'opcional', date: '2026-11-28', time: '20:00', durationMin: 5, visibility: 'publica', rankMin: 'Diamante', rankMax: 'Ouro' }
    const e = validateParty(d, NOW)
    expect(Object.keys(e).sort()).toEqual(['date', 'durationMin', 'rankMax', 'size', 'title'].sort())
  })
})

const review = (from: string, to: string, s: number, comment = ''): Review => ({
  id: `${from}${to}`, fromId: from, toId: to, comment, at: NOW,
  experience: { kind: 'partida', ref: 'p', label: 'x', at: NOW },
  scores: { comunicacao: s, equipe: s, respeito: s, compromisso: s, comportamento: s },
})

describe('reputação', () => {
  it('bloqueia autoavaliação, duplicada e sem experiência', () => {
    const exp = [{ kind: 'partida' as const, ref: 'p', label: 'x', at: NOW }]
    expect(canReview(ME, ME, [], exp).ok).toBe(false)
    expect(canReview(ME, 'u1', [review(ME, 'u1', 5)], exp).ok).toBe(false)
    expect(canReview(ME, 'u1', [], []).ok).toBe(false)
    expect(canReview(ME, 'u1', [], exp).ok).toBe(true)
  })
  it('médias, selos e comentário negativo escondido', () => {
    const rs = [review('a', 'x', 5, 'Ótimo'), review('b', 'x', 5), review('c', 'x', 5), review('d', 'x', 1, 'Ruim demais')]
    expect(summarize(rs).count).toBe(4)
    expect(badgesFor(rs.slice(0, 3), 20 * 60).map((b) => b.id)).toContain('confiavel')
    expect(badgesFor(rs.slice(0, 2), 0)).toEqual([])
    const v = visibleComments(rs)
    expect(v.shown.map((r) => r.comment)).toEqual(['Ótimo'])
    expect(v.hidden).toBe(1)
    expect(summarize([{ ...rs[0], reported: true }]).count).toBe(0)
  })
})

describe('deck', () => {
  it('filtros e contagem', () => {
    const card = CARDS[0]
    const m = { ...base, presence: 'procurando' as const, goals: ['Duo fixo' as const], styles: ['Estratégico' as const] }
    expect(passesFilters(card, m, { game: 'valorant', now: true })).toBe(true)
    expect(passesFilters(card, m, { game: 'cs2' })).toBe(false)
    expect(passesFilters(card, m, { goal: 'Squad' })).toBe(false)
    expect(countFilters({ game: 'valorant', rankMin: 'Ouro', rankMax: 'Diamante' })).toBe(2)
  })
  it('diversifica jogos seguidos quando há alternativa próxima', () => {
    const e = (id: string, game: string, score: number): DeckEntry => ({ card: { ...CARDS[0], id, game }, matchable: base, compat: { score, factors: [], reasons: [], warnings: [] } })
    const out = rankDeck([e('a', 'valorant', 90), e('b', 'valorant', 88), e('c', 'cs2', 85), e('d', 'lol', 40)])
    expect(out.map((x) => x.card.id)).toEqual(['a', 'c', 'b', 'd'])
  })
})

describe('utilidades', () => {
  it('hash e escolha determinística', () => {
    expect(hash('finduo')).toBe(hash('finduo'))
    expect(pickBy(['a', 'b', 'c'], 'x')).toBe(pickBy(['a', 'b', 'c'], 'x'))
  })
  it('privacidade por público', () => {
    expect(audienceAllows('todos', false)).toBe(true)
    expect(audienceAllows('matches', false)).toBe(false)
    expect(audienceAllows('matches', true)).toBe(true)
    expect(audienceAllows('ninguem', true)).toBe(false)
  })
})

describe('anúncios no deck', () => {
  it('mostra um anúncio a cada 10 swipes só no grátis', async () => {
    const { showsAdAfter } = await import('@/domain/plans')
    expect([1, 9, 10, 11, 20].map((n) => showsAdAfter('free', n))).toEqual([false, false, true, false, true])
    expect(showsAdAfter('free', 0)).toBe(false)
    expect(showsAdAfter('plus', 10)).toBe(false)
  })
})
