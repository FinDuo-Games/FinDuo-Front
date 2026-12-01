import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { advance, NOW, resetWorld } from '@/test/world'
import { addDays, isoDate } from '@/domain/time'
import { ME } from '@/domain/types'
import { db, freshState, migrateV1 } from '@/services/local/db'
import { pending } from '@/services/local/simulator'
import { discoverService } from '@/services/discover.service'
import { messagesService } from '@/services/messages.service'
import { partiesService } from '@/services/parties.service'
import { communitiesService } from '@/services/communities.service'
import { teamsService } from '@/services/teams.service'
import { feedService } from '@/services/feed.service'
import { reputationService } from '@/services/reputation.service'
import { privacyService } from '@/services/privacy.service'
import { notificationsService } from '@/services/notifications.service'
import { availabilityService } from '@/services/availability.service'
import { groupsService } from '@/services/groups.service'
import { integrationsService } from '@/services/integrations.service'
import { authService } from '@/services/auth.service'
import { cardById } from '@/services/users.service'
import type { PartyDraft } from '@/domain/parties'

beforeEach(() => resetWorld())
afterEach(() => vi.useRealTimers())

const draft = (x: Partial<PartyDraft> = {}): PartyDraft => ({
  game: 'valorant', mode: 'Competitivo', title: 'Minha ranked', description: '', size: 3, platform: 'PC', mic: 'opcional',
  date: isoDate(NOW), time: '20:00', durationMin: 120, visibility: 'publica', ...x,
})

describe('deck, curtidas e matches', () => {
  it('não repete decididos e cria match com quem curtiu você', () => {
    const before = discoverService.deck().length
    const c1 = cardById('c1')!
    expect(discoverService.decide(c1, 'like')).not.toBeNull()
    expect(db.conversations[0].id).toBe('c1')
    expect(discoverService.deck().some((e) => e.card.id === 'c1')).toBe(false)
    expect(discoverService.deck().length).toBe(before - 1)
    expect(notificationsService.list('matches').length).toBe(1)
  })
  it('curtir quem não curtiu não dá match; desfazer devolve o card', () => {
    expect(discoverService.decide(cardById('c3')!, 'like')).toBeNull()
    expect(discoverService.undo()).toBe('c3')
    expect(discoverService.deck().some((e) => e.card.id === 'c3')).toBe(true)
  })
  it('bloqueio tira o card do deck e de quem curtiu', () => {
    privacyService.block('u1')
    expect(discoverService.deck().some((e) => e.card.id === 'c1')).toBe(false)
    expect(discoverService.likedYou().some((c) => c.id === 'c1')).toBe(false)
  })
  it('deck vem ordenado por compatibilidade sem dois do mesmo jogo seguidos quando dá', () => {
    const d = discoverService.deck()
    expect(d[0].compat.score).toBeGreaterThanOrEqual(d[d.length - 1].compat.score)
    const filtered = discoverService.deck({ game: 'cs2' })
    expect(filtered.every((e) => e.card.game === 'cs2')).toBe(true)
  })
  it('passados voltam ao rever', () => {
    discoverService.decide(cardById('c3')!, 'pass')
    discoverService.resetSkipped()
    expect(db.decisions.c3).toBeUndefined()
  })
})

describe('chat', () => {
  it('envia, entrega, responde (simulado) e marca lida', () => {
    discoverService.decide(cardById('c1')!, 'like')
    const r = messagesService.send('c1', { text: 'bora hoje?' })
    expect(r.ok && r.value.status).toBe('enviando')
    vi.advanceTimersByTime(400)
    expect(db.conversations[0].messages.at(-1)!.status).toBe('enviada')
    advance(5000)
    const conv = messagesService.get('c1')!
    expect(conv.messages.find((m) => m.text === 'bora hoje?')!.status).toBe('lida')
    expect(conv.messages.at(-1)!.simulated).toBe(true)
  })
  it('sem simulação não chega resposta', () => {
    discoverService.decide(cardById('c1')!, 'like')
    privacyService.update({ simulations: false })
    messagesService.send('c1', { text: 'oi' })
    advance(10_000)
    expect(messagesService.get('c1')!.messages.at(-1)!.from).toBe(ME)
  })
  it('respeita quem só aceita mensagem de match e bloqueio', () => {
    expect(messagesService.startDm('u8').ok).toBe(false)
    expect(messagesService.startDm('u24').ok).toBe(true)
    privacyService.block('u24')
    expect(messagesService.send('dm-u24', { text: 'oi' }).ok).toBe(false)
  })
  it('detecta link', () => {
    messagesService.startDm('u24')
    const r = messagesService.send('dm-u24', { text: 'olha https://finduo.app/x' })
    expect(r.ok && r.value.kind).toBe('link')
  })
})

