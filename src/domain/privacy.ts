/** Privacidade no front. A segurança de verdade vai depender do back; aqui as regras só moldam a experiência. */
import type { Audience, PrivacySettings, UserId } from '@/domain/types'

export const DEFAULT_PRIVACY: PrivacySettings = {
  invites: 'todos',
  messages: 'todos',
  profile: 'publico',
  showPresence: true,
  simulations: true,
}

export const AUDIENCE_LABEL: Record<Audience, string> = {
  todos: 'Qualquer jogador',
  matches: 'Só meus matches',
  ninguem: 'Ninguém',
}

/** A configuração deixa essa pessoa chegar até você? */
export function audienceAllows(aud: Audience, isMatch: boolean): boolean {
  return aud === 'todos' || (aud === 'matches' && isMatch)
}

export const anyBlocked = (blocked: readonly UserId[], ids: readonly UserId[]) => ids.some((id) => blocked.includes(id))

export const REPORT_REASONS = [
  'Assédio ou ofensa',
  'Discurso de ódio',
  'Golpe ou spam',
  'Perfil falso',
  'Conteúdo impróprio',
  'Trapaça no jogo',
  'Outro',
] as const
