/**
 * Game deals aggregator (Vercel function + Vite dev middleware).
 * Public sources, no API key: Steam store (BRL prices), CheapShark (multi-store, USD) and Epic free games.
 * The browser cannot call these APIs directly (no CORS), so the app reads them through /api/deals.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'

export interface DealItem {
  id: string
  steamAppId?: number
  title: string
  image: string
  url: string
  store: string
  currency: 'BRL' | 'USD'
  /** Price in cents. Undefined = price not announced. */
  price?: number
  originalPrice?: number
  discount: number
  free?: boolean
  startsAt?: string
  endsAt?: string
}

export interface DealsBundle {
  steamSpecials: DealItem[]
  topSellers: DealItem[]
  newReleases: DealItem[]
  comingSoon: DealItem[]
  otherStores: DealItem[]
  freeNow: DealItem[]
  freeNext: DealItem[]
  updatedAt: number
}

export interface GameDetails {
  steamAppId: number
  title: string
  description: string
  image: string
  screenshots: string[]
  genres: string[]
  releaseDate?: string
  comingSoon: boolean
  metacritic?: number
  free: boolean
  price?: number
  originalPrice?: number
  discount: number
}

const TTL_MS = 10 * 60 * 1000
const UA = 'FinDuoDeals/0.1'
const cache = new Map<string, { at: number; value: unknown }>()

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T
  const value = await load()
  cache.set(key, { at: Date.now(), value })
  return value
}

async function getJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, accept: 'application/json' } })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return (await r.json()) as T
  } catch (err) {
    console.warn(`[deals] fetch failed ${url}: ${(err as Error).message}`)
    return fallback
  }
}

/* ---------- Steam ---------- */

interface SteamItem {
  id: number
  type?: number
  name: string
  discounted: boolean
  discount_percent: number
  original_price: number | null
  final_price: number
  large_capsule_image: string
  header_image: string
  discount_expiration?: number
}
type Featured = Partial<Record<'specials' | 'top_sellers' | 'new_releases' | 'coming_soon', { items: SteamItem[] }>>

const NOISE = /\b(demo|soundtrack|dlc|playtest)\b/i

function fromSteam(items: SteamItem[] = []): DealItem[] {
  const seen = new Set<number>()
  return items
    .filter((i) => i.type !== 1 && !NOISE.test(i.name) && !seen.has(i.id) && !!seen.add(i.id))
    .map((i) => ({
      id: `steam-${i.id}`,
      steamAppId: i.id,
      title: i.name,
      image: i.large_capsule_image || i.header_image,
      url: `https://store.steampowered.com/app/${i.id}`,
      store: 'Steam',
      currency: 'BRL' as const,
      price: i.original_price === null && i.final_price === 0 ? undefined : i.final_price,
      originalPrice: i.original_price ?? undefined,
      discount: i.discounted ? i.discount_percent : 0,
      endsAt: i.discount_expiration ? new Date(i.discount_expiration * 1000).toISOString() : undefined,
    }))
}

const steamFeatured = () =>
  cached('steam:featured', () => getJson<Featured>('https://store.steampowered.com/api/featuredcategories?cc=br&l=portuguese', {}))

interface SteamDetailsRaw {
  steam_appid: number
  name: string
  short_description: string
  header_image: string
  genres?: { description: string }[]
  release_date?: { coming_soon: boolean; date: string }
  price_overview?: { initial: number; final: number; discount_percent: number }
  is_free?: boolean
  screenshots?: { path_thumbnail: string }[]
  metacritic?: { score: number }
}