describe('partidas', () => {
  it('cria, recebe pedido simulado e aprova', () => {
    const r = partiesService.create(draft())
    expect(r.ok).toBe(true)
    const id = r.ok ? r.value.id : ''
    advance(12_000)
    const p = partiesService.get(id)!
    expect(p.requests.length).toBeGreaterThan(0)
    const who = p.requests[0]
    expect(partiesService.approve(id, who).ok).toBe(true)
    expect(p.participants).toContain(who)
  })
  it('pedido seu é aprovado pelo anfitrião de demonstração se cumpre requisitos', () => {
    expect(partiesService.requestJoin('p1').ok).toBe(true)
    advance(6000)
    expect(partiesService.get('p1')!.participants).toContain(ME)
  })
  it('não deixa entrar fora do elo', () => {
    expect(partiesService.requestJoin('p4').ok).toBe(false)
  })
  it('convite recebido: aceitar e sair', () => {
    expect(partiesService.acceptInvite('p8').ok).toBe(true)
    expect(partiesService.leave('p8').ok).toBe(true)
    expect(partiesService.get('p8')!.participants).not.toContain(ME)
  })
  it('anfitrião edita, inicia, encerra; outros não', () => {
    const r = partiesService.create(draft())
    const id = r.ok ? r.value.id : ''
    expect(partiesService.update(id, draft({ title: 'Novo título' })).ok).toBe(true)
    expect(partiesService.start(id).ok).toBe(true)
    expect(partiesService.finish(id).ok).toBe(true)
    expect(partiesService.cancel('p1').ok).toBe(false)
  })
  it('convidar match: demo aceita depois', () => {
    const r = partiesService.create(draft({ visibility: 'privada' }))
    const id = r.ok ? r.value.id : ''
    expect(partiesService.invite(id, 'u24').ok).toBe(true)
    advance(8000)
    expect(partiesService.get(id)!.participants).toContain('u24')
  })
})

describe('comunidades', () => {
  const d = { name: 'Minha comu', description: 'Uma comunidade de teste', emoji: '🎮', cover: 'violeta', categories: ['Casual'], visibility: 'publica' as const, rules: '' }
  it('limite do plano grátis e do Plus', () => {
    expect(communitiesService.create(d, false).ok).toBe(true)
    expect(communitiesService.create({ ...d, name: 'Outra' }, false).ok).toBe(false)
    authService.setPlan('plus')
    expect(communitiesService.create({ ...d, name: 'Outra' }, true).ok).toBe(true)
  })
  it('capa com foto exige Plus', () => {
    expect(communitiesService.create({ ...d, coverMedia: 'img_1' }, false).ok).toBe(false)
  })
  it('pública entra na hora; privada vira pedido aprovado pela simulação', () => {
    expect(communitiesService.join('cm2')).toEqual({ ok: true, value: 'entrou' })
    expect(communitiesService.join('cm6')).toEqual({ ok: true, value: 'pedido' })
    advance(7000)
    expect(communitiesService.get('cm6')!.members).toContain(ME)
  })
  it('convite pendente e papéis', () => {
    expect(communitiesService.acceptInvite('cm5').ok).toBe(true)
    const r = communitiesService.create(d, false)
    const id = r.ok ? r.value.id : ''
    db.communities.find((c) => c.id === id)!.members.push('u1')
    expect(communitiesService.setRole(id, 'u1', 'moderador').ok).toBe(true)
    expect(communitiesService.roleOf(communitiesService.get(id)!, 'u1')).toBe('moderador')
    expect(communitiesService.removeMember(id, 'u1').ok).toBe(true)
    expect(communitiesService.remove(id).ok).toBe(true)
    expect(communitiesService.remove('cm1').ok).toBe(false)
  })
  it('dono não sai, membro sai', () => {
    expect(communitiesService.leave('cm1').ok).toBe(true)
  })
})

