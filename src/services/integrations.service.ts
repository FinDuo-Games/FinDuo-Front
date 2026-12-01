/**
 * Integrações externas: SÓ INTERFACE nesta etapa. Nenhum OAuth, nenhuma chamada pra Discord, Steam ou Riot.
 * "Vincular" guarda o ID digitado neste aparelho e marca o estado como demonstração.
 */
import { fail, ok, type IntegrationId, type Result } from '@/domain/types'
import type { IntegrationsService } from '@/services/contracts'
import { db } from '@/services/local/db'

export const INTEGRATIONS: Record<IntegrationId, { name: string; field: string; placeholder: string; hint: string; pattern: RegExp; profileKey: 'discord' | 'steam' | 'riot' }> = {
  discord: { name: 'Discord', field: 'Usuário do Discord', placeholder: 'ex.: nyx.wav', hint: '2 a 32 caracteres: letras, números, ponto e _.', pattern: /^[a-z0-9_.]{2,32}$/i, profileKey: 'discord' },
  steam: { name: 'Steam', field: 'Steam ID ou URL personalizada', placeholder: 'ex.: 76561198000000000', hint: 'Steam ID de 17 dígitos ou o nome da sua URL personalizada.', pattern: /^(\d{17}|[a-z0-9_-]{2,32})$/i, profileKey: 'steam' },
  riot: { name: 'Riot Games', field: 'Riot ID', placeholder: 'ex.: nyx#BR1', hint: 'Nome e tag separados por #.', pattern: /^[^#]{3,16}#[a-z0-9]{2,5}$/i, profileKey: 'riot' },
}

/** Biblioteca de demonstração. Não vem da Steam: só mostra como a tela vai ficar. */
export const STEAM_DEMO_LIBRARY = [
  { name: 'Counter-Strike 2', hours: 0 },
  { name: 'Apex Legends', hours: 0 },
  { name: 'Rocket League', hours: 0 },
  { name: 'Baldur’s Gate 3', hours: 0 },
]

export function link(id: IntegrationId, handle: string, now = Date.now()): Result {
  const def = INTEGRATIONS[id]
  const h = handle.trim()
  if (!def.pattern.test(h)) return fail(`Formato inválido. ${def.hint}`)
  db.integrations[id] = { linked: true, handle: h, at: now }
  db.me.ids = { ...db.me.ids, [def.profileKey]: h }
  return ok(undefined)
}

export function unlink(id: IntegrationId) {
  db.integrations[id] = { linked: false }
  const ids = { ...db.me.ids }
  delete ids[INTEGRATIONS[id].profileKey]
  db.me.ids = ids
}

export const integrationsService = {
  state: (id: IntegrationId) => db.integrations[id],
  link,
  unlink,
  /** Link de convite de demonstração. Não leva a um servidor de verdade. */
  discordInvite: () => 'https://discord.gg/finduo-demo',
} satisfies IntegrationsService
