/** Conquistas do app, calculadas com a atividade local real (não são dados inventados). */
export interface ActivityStats {
  matches: number
  conversations: number
  partiesPlayed: number
  partiesHosted: number
  communities: number
  communitiesOwned: number
  teams: number
  posts: number
  reviewsGiven: number
}

const RULES: { id: string; title: string; text: string; done: (s: ActivityStats) => boolean }[] = [
  { id: 'match1', title: 'Primeiro match', text: 'Deu match com alguém.', done: (s) => s.matches >= 1 },
  { id: 'match5', title: 'Popular', text: '5 matches.', done: (s) => s.matches >= 5 },
  { id: 'chat', title: 'Quebra-gelo', text: 'Puxou assunto numa conversa.', done: (s) => s.conversations >= 1 },
  { id: 'party', title: 'Primeira partida', text: 'Jogou uma partida organizada.', done: (s) => s.partiesPlayed >= 1 },
  { id: 'host', title: 'Anfitrião', text: 'Criou uma partida.', done: (s) => s.partiesHosted >= 1 },
  { id: 'community', title: 'Da comunidade', text: 'Entrou numa comunidade.', done: (s) => s.communities >= 1 },
  { id: 'founder', title: 'Fundador', text: 'Criou uma comunidade.', done: (s) => s.communitiesOwned >= 1 },
  { id: 'team', title: 'Tem time', text: 'Faz parte de um time.', done: (s) => s.teams >= 1 },
  { id: 'post', title: 'No feed', text: 'Fez a primeira publicação.', done: (s) => s.posts >= 1 },
  { id: 'review', title: 'Justo', text: 'Avaliou um parceiro.', done: (s) => s.reviewsGiven >= 1 },
]

export function achievements(s: ActivityStats) {
  return RULES.map(({ id, title, text, done }) => ({ id, title, text, unlocked: done(s) }))
}