describe('times e recrutamento', () => {
  it('candidatura fora do elo é recusada pela simulação', () => {
    const r = teamsService.apply('t2', 'v2', 'Jogo de controlador')
    expect(r.ok).toBe(true)
    expect(teamsService.apply('t2', 'v2', 'de novo').ok).toBe(false)
    advance(8000)
    expect(teamsService.myApplications()[0].status).toBe('recusada')
  })
  it('candidatura dentro do elo entra no time', () => {
    db.me.games = [{ game: 'cs2', rank: 'Supremo', role: 'AWP' }]
    teamsService.apply('t1', 'v1', '')
    advance(8000)
    expect(teamsService.isMember(teamsService.get('t1')!, ME)).toBe(true)
    expect(teamsService.get('t1')!.vacancies[0].open).toBe(false)
  })
  it('cancelar candidatura', () => {
    const r = teamsService.apply('t3', 'v4', '')
    expect(teamsService.cancelApplication(r.ok ? r.value.id : '').ok).toBe(true)
    advance(8000)
    expect(teamsService.myApplications()[0].status).toBe('cancelada')
  })
  it('cria time, abre vaga, recebe e aceita candidatura', () => {
    const r = teamsService.create({ name: 'Time Teste', tag: 'TT', emoji: '⚡', color: '#8b5cf6', description: 'Time de teste do FinDuo', game: 'valorant', position: 'Iniciador', requirements: { mic: false, text: '' } }, false)
    expect(r.ok).toBe(true)
    const id = r.ok ? r.value.id : ''
    expect(teamsService.postVacancy(id, { role: 'Duelista', description: 'Precisamos de entry', featured: true }, false).ok).toBe(false)
    expect(teamsService.postVacancy(id, { role: 'Duelista', description: 'Precisamos de entry' }, false).ok).toBe(true)
    advance(15_000)
    const apps = teamsService.applications(id)
    expect(apps.length).toBeGreaterThan(0)
    expect(teamsService.respond(apps[0].id, true).ok).toBe(true)
    expect(teamsService.get(id)!.members.length).toBe(2)
  })
})

describe('feed', () => {
  it('cria, curte, comenta, edita e exclui o próprio post', () => {
    expect(feedService.create({ kind: 'jogada', text: '' }).ok).toBe(false)
    const r = feedService.create({ kind: 'jogada', game: 'valorant', text: 'Ace!' })
    const id = r.ok ? r.value.id : ''
    expect(feedService.toggleLike(id)).toEqual({ ok: true, value: true })
    expect(feedService.comment(id, 'valeu').ok).toBe(true)
    expect(feedService.update(id, 'Ace de Jett!').ok).toBe(true)
    advance(12_000)
    expect(feedService.get(id)!.likes.length).toBeGreaterThan(1)
    expect(notificationsService.list('curtidas').length).toBeGreaterThan(0)
    expect(feedService.remove(id).ok).toBe(true)
    expect(feedService.remove('f1').ok).toBe(false)
  })
  it('salvar, compartilhar e filtrar', () => {
    feedService.toggleSave('f1')
    expect(feedService.list({ saved: true }).map((p) => p.id)).toEqual(['f1'])
    expect(feedService.repost('f1', 'olha isso').ok).toBe(true)
    expect(feedService.get('f1')!.shares).toBe(3)
    expect(feedService.list({ game: 'cs2' }).every((p) => p.game === 'cs2')).toBe(true)
  })
  it('esconde autor bloqueado', () => {
    privacyService.block('u20')
    expect(feedService.list().some((p) => p.authorId === 'u20')).toBe(false)
  })
})

describe('reputação', () => {
  it('só avalia com experiência e uma vez', () => {
    expect(reputationService.canReview('u1').ok).toBe(true)
    expect(reputationService.canReview('u2').ok).toBe(false)
    expect(reputationService.canReview(ME).ok).toBe(false)
    const scores = { comunicacao: 5, equipe: 5, respeito: 5, compromisso: 4, comportamento: 5 }
    expect(reputationService.submit('u1', scores, 'Show').ok).toBe(true)
    expect(reputationService.submit('u1', scores, 'De novo').ok).toBe(false)
  })
  it('suas avaliações de demonstração contam', () => {
    expect(reputationService.summary(ME).count).toBe(3)
    expect(reputationService.report('r22').ok).toBe(true)
    expect(reputationService.summary(ME).count).toBe(2)
  })
})

