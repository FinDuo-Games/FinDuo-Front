/** O que é grátis e o que é Plus. Preço só demonstrativo: nenhum pagamento existe nesta etapa. */
import type { Plan } from '@/domain/types'

export const PLUS_PRICE = 'R$ 14,90'

export const PLAN_LIMITS: Record<Plan, { games: number; communities: number; teams: number }> = {
  free: { games: 3, communities: 1, teams: 1 },
  plus: { games: Infinity, communities: 5, teams: 3 },
}

export type PlusFeature =
  | 'games'
  | 'advancedFilters'
  | 'cardHistory'
  | 'undo'
  | 'compatStats'
  | 'profileCustom'
  | 'communityPro'
  | 'teamPro'
  | 'groupPriority'
  | 'noAds'

/** Free plan: one ad card in the deck after every AD_EVERY swipes. */
export const AD_EVERY = 10

/** True when the swipe that just happened should be followed by an ad card. */
export const showsAdAfter = (plan: Plan, swipes: number) => plan === 'free' && swipes > 0 && swipes % AD_EVERY === 0

export const PLUS_FEATURES: { id: PlusFeature; title: string; text: string }[] = [
  { id: 'noAds', title: 'Sem anúncios', text: `Swipe sem pausa (no grátis aparece um anúncio a cada ${AD_EVERY} perfis).` },
  { id: 'games', title: 'Jogos ilimitados', text: 'Coloque quantos jogos quiser no perfil (no grátis são 3).' },
  { id: 'advancedFilters', title: 'Filtros avançados', text: 'Elo, função, horário, objetivo, estilo e quem está on agora.' },
  { id: 'cardHistory', title: 'Histórico de cards', text: 'Reveja quem passou pelo deck e volte o último perfil.' },
  { id: 'compatStats', title: 'Estatísticas de compatibilidade', text: 'Veja a nota de cada fator, não só os motivos principais.' },
  { id: 'profileCustom', title: 'Perfil personalizado', text: 'Escolha a cor de destaque do seu perfil.' },
  { id: 'communityPro', title: 'Comunidades avançadas', text: 'Crie até 5 comunidades e use capa com foto.' },
  { id: 'teamPro', title: 'Times extras', text: 'Até 3 times, logo com foto e vagas em destaque.' },
  { id: 'groupPriority', title: 'Prioridade nos grupos', text: 'Seu pedido pra entrar aparece primeiro.' },
]

/** Continua grátis pra todo mundo. */
export const FREE_FOREVER = [
  'Matches e chat',
  'Ver quem curtiu você',
  'Criar grupos',
  'Participar de partidas',
  'Comunidades públicas',
  'Perfil básico',
  'Ferramentas de segurança',
]

export const canUse = (plan: Plan, _feature: PlusFeature) => plan === 'plus'
