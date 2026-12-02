/**
 * Ofertas: promoções, lançamentos e jogos grátis. Lê /api/deals (função do Vercel em `api/deals.ts`;
 * no `npm run dev` o Vite serve a mesma função). Não depende do back do FinDuo nem de chave de API.
 */
import { fail, ok, type Result } from '@/domain/types'
import type { DealItem, DealsBundle, GameDetails } from '../../api/_deals'

export type { DealItem, DealsBundle, GameDetails }

const API = '/api/deals'
let bundle: { at: number; value: DealsBundle } | null = null
const TTL_MS = 5 * 60 * 1000

async function getJson<T>(path: string): Promise<Result<T>> {
  try {
    const r = await fetch(path, { headers: { accept: 'application/json' } })
    if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) return fail('Não deu pra carregar as ofertas agora.')
    return ok((await r.json()) as T)
  } catch {
    return fail('Sem conexão. Tente de novo quando a internet voltar.')
  }
}

async function list(force = false): Promise<Result<DealsBundle>> {
  if (!force && bundle && Date.now() - bundle.at < TTL_MS) return ok(bundle.value)
  const r = await getJson<DealsBundle>(API)
  if (r.ok) bundle = { at: Date.now(), value: r.value }
  return r
}

const game = (steamAppId: number) => getJson<GameDetails>(`${API}?game=${steamAppId}`)

export function formatPrice(cents: number | undefined, currency: DealItem['currency'] = 'BRL') {
  if (cents === undefined) return ''
  return (cents / 100).toLocaleString(currency === 'BRL' ? 'pt-BR' : 'en-US', { style: 'currency', currency })
}

export const dealsService = { list, game }
