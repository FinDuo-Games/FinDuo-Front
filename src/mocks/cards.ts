import type { Card, Player } from '@/domain/types'

/** Tipos moram em `domain/types.ts`; reexportados aqui pra quem ainda importa daqui. */
export type { Card, Player }

export const photoFor = (id: string) => `https://i.pravatar.cc/640?img=${((Number(id.replace(/\D/g, '')) * 7) % 70) + 1}`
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
    bio: 'Killjoy de coração. Procuro trio fixo pra jogar depois das 21h.', likesYou: false, plus: true,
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
    bio: 'Montando time pra Clash. Já tenho mid, falta o resto. Bora levar o troféu.', likesYou: true, plus: true,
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
  {
    id: 'c15', kind: 'player', name: 'mel.gg', game: 'valorant', size: 2,
    members: [p('u24', 'mel.gg', 'Ouro', 'Duelista')],
    rank: 'Ouro', roles: ['Duelista'], wants: ['Controlador', 'Iniciador'], vibe: 'Casual', platform: 'PC',
    mic: true, region: 'Natal', schedule: ['Noite', 'Fim de semana'],
    bio: 'Jett e Reyna. Quero duo pra subir de Ouro sem drama. Tenho mic e Discord.', likesYou: true,
  },
  {
    id: 'c16', kind: 'player', name: 'zeca_awp', game: 'cs2', size: 5,
    members: [p('u25', 'zeca_awp', 'Xerife', 'Entry')],
    rank: 'Xerife', roles: ['Entry'], wants: ['AWP', 'IGL'], vibe: 'Competitivo', platform: 'PC',
    mic: true, region: 'Belém', schedule: ['Noite'],
    bio: 'Entry agressivo. Procuro time pra Premier, treino três vezes por semana.', likesYou: false,
  },
  {
    id: 'c17', kind: 'player', name: 'luna.lol', game: 'lol', size: 2,
    members: [p('u26', 'luna.lol', 'Platina', 'ADC')],
    rank: 'Platina', roles: ['ADC'], wants: ['Suporte'], vibe: 'Competitivo', platform: 'PC',
    mic: false, region: 'São Paulo', schedule: ['Noite', 'Madrugada'],
    bio: 'ADC de Jinx e Kai’Sa. Procuro suporte de engage pra duo de bot. Prefiro chat.', likesYou: true,
  },
  {
    id: 'c18', kind: 'player', name: 'trovão', game: 'r6', size: 5,
    members: [p('u27', 'trovão', 'Ouro', 'Entry')],
    rank: 'Ouro', roles: ['Entry'], wants: ['Suporte', 'Âncora'], vibe: 'Casual', platform: 'PlayStation',
    mic: true, region: 'Vitória', schedule: ['Tarde', 'Noite'],
    bio: 'Ash e Zofia. Jogo pra relaxar depois do trampo, mas gosto de estratégia.', likesYou: false,
  },
  {
    id: 'c19', kind: 'player', name: 'pipoca', game: 'fortnite', size: 4,
    members: [p('u28', 'pipoca', 'Platina', 'Fragger')],
    rank: 'Platina', roles: ['Fragger'], wants: ['Construtor', 'Suporte'], vibe: 'Só zoeira', platform: 'Xbox',
    mic: true, region: 'Rio de Janeiro', schedule: ['Fim de semana'],
    bio: 'Squad de fim de semana. Ganhar é bônus, rir é obrigatório.', likesYou: true,
  },
  {
    id: 'c20', kind: 'player', name: 'kenji', game: 'valorant', size: 5,
    members: [p('u29', 'kenji', 'Imortal', 'Iniciador')],
    rank: 'Imortal', roles: ['Iniciador'], wants: ['Duelista', 'Controlador'], vibe: 'Tryhard', platform: 'PC',
    mic: true, region: 'Curitiba', schedule: ['Noite', 'Madrugada'],
    bio: 'Sova e Fade. Organizo a Noite da comunidade Valorant Brasil. Procuro time pra campeonato.', likesYou: false, plus: true,
  },
  {
    id: 'c21', kind: 'player', name: 'aurora', game: 'apex', size: 3,
    members: [p('u30', 'aurora', 'Ouro', 'Suporte')],
    rank: 'Ouro', roles: ['Suporte'], wants: ['Assalto', 'Reconhecimento'], vibe: 'Aprendendo', platform: 'PC',
    mic: true, region: 'João Pessoa', schedule: ['Tarde', 'Fim de semana'],
    bio: 'Aprendendo Lifeline. Também curto RPG de mesa e jogos de aventura.', likesYou: true,
  },
  {
    id: 'c22', kind: 'player', name: 'bruxa.rl', game: 'rocket', size: 2,
    members: [p('u31', 'bruxa.rl', 'Diamante', 'Goleiro')],
    rank: 'Diamante', roles: ['Goleiro'], wants: ['Ataque', 'Rotação'], vibe: 'Competitivo', platform: 'PC',
    mic: false, region: 'Londrina', schedule: ['Noite'],
    bio: 'Defendo tudo. Procuro alguém que ataque e rotacione direito no 2v2.', likesYou: false,
  },
]