export function getGame(appId: number): Promise<GameDetails | null> {
  return cached(`steam:app:${appId}`, async () => {
    const raw = await getJson<Record<string, { success: boolean; data: SteamDetailsRaw }>>(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=br&l=portuguese`,
      {},
    )
    const g = raw[String(appId)]?.success ? raw[String(appId)].data : null
    if (!g) return null
    return {
      steamAppId: g.steam_appid,
      title: g.name,
      description: g.short_description,
      image: g.header_image,
      screenshots: (g.screenshots ?? []).slice(0, 4).map((s) => s.path_thumbnail),
      genres: (g.genres ?? []).map((x) => x.description),
      releaseDate: g.release_date?.date,
      comingSoon: !!g.release_date?.coming_soon,
      metacritic: g.metacritic?.score,
      free: !!g.is_free,
      price: g.price_overview?.final,
      originalPrice: g.price_overview?.initial,
      discount: g.price_overview?.discount_percent ?? 0,
    }
  })
}

/* ---------- CheapShark ---------- */

interface CheapDeal {
  title: string
  dealID: string
  storeID: string
  salePrice: string
  normalPrice: string
  savings: string
  steamAppID: string | null
  thumb: string
}

async function otherStores(): Promise<DealItem[]> {
  const [deals, stores] = await Promise.all([
    getJson<CheapDeal[]>('https://www.cheapshark.com/api/1.0/deals?pageSize=30&sortBy=Deal%20Rating&metacritic=70&onSale=1', []),
    getJson<{ storeID: string; storeName: string }[]>('https://www.cheapshark.com/api/1.0/stores', []),
  ])
  const names = new Map(stores.map((s) => [s.storeID, s.storeName]))
  return deals
    .filter((d) => d.storeID !== '1' /* Steam already listed in BRL */)
    .map((d) => {
      const appId = d.steamAppID ? Number(d.steamAppID) : undefined
      return {
        id: `cs-${d.dealID}`,
        steamAppId: appId,
        title: d.title,
        image: appId ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/capsule_616x353.jpg` : d.thumb,
        url: `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
        store: names.get(d.storeID) ?? 'Loja',
        currency: 'USD' as const,
        price: Math.round(Number(d.salePrice) * 100),
        originalPrice: Math.round(Number(d.normalPrice) * 100),
        discount: Math.round(Number(d.savings)),
      }
    })
}

/* ---------- Epic ---------- */

interface EpicOffer { startDate: string; endDate: string; discountSetting: { discountPercentage: number } }
interface EpicElement {
  id: string
  title: string
  productSlug?: string | null
  keyImages: { type: string; url: string }[]
  catalogNs?: { mappings?: { pageSlug: string }[] | null }
  offerMappings?: { pageSlug: string }[] | null
  promotions?: {
    promotionalOffers: { promotionalOffers: EpicOffer[] }[]
    upcomingPromotionalOffers: { promotionalOffers: EpicOffer[] }[]
  } | null
}

async function epicFree(): Promise<{ now: DealItem[]; next: DealItem[] }> {
  const data = await getJson<{ data?: { Catalog?: { searchStore?: { elements: EpicElement[] } } } }>(
    'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR',
    {},
  )
  const now: DealItem[] = []
  const next: DealItem[] = []
  for (const el of data.data?.Catalog?.searchStore?.elements ?? []) {
    const current = el.promotions?.promotionalOffers?.[0]?.promotionalOffers?.[0]
    const upcoming = el.promotions?.upcomingPromotionalOffers?.[0]?.promotionalOffers?.[0]
    const offer = current ?? upcoming
    if (!offer || offer.discountSetting.discountPercentage !== 0) continue
    const slug = el.catalogNs?.mappings?.[0]?.pageSlug ?? el.offerMappings?.[0]?.pageSlug ?? el.productSlug
    const item: DealItem = {
      id: `epic-${el.id}`,
      title: el.title,
      image:
        el.keyImages.find((k) => k.type === 'OfferImageWide')?.url ??
        el.keyImages.find((k) => k.type === 'DieselStoreFrontWide')?.url ??
        el.keyImages[0]?.url ??
        '',
      url: slug ? `https://store.epicgames.com/pt-BR/p/${slug}` : 'https://store.epicgames.com/pt-BR/free-games',
      store: 'Epic Games',
      currency: 'BRL',
      price: 0,
      discount: 100,
      free: true,
      startsAt: offer.startDate,
      endsAt: offer.endDate,
    }
    ;(current ? now : next).push(item)
  }
  return { now, next }
}

/* ---------- bundle + handler ---------- */

export function getBundle(): Promise<DealsBundle> {
  return cached('bundle', async () => {
    const [f, others, epic] = await Promise.all([steamFeatured(), otherStores(), epicFree()])
    return {
      steamSpecials: fromSteam(f.specials?.items).filter((d) => d.discount > 0),
      topSellers: fromSteam(f.top_sellers?.items),
      newReleases: fromSteam(f.new_releases?.items),
      comingSoon: fromSteam(f.coming_soon?.items),
      otherStores: others,
      freeNow: epic.now,
      freeNext: epic.next,
      updatedAt: Date.now(),
    }
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    /* edge cache: 10 min fresh, 1 h stale while revalidating */
    'cache-control': 'public, s-maxage=600, stale-while-revalidate=3600',
  })
  res.end(JSON.stringify(body))
}

/** GET /api/deals → DealsBundle. GET /api/deals?game=<steamAppId> → GameDetails. */
export async function handleDeals(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://local')
  const game = url.searchParams.get('game')
  if (game) {
    const id = Number(game)
    if (!Number.isInteger(id) || id <= 0) return send(res, 400, { error: 'invalid game id' })
    const details = await getGame(id)
    return details ? send(res, 200, details) : send(res, 404, { error: 'game not found' })
  }
  return send(res, 200, await getBundle())
}
