/**
 * Mundo de demonstração: partidas, comunidades, times, feed, avaliações e notificações.
 * Datas são relativas ao momento do seed, então tudo parece "atual" sempre que os dados são restaurados.
 */
import { addDays, isoDate } from '@/domain/time'
import {
  ME,
  type AppNotification, type Community, type Party, type Post, type Review, type ReviewCategory, type Team,
} from '@/domain/types'

const H = 3_600_000
const D = 24 * H

export interface WorldSeed {
  parties: Party[]
  communities: Community[]
  teams: Team[]
  posts: Post[]
  reviews: Review[]
  notifications: AppNotification[]
}

export function createWorld(now = Date.now()): WorldSeed {
  const today = isoDate(now)
  const day = (n: number) => addDays(today, n)
  /** Data e hora daqui a `h` horas, arredondadas pra meia hora. */
  const soon = (h: number) => {
    const t = new Date(now + h * H)
    t.setMinutes(t.getMinutes() < 30 ? 30 : 60, 0, 0)
    return { date: isoDate(t), time: `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` }
  }

  const party = (x: Partial<Party> & Pick<Party, 'id' | 'hostId' | 'game' | 'mode' | 'title' | 'size' | 'date' | 'time'>): Party => ({
    description: '',
    platform: 'Qualquer',
    mic: 'opcional',
    durationMin: 120,
    visibility: 'publica',
    status: 'aberta',
    participants: [x.hostId],
    requests: [],
    invites: [],
    declined: [],
    createdAt: now - 2 * D,
    demo: true,
    ...x,
  })

  const parties: Party[] = [
    party({ id: 'p1', hostId: 'u1', game: 'valorant', mode: 'Competitivo', title: 'Ranked de hoje à noite', description: 'Comp tranquilo, call em português. Falta gente pra fechar o time.', size: 5, rankMin: 'Ouro', rankMax: 'Diamante', platform: 'PC', mic: 'obrigatorio', ...soon(3), participants: ['u1', 'u16'] }),
    party({ id: 'p2', hostId: 'u17', game: 'cs2', mode: 'Faceit', title: 'Treino Faceit da Base Secreta', description: 'Treino aberto pra conhecer AWPs pro time.', size: 5, rankMin: 'AK', platform: 'PC', mic: 'obrigatorio', date: day(1), time: '20:00', durationMin: 150, participants: ['u17', 'u18', 'u19', 'u20'], teamId: 't1' }),
    party({ id: 'p3', hostId: 'u6', game: 'fortnite', mode: 'Zero Build', title: 'Zero build sem estresse', description: 'Só diversão. Pode chegar de qualquer plataforma.', size: 4, ...soon(5), durationMin: 90, participants: ['u6', 'u7'] }),
    party({ id: 'p4', hostId: 'u21', game: 'lol', mode: 'Clash', title: 'Clash de domingo: falta jungle e top', description: 'Time com mid, ADC e suporte. Chega com campeão confortável.', size: 5, rankMin: 'Platina', rankMax: 'Mestre', platform: 'PC', mic: 'obrigatorio', date: day(4), time: '16:00', durationMin: 180, participants: ['u21', 'u26'] }),
    party({ id: 'p5', hostId: 'u13', game: 'warzone', mode: 'Ressurgência', title: 'Ressurgência de sexta', description: 'Três amigos do trampo, falta o quarto.', size: 4, platform: 'PlayStation', date: day(2), time: '22:00', participants: ['u13', 'u14', 'u15'] }),
    party({ id: 'p6', hostId: 'u12', game: 'rocket', mode: 'Ranqueada 2v2', title: '2v2 pra treinar aéreo', description: 'Uma hora de ranked, paciência é obrigatória.', size: 2, rankMin: 'Ouro', rankMax: 'Campeão', date: day(1), time: '15:00', durationMin: 60 }),
    party({ id: 'p7', hostId: 'u2', game: 'valorant', mode: 'Premier', title: 'Premier: falta controlador', description: 'Partida de Premier do time. Te chamamos pela compatibilidade.', size: 5, rankMin: 'Platina', rankMax: 'Imortal', platform: 'PC', mic: 'obrigatorio', visibility: 'privada', date: day(3), time: '21:30', participants: ['u2', 'u3', 'u4'], invites: [ME] }),
    party({ id: 'p8', hostId: 'u23', game: 'apex', mode: 'Ranqueada', title: 'Ranked Apex: rumo ao Mestre', description: 'Jogo pela zona. Quero squad que rotacione cedo.', size: 3, rankMin: 'Ouro', mic: 'obrigatorio', date: day(2), time: '19:00', participants: ['u23'], invites: [ME] }),
    party({ id: 'p9', hostId: 'u9', game: 'apex', mode: 'Trios', title: 'Trios agora', size: 3, platform: 'Xbox', ...soon(-0.5), status: 'em-andamento', participants: ['u9', 'u10', 'u30'] }),
    party({ id: 'p10', hostId: 'u11', game: 'r6', mode: 'Ranqueada', title: 'Stack de madrugada', size: 5, date: day(-2), time: '01:00', status: 'finalizada', participants: ['u11', ME, 'u27'] }),
    party({ id: 'p11', hostId: 'u1', game: 'valorant', mode: 'Sem classificação', title: 'Duo de domingo', size: 2, date: day(-5), time: '20:00', status: 'finalizada', participants: ['u1', ME] }),
    party({ id: 'p12', hostId: 'u5', game: 'cs2', mode: 'Wingman', title: 'Wingman de treino', size: 2, date: day(-1), time: '19:00', status: 'cancelada', participants: ['u5', ME] }),
    party({ id: 'p13', hostId: 'u29', game: 'valorant', mode: 'Personalizada', title: 'Noite da comunidade: 5v5', description: 'Personalizada da Valorant Brasil. Times sorteados na hora.', size: 10, date: day(5), time: '21:00', participants: ['u29', 'u24', 'u1', 'u16'], communityId: 'cm1' }),
  ]

  const ev = (id: string, title: string, description: string, d: number, time: string, createdBy: string, going: string[], game?: string) => ({ id, title, description, date: day(d), time, createdBy, going, game })
  const community = (x: Partial<Community> & Pick<Community, 'id' | 'name' | 'description' | 'emoji' | 'cover' | 'ownerId' | 'members'>): Community => ({
    categories: [],
    visibility: 'publica',
    admins: [x.ownerId],
    moderators: [],
    requests: [],
    invites: [],
    events: [],
    rules: 'Respeito acima de tudo. Sem spam, sem ofensa, sem trapaça.',
    createdAt: now - 60 * D,
    demo: true,
    ...x,
  })

  const communities: Community[] = [
    community({ id: 'cm1', name: 'Valorant Brasil', description: 'A maior roda de Valorant do FinDuo. Duo, time, dicas de agente e a Noite da comunidade toda semana.', emoji: '🎯', cover: 'violeta', game: 'valorant', categories: ['FPS', 'Competitivo'], ownerId: 'u29', moderators: ['u1'], members: ['u29', 'u1', 'u16', 'u24', 'u2', 'u3', ME], events: [ev('e1', 'Noite da comunidade 5v5', 'Personalizada com times sorteados.', 5, '21:00', 'u29', ['u29', 'u24', 'u1'], 'valorant'), ev('e2', 'Torneio relâmpago', 'Chaves de 4 times, melhor de 1.', 9, '19:00', 'u29', ['u29', 'u2'], 'valorant')] }),
    community({ id: 'cm2', name: 'CS2 Competitivo', description: 'Mix, Faceit e campeonato amador. Pra quem leva o CS a sério.', emoji: '🔫', cover: 'laranja', game: 'cs2', categories: ['FPS', 'Competitivo', 'Campeonatos'], ownerId: 'u17', moderators: ['u5'], members: ['u17', 'u5', 'u18', 'u19', 'u20', 'u25'], events: [ev('e3', 'Mix de terça', 'Mix 5v5 com quem aparecer.', 1, '20:30', 'u17', ['u17', 'u25'], 'cs2')] }),
    community({ id: 'cm3', name: 'Fortnite Casual', description: 'Zero build, criativo e muita risada. Ninguém aqui liga pra K/D.', emoji: '🪂', cover: 'azul', game: 'fortnite', categories: ['Battle royale', 'Casual'], ownerId: 'u6', members: ['u6', 'u7', 'u22', 'u28'], events: [ev('e4', 'Zero build do fim de semana', 'Squads misturados.', 4, '15:00', 'u6', ['u6', 'u28'], 'fortnite')] }),
    community({ id: 'cm4', name: 'Jogadores de madrugada', description: 'Pra quem só consegue jogar depois da meia-noite. Qualquer jogo, zero julgamento.', emoji: '🌙', cover: 'noite', categories: ['Horário', 'Vários jogos'], ownerId: 'u11', moderators: ['u21'], members: ['u11', 'u21', 'u1', 'u29', 'u26'], events: [ev('e5', 'Corujão de sexta', 'Cada um traz o jogo que quiser.', 3, '01:00', 'u11', ['u11', 'u21'])] }),
    community({ id: 'cm5', name: 'RPG e aventuras', description: 'Mesa online, campanhas longas e jogos de aventura. Comunidade fechada pra manter a mesa unida.', emoji: '🐉', cover: 'verde', categories: ['RPG', 'Casual', 'Vários jogos'], visibility: 'privada', ownerId: 'u30', members: ['u30', 'u28', 'u12'], invites: [ME], rules: 'Combine antes de faltar a sessão. Spoiler só com aviso.' }),
    community({ id: 'cm6', name: 'Bot Lane Academy', description: 'Duo de bot lane no LoL: ADCs e suportes treinando juntos.', emoji: '🏹', cover: 'rosa', game: 'lol', categories: ['MOBA', 'Aprendendo'], visibility: 'privada', ownerId: 'u8', members: ['u8', 'u26', 'u21'] }),
  ]

  const match = (id: string, d: number, opponent: string, result: 'vitoria' | 'derrota' | 'empate', score: string, event?: string) => ({ id, date: day(d), opponent, result, score, event, demo: true })
  const teams: Team[] = [
    {
      id: 't1', name: 'Base Secreta', tag: 'BASE', emoji: '🛡️', color: '#f59e0b', game: 'cs2', demo: true, createdAt: now - 120 * D,
      description: 'Time amador de CS2 de São Paulo. Treino terça e quinta, campeonato no fim do mês.',
      captainId: 'u17', admins: ['u17'],
      members: [{ userId: 'u17', position: 'IGL' }, { userId: 'u18', position: 'Entry' }, { userId: 'u19', position: 'Suporte' }, { userId: 'u20', position: 'Lurker' }],
      requirements: { rankMin: 'Xerife', mic: true, text: 'Disponível terça e quinta às 20h.' },
      history: [match('m1', -6, 'Pato Loco', 'vitoria', '13-9', 'Liga Amadora SP'), match('m2', -13, 'Os Primos', 'derrota', '11-13', 'Liga Amadora SP'), match('m3', -20, 'Fúria da Vila', 'vitoria', '13-4')],
      vacancies: [{ id: 'v1', role: 'AWP', rankMin: 'Águia', description: 'Time procurando AWP Águia+ pro campeonato amador do fim do mês.', open: true, featured: true, createdAt: now - 1 * D }],
    },
    {
      id: 't2', name: 'Os Sem Ult', tag: 'OSU', emoji: '⚡', color: '#8b5cf6', game: 'valorant', demo: true, createdAt: now - 90 * D,
      description: 'Premier toda quarta e domingo. Call no Discord, sem tilt.',
      captainId: 'u2', admins: ['u2', 'u3'],
      members: [{ userId: 'u2', position: 'Duelista' }, { userId: 'u3', position: 'Iniciador' }, { userId: 'u4', position: 'Sentinela' }],
      requirements: { rankMin: 'Platina', mic: true, text: 'Premier quarta e domingo às 21h30.' },
      history: [match('m4', -3, 'Spike Boys', 'vitoria', '13-11', 'Premier'), match('m5', -10, 'Smoke Gang', 'derrota', '7-13', 'Premier')],
      vacancies: [
        { id: 'v2', role: 'Controlador', rankMin: 'Platina', description: 'Time procurando Controlador Platina+ pro Premier.', open: true, createdAt: now - 2 * D },
        { id: 'v3', role: 'Iniciador', rankMin: 'Diamante', description: 'Flex de iniciador Diamante+ pra rodar com o time.', open: true, createdAt: now - 5 * D },
      ],
    },
    {
      id: 't3', name: 'Clash dos Crias', tag: 'CDC', emoji: '🏆', color: '#22c55e', game: 'lol', demo: true, createdAt: now - 30 * D,
      description: 'Montando time pra Clash e campeonatos amadores de LoL.',
      captainId: 'u21', admins: ['u21'],
      members: [{ userId: 'u21', position: 'Mid' }, { userId: 'u26', position: 'ADC' }, { userId: 'u8', position: 'Suporte' }],
      requirements: { rankMin: 'Platina', mic: false, text: 'Clash aos domingos.' },
      history: [match('m6', -7, 'Barão FC', 'vitoria', '2-0', 'Clash')],
      vacancies: [
        { id: 'v4', role: 'Jungle', rankMin: 'Platina', description: 'Jungle Platina+ que saiba controlar objetivo.', open: true, createdAt: now - 1 * D },
        { id: 'v5', role: 'Top', rankMin: 'Esmeralda', description: 'Top Esmeralda+ pra completar o time do Clash.', open: true, createdAt: now - 3 * D },
      ],
    },
    {
      id: 't4', name: 'Pinguins de Kings', tag: 'PDK', emoji: '🐧', color: '#38bdf8', game: 'apex', demo: true, createdAt: now - 45 * D,
      description: 'Trio de ranked no Kings Canyon. Jogamos pela zona.',
      captainId: 'u9', admins: ['u9'],
      members: [{ userId: 'u9', position: 'Reconhecimento' }, { userId: 'u10', position: 'Assalto' }],
      requirements: { rankMin: 'Ouro', mic: true, text: 'Ranked à noite e no fim de semana.' },
      history: [],
      vacancies: [{ id: 'v6', role: 'Suporte', rankMin: 'Ouro', description: 'Lifeline ou Wattson Ouro+ pra fechar o trio.', open: true, createdAt: now - 4 * D }],
    },
  ]

  const post = (x: Partial<Post> & Pick<Post, 'id' | 'authorId' | 'kind' | 'text'>, hoursAgo: number): Post => ({
    likes: [], saves: [], comments: [], shares: 0, demo: true, ...x, at: now - hoursAgo * H,
  })
  const c = (id: string, authorId: string, text: string, hoursAgo: number) => ({ id, authorId, text, at: now - hoursAgo * H })

  const posts: Post[] = [
    post({ id: 'f1', authorId: 'u20', kind: 'jogada', game: 'cs2', text: 'Clutch 1v3 no B da Mirage. Minha mão tava tremendo.', demoVisual: { label: 'Clipe · 0:31', tone: 'laranja' }, likes: ['u17', 'u18', 'u5', 'u25'], comments: [c('k1', 'u17', 'Absurdo esse último tiro.', 1.5), c('k2', 'u5', 'Round de eco ainda kkkk', 1)], shares: 2 }, 2),
    post({ id: 'f2', authorId: 'u24', kind: 'procurando', game: 'valorant', text: 'Procuro duo Ouro/Platina pra jogar hoje depois das 20h. Tenho mic, sem tilt.', likes: ['u16'], comments: [c('k3', 'u16', 'Te chamei no FinDuo!', 0.5)] }, 0.7),
    post({ id: 'f3', authorId: 'u6', kind: 'engracado', game: 'fortnite', text: 'A gente caiu no mesmo lugar que 4 squads. Sobrevivemos 12 segundos.', demoVisual: { label: 'Print', tone: 'azul' }, likes: ['u7', 'u28', 'u22'], comments: [c('k4', 'u28', '12 segundos é recorde de vocês', 4)] }, 5),
    post({ id: 'f4', authorId: 'u21', kind: 'partida', game: 'lol', text: 'Clash domingo! Falta jungle e top, Platina+. Bora levar o troféu.', partyId: 'p4', likes: ['u26', 'u8'] }, 26),
    post({ id: 'f5', authorId: 'u29', kind: 'conquista', game: 'valorant', text: 'Finalmente Imortal 2 depois de 3 meses travado em Ascendente.', demoVisual: { label: 'Conquista', tone: 'ouro' }, communityId: 'cm1', likes: ['u1', 'u2', 'u3', 'u24', 'u16'], comments: [c('k5', 'u1', 'Merecido demais!', 20)], shares: 1 }, 22),
    post({ id: 'f6', authorId: 'u11', kind: 'print', game: 'r6', text: 'Setup da madrugada pronto. Quem cola no stack de hoje?', demoVisual: { label: 'Print', tone: 'noite' }, communityId: 'cm4', likes: ['u21', 'u29'] }, 8),
    post({ id: 'f7', authorId: 'u12', kind: 'jogada', game: 'rocket', text: 'Primeiro ceiling shot que sai em ranked!!!', demoVisual: { label: 'Clipe · 0:12', tone: 'verde' }, likes: ['u31', 'u30'] }, 72),
    post({ id: 'f8', authorId: 'u1', kind: 'clipe', game: 'valorant', text: 'Smoke de one-way na Ascent que ninguém espera. Salva aí.', demoVisual: { label: 'Clipe · 0:24', tone: 'violeta' }, communityId: 'cm1', likes: ['u29', 'u24', 'u16'], comments: [c('k6', 'u24', 'Vou roubar essa', 5)], shares: 3 }, 6),
    post({ id: 'f9', authorId: 'u17', kind: 'procurando', game: 'cs2', text: 'Base Secreta procura AWP Águia+ pro campeonato amador. Vaga aberta na página do time.', likes: ['u18', 'u19', 'u20'] }, 24),
    post({ id: 'f10', authorId: 'u28', kind: 'engracado', game: 'fortnite', text: 'Construí uma escada pro nada e caí da ilha. Bom dia.', likes: ['u6', 'u7'] }, 12),
    post({ id: 'f11', authorId: 'u23', kind: 'conquista', game: 'apex', text: 'Voltei pro Diamante. Agora é Mestre ou nada.', demoVisual: { label: 'Conquista', tone: 'rosa' }, likes: ['u9', 'u30'] }, 48),
    post({ id: 'f12', authorId: 'u30', kind: 'imagem', game: 'apex', text: 'Aprendendo Lifeline com uma galera muito paciente. Valeu, FinDuo!', demoVisual: { label: 'Imagem', tone: 'verde' }, likes: ['u12', 'u28'] }, 40),
  ]

  const rv = (id: string, fromId: string, toId: string, s: [number, number, number, number, number], comment: string, daysAgo: number, label: string, ref = 'demo'): Review => ({
    id, fromId, toId, comment, at: now - daysAgo * D, demo: true,
    experience: { kind: 'partida', ref, label, at: now - daysAgo * D },
    scores: Object.fromEntries((['comunicacao', 'equipe', 'respeito', 'compromisso', 'comportamento'] as ReviewCategory[]).map((k, i) => [k, s[i]])) as Record<ReviewCategory, number>,
  })
  const reviews: Review[] = [
    rv('r1', 'u16', 'u1', [5, 5, 5, 5, 5], 'Smoke perfeita e call tranquila.', 3, 'Ranked de Valorant'),
    rv('r2', 'u24', 'u1', [5, 4, 5, 5, 5], 'Duo muito paciente.', 6, 'Duo de Valorant'),
    rv('r3', 'u29', 'u1', [4, 5, 5, 5, 4], '', 9, 'Noite da comunidade'),
    rv('r4', 'u2', 'u1', [5, 5, 5, 4, 5], 'Joga pelo time.', 12, 'Premier'),
    rv('r5', 'u21', 'u11', [5, 5, 4, 5, 5], 'Callout curto e certo.', 4, 'Stack de R6'),
    rv('r6', 'u27', 'u11', [5, 4, 5, 5, 5], 'Organizou tudo direitinho.', 2, 'Stack de madrugada'),
    rv('r7', 'u29', 'u11', [4, 5, 5, 5, 4], '', 15, 'Corujão'),
    rv('r8', 'u18', 'u17', [5, 5, 5, 5, 5], 'Melhor IGL que já tive.', 5, 'Treino Faceit'),
    rv('r9', 'u25', 'u17', [5, 5, 4, 5, 5], 'Explica a estratégia antes do round.', 8, 'Mix de terça'),
    rv('r10', 'u5', 'u17', [4, 5, 5, 4, 5], '', 20, 'Faceit'),
    rv('r11', 'u26', 'u21', [4, 5, 4, 5, 4], 'Tryhard mas respeita todo mundo.', 3, 'Clash'),
    rv('r12', 'u8', 'u21', [5, 4, 4, 5, 4], '', 10, 'Ranked Flex'),
    rv('r13', 'u11', 'u21', [3, 4, 3, 4, 3], '', 18, 'Corujão'),
    rv('r14', 'u1', 'u24', [5, 5, 5, 4, 5], 'Muito gente boa, comunicação ótima.', 6, 'Duo de Valorant'),
    rv('r15', 'u16', 'u24', [5, 5, 5, 5, 5], '', 11, 'Ranked de Valorant'),
    rv('r16', 'u29', 'u24', [5, 4, 5, 4, 5], 'Sempre topa uma.', 14, 'Noite da comunidade'),
    rv('r17', 'u26', 'u8', [2, 2, 3, 2, 2], 'Sumiu no meio da partida e não voltou.', 7, 'Ranked'),
    rv('r18', 'u21', 'u8', [4, 5, 5, 4, 5], 'Suporte de engage bom demais.', 9, 'Clash'),
    rv('r19', 'u30', 'u8', [4, 4, 5, 5, 4], '', 16, 'Ranked Flex'),
    /* recebidas por você, coerentes com as partidas finalizadas p10 e p11 */
    rv('r20', 'u1', ME, [5, 5, 5, 5, 5], 'Duo bom, aparece no horário.', 5, 'Duo de domingo', 'p11'),
    rv('r21', 'u11', ME, [4, 5, 5, 5, 4], 'Jogou pelo time a noite toda.', 2, 'Stack de madrugada', 'p10'),
    rv('r22', 'u27', ME, [4, 4, 5, 5, 5], '', 2, 'Stack de madrugada', 'p10'),
  ]

  const n = (id: string, category: AppNotification['category'], title: string, body: string, hoursAgo: number, link?: string, actorId?: string): AppNotification => ({
    id, category, title, body, at: now - hoursAgo * H, read: false, link, actorId, demo: true,
  })
  const notifications: AppNotification[] = [
    n('n1', 'partidas', 'Convite pra partida', 'kaiozin te chamou pra "Premier: falta controlador".', 1, '/partidas/p7', 'u2'),
    n('n2', 'partidas', 'Convite pra partida', 'bigode te chamou pra "Ranked Apex: rumo ao Mestre".', 3, '/partidas/p8', 'u23'),
    n('n3', 'comunidades', 'Convite pra comunidade', 'aurora te convidou pra RPG e aventuras.', 6, '/comunidades/cm5', 'u30'),
    n('n4', 'feed', 'Novo post em Valorant Brasil', 'kenji compartilhou uma conquista.', 20, '/feed/f5', 'u29'),
    n('n5', 'times', 'Vaga aberta', 'Base Secreta procura AWP Águia+.', 24, '/times/t1', 'u17'),
  ]

  return { parties, communities, teams, posts, reviews, notifications }
}

/** Mensagens que os jogadores de demonstração mandam. Escolhidas por hash, não por sorteio. */
export const OPENERS = [
  'Deu match! Bora uma hoje?',
  'Opa, curti teu perfil. Que horas você costuma jogar?',
  'Salve! Tem Discord?',
  'Bora fechar um duo fixo?',
]
export const REPLIES = [
  'Fechou. Te mando convite quando eu logar.',
  'Hoje depois das 21h eu tô on.',
  'Pode ser! Qual teu nick lá no jogo?',
  'Boa, chama no Discord que a gente marca.',
  'Tô dentro. Sem tilt, hein.',
]
export const GROUP_REPLIES = [
  'Tô on daqui a pouco.',
  'Fechado, chego às 21h.',
  'Alguém já pegou controlador?',
  'Bora aquecer no DM antes?',
]
export const POST_COMMENTS = ['Brabo demais!', 'Kkkkk melhor post do dia', 'Salvei aqui.', 'Bora jogar junto qualquer dia.', 'Que jogada!']