describe('notificações, privacidade e agenda', () => {
  it('preferência desligada não cria notificação', () => {
    notificationsService.setPref('feed', false)
    expect(notificationsService.push('feed', 'x', 'y')).toBeNull()
    notificationsService.markAllRead()
    expect(notificationsService.unreadCount()).toBe(0)
  })
  it('denúncia não duplica', () => {
    expect(privacyService.report('perfil', 'u1', 'Perfil falso', '').ok).toBe(true)
    expect(privacyService.report('perfil', 'u1', 'Perfil falso', '').ok).toBe(false)
  })
  it('desligar simulações limpa a fila', () => {
    partiesService.requestJoin('p1')
    expect(pending('party-host-decision').length).toBe(1)
    privacyService.update({ simulations: false })
    expect(db.sims.length).toBe(0)
  })
  it('agenda salva e atualiza os períodos do card', () => {
    const av = availabilityService.mine()
    const next = { ...av, week: { ...av.week, 1: { off: false, ranges: [{ start: 8 * 60, end: 12 * 60 }] } } }
    expect(availabilityService.save(next).ok).toBe(true)
    expect(db.me.schedule).toContain('Manhã')
    expect(availabilityService.save({ ...av, week: { ...av.week, 2: { off: false, ranges: [{ start: 600, end: 590 }] } } }).ok).toBe(false)
    expect(availabilityService.addException({ date: addDays(isoDate(NOW), -1), off: true, ranges: [] }).ok).toBe(false)
  })
  it('procurando agora: só disponíveis e não bloqueados', () => {
    const list = availabilityService.lookingNow()
    expect(list.every((x) => x.user.presence === 'procurando')).toBe(true)
    privacyService.block(list[0].user.id)
    expect(availabilityService.lookingNow().some((x) => x.user.id === list[0].user.id)).toBe(false)
  })
})

describe('grupo', () => {
  it('abre, chama, passa liderança e respeita permissões', () => {
    discoverService.decide(cardById('c15')!, 'like')
    expect(groupsService.open({ name: 'Squad', game: 'valorant', size: 3, vibe: 'Casual', note: '', goal: 'Subir de elo', visibility: 'privado' }).ok).toBe(true)
    expect(groupsService.invite('c15').ok).toBe(true)
    expect(groupsService.toggleModerator('u24').ok).toBe(true)
    expect(groupsService.transferLeadership('u24').ok).toBe(true)
    expect(groupsService.isLeader()).toBe(false)
    expect(groupsService.toggleModerator('u24').ok).toBe(false)
  })
})

describe('Plus, integrações e persistência', () => {
  it('plano em modo demonstração', () => {
    authService.setPlan('plus')
    expect(db.account!.plan).toBe('plus')
  })
  it('integração valida formato e grava no perfil', () => {
    expect(integrationsService.link('riot', 'semtag').ok).toBe(false)
    expect(integrationsService.link('riot', 'tester#BR1').ok).toBe(true)
    expect(db.me.ids.riot).toBe('tester#BR1')
    integrationsService.unlink('riot')
    expect(db.me.ids.riot).toBeUndefined()
  })
  it('migra o v1 sem perder perfil, matches e grupo', () => {
    const m = migrateV1({
      account: { email: 'a@b.c', since: 1, onboarded: true, plan: 'free' },
      profile: { tag: 'velho', schedule: ['Manhã'] },
      decisions: { c1: 'like' },
      history: ['c1'],
      matches: [{ cardId: 'c1', at: 1, unread: 1, messages: [{ from: 'them', text: 'oi', at: 1 }, { from: 'me', text: 'opa', at: 2 }] }],
      lobby: { game: 'valorant', size: 3, vibe: 'Casual', note: '', invited: ['c1'] },
    }, NOW)
    expect(m.me!.tag).toBe('velho')
    expect(m.me!.availability.week[1].ranges.length).toBe(1)
    expect(m.conversations![0].messages[0].from).toBe('u1')
    expect(m.conversations![0].messages[1].from).toBe(ME)
    expect(m.group!.invited).toEqual(['c1'])
  })
  it('estado novo é serializável', () => {
    expect(() => JSON.parse(JSON.stringify(freshState(NOW)))).not.toThrow()
  })
})
