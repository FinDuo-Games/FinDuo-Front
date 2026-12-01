import type { GroupSize, Platform, Schedule, Vibe } from '@/domain/games'

/** Um jogador na fila ou dentro de um grupo. Tudo aqui é mock até existir back-end. */
export interface Player {
  id: string
  tag: string
  rank: string
  role: string
  /** Foto de perfil. Mock: retratos de exemplo até existir upload no back-end. */
  photo: string
}

/** Um card do deck: um jogador sozinho procurando grupo, ou um grupo com vagas abertas. */
export interface Card {
  id: string
  kind: 'player' | 'group'
  name: string
  game: string
  size: GroupSize
  members: Player[]
  rank: string
  roles: string[]
  wants: string[]
  vibe: Vibe
  platform: Platform
  mic: boolean
  region: string
  schedule: Schedule[]
  bio: string
  /** Mock: se do outro lado também curtiram você. */
  likesYou: boolean
}

const photoFor = (id: string) => `https://i.pravatar.cc/640?img=${((Number(id.replace(/\D/g, '')) * 7) % 70) + 1}`
const p = (id: string, tag: string, rank: string, role: string): Player => ({ id, tag, rank, role, photo: photoFor(id) })

export const CARDS: Card[] = [
  {
    id: 'c1', kind: 'player', name: 'nyx.wav', game: 'valorant', size: 2,
    members: [p('u1', 'nyx.wav', 'Diamante', 'Controlador')],
    rank: 'Diamante', roles: ['Controlador'], wants: ['Duelista'], vibe: 'Competitivo', platform: 'PC',
    mic: true, region: 'São Paulo', schedule: ['Noite', 'Madrugada'],
    bio: 'Smoko bem e falo pouco. Quero um duelista que entre no site sem pedir flash 3 vezes.', likesYou: true,
  },
  {
    id: 'c2', kind: 'group', name: 'Os Sem Ult', game: 'valorant', size: 5,
    members: [p('u2', 'kaiozin', 'Ascendente', 'Duelista'), p('u3', 'brisa', 'Diamante', 'Iniciador'), p('u4', 'tchelo', 'Diamante', 'Sentinela')],
    rank: 'Diamante', roles: ['Duelista', 'Iniciador', 'Sentinela'], wants: ['Controlador', 'Iniciador'], vibe: 'Tryhard', platform: 'PC',
    mic: true, region: 'Rio de Janeiro', schedule: ['Noite'],
    bio: 'Premier toda quarta e domingo. Falta controlador e um flex. Call no Discord, sem tilt.', likesYou: true,
  },
  {
    id: 'c3', kind: 'player', name: 'lu_frag', game: 'cs2', size: 5,
    members: [p('u5', 'lu_frag', 'Supremo', 'AWP')],
    rank: 'Supremo', roles: ['AWP'], wants: ['IGL', 'Entry'], vibe: 'Competitivo', platform: 'PC',
    mic: true, region: 'Curitiba', schedule: ['Noite', 'Fim de semana'],
    bio: 'AWP há 6 anos. Procuro time fixo pra Faceit, de preferência com IGL que saiba fazer meio.', likesYou: false,
  },
  {
    id: 'c4', kind: 'group', name: 'Tropa do Drop', game: 'fortnite', size: 4,
    members: [p('u6', 'mari.exe', 'Elite', 'Construtor'), p('u7', 'dudu77', 'Diamante', 'Fragger')],
    rank: 'Elite', roles: ['Construtor', 'Fragger'], wants: ['Suporte', 'Fragger'], vibe: 'Casual', platform: 'PlayStation',
    mic: true, region: 'Belo Horizonte', schedule: ['Tarde', 'Noite'],
    bio: 'Squad de zero build e build, tanto faz. A gente ri mais do que ganha, mas ganha.', likesYou: true,
  },
  {
    id: 'c5', kind: 'player', name: 'Raposa', game: 'lol', size: 2,
    members: [p('u8', 'Raposa', 'Esmeralda', 'Suporte')],
    rank: 'Esmeralda', roles: ['Suporte'], wants: ['ADC'], vibe: 'Competitivo', platform: 'PC',
    mic: false, region: 'Porto Alegre', schedule: ['Noite'],
    bio: 'Main Nautilus e Rell. Duo de bot lane pra subir pra Diamante. Prefiro chat, sem voz.', likesYou: true,
  },
  {
    id: 'c6', kind: 'group', name: 'Pinguins de Kings', game: 'apex', size: 3,
    members: [p('u9', 'gelo', 'Platina', 'Reconhecimento'), p('u10', 'penha', 'Platina', 'Assalto')],
    rank: 'Platina', roles: ['Reconhecimento', 'Assalto'], wants: ['Suporte', 'Controle'], vibe: 'Competitivo', platform: 'Xbox',
    mic: true, region: 'Recife', schedule: ['Noite', 'Fim de semana'],
    bio: 'Falta o terceiro pra ranqueada. Se você joga de Lifeline ou Wattson, chega mais.', likesYou: false,
  },
  {
    id: 'c7', kind: 'player', name: 'docinho_r6', game: 'r6', size: 5,
    members: [p('u11', 'docinho_r6', 'Esmeralda', 'Âncora')],
    rank: 'Esmeralda', roles: ['Âncora'], wants: ['Entry', 'Roamer'], vibe: 'Tryhard', platform: 'PC',
    mic: true, region: 'Brasília', schedule: ['Madrugada'],
    bio: 'Jogo de Jäger e Mira. Quero stack de madrugada, gente que fala callout curto.', likesYou: true,
  },
  {
    id: 'c8', kind: 'player', name: 'bola_quadrada', game: 'rocket', size: 2,
    members: [p('u12', 'bola_quadrada', 'Campeão', 'Rotação')],
    rank: 'Campeão', roles: ['Rotação'], wants: ['Ataque'], vibe: 'Aprendendo', platform: 'Switch',
    mic: false, region: 'Fortaleza', schedule: ['Tarde'],
    bio: 'Treinando aéreo. Procuro duo paciente pra 2v2, tipo uma hora por dia.', likesYou: true,
  },
  {
    id: 'c9', kind: 'group', name: 'Resgate Garantido', game: 'warzone', size: 4,
    members: [p('u13', 'tio_ze', 'Ouro', 'IGL'), p('u14', 'nina', 'Platina', 'Sniper'), p('u15', 'caco', 'Ouro', 'Rusher')],
    rank: 'Platina', roles: ['IGL', 'Sniper', 'Rusher'], wants: ['Suporte'], vibe: 'Só zoeira', platform: 'PlayStation',
    mic: true, region: 'Salvador', schedule: ['Noite', 'Fim de semana'],
    bio: 'Somos três amigos de trabalho. Falta um pra fechar o quarteto de sexta à noite.', likesYou: true,
  },
  {
    id: 'c10', kind: 'player', name: 'clutchless', game: 'valorant', size: 3,
    members: [p('u16', 'clutchless', 'Platina', 'Sentinela')],
    rank: 'Platina', roles: ['Sentinela'], wants: ['Duelista', 'Iniciador'], vibe: 'Casual', platform: 'PC',
    mic: true, region: 'Campinas', schedule: ['Noite'],
    bio: 'Killjoy de coração. Procuro trio fixo pra jogar depois das 21h.', likesYou: false,
  },
  {
    id: 'c11', kind: 'group', name: 'Base Secreta', game: 'cs2', size: 5,
    members: [p('u17', 'muralha', 'Águia', 'IGL'), p('u18', 'pixo', 'Águia', 'Entry'), p('u19', 'vovo', 'Xerife', 'Suporte'), p('u20', 'tita', 'Águia', 'Lurker')],
    rank: 'Águia', roles: ['IGL', 'Entry', 'Suporte', 'Lurker'], wants: ['AWP'], vibe: 'Competitivo', platform: 'PC',
    mic: true, region: 'São Paulo', schedule: ['Noite'],
    bio: 'Time fechado menos o AWP. Treino de terça e quinta, campeonato amador no fim do mês.', likesYou: true,
  },
  {
    id: 'c12', kind: 'player', name: 'sol.mid', game: 'lol', size: 5,
    members: [p('u21', 'sol.mid', 'Diamante', 'Mid')],
    rank: 'Diamante', roles: ['Mid'], wants: ['Jungle', 'Top'], vibe: 'Tryhard', platform: 'PC',
    mic: true, region: 'Goiânia', schedule: ['Noite', 'Madrugada'],
    bio: 'Montando time pra Clash. Já tenho mid, falta o resto. Bora levar o troféu.', likesYou: true,
  },
  {
    id: 'c13', kind: 'player', name: 'kika.ff', game: 'fortnite', size: 2,
    members: [p('u22', 'kika.ff', 'Campeão', 'Construtor')],
    rank: 'Campeão', roles: ['Construtor'], wants: ['Fragger'], vibe: 'Competitivo', platform: 'PC',
    mic: true, region: 'Manaus', schedule: ['Tarde'],
    bio: 'Quero duo pra cash cup. Edito rápido, preciso de alguém que segure a mira.', likesYou: false,
  },
  {
    id: 'c14', kind: 'group', name: 'Trio Parada Dura', game: 'apex', size: 3,
    members: [p('u23', 'bigode', 'Diamante', 'Assalto')],
    rank: 'Diamante', roles: ['Assalto'], wants: ['Reconhecimento', 'Suporte'], vibe: 'Competitivo', platform: 'PC',
    mic: true, region: 'Florianópolis', schedule: ['Noite'],
    bio: 'Já fui Mestre, quero voltar. Procuro dois que joguem pela zona e não pela kill.', likesYou: true,
  },
]
