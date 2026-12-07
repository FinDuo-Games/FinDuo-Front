/**
 * Affiliate links for the Ofertas tab. Each program id comes from the .env; without it the link
 * still works, only without commission. Check each program's parameter format in its dashboard.
 */
const env = import.meta.env

export interface StoreLink {
  store: string
  url: string
  affiliate: boolean
}

const q = encodeURIComponent

const withParam = (base: string, key: string, value?: string): StoreLink['url'] =>
  value ? `${base}${base.includes('?') ? '&' : '?'}${key}=${q(value)}` : base

/** Where to buy a game: Steam (no program) plus affiliate stores searched by title. */
export function storeLinksFor(title: string, steamAppId?: number): StoreLink[] {
  const links: StoreLink[] = []
  if (steamAppId) links.push({ store: 'Steam', url: `https://store.steampowered.com/app/${steamAppId}`, affiliate: false })
  links.push(
    {
      store: 'Nuuvem',
      url: withParam(`https://www.nuuvem.com/br-pt/catalog/search/${q(title)}`, 'ref', env.VITE_NUUVEM_AFFILIATE),
      affiliate: !!env.VITE_NUUVEM_AFFILIATE,
    },
    {
      store: 'Instant Gaming',
      url: withParam(`https://www.instant-gaming.com/pt/pesquisar/?q=${q(title)}`, 'igr', env.VITE_INSTANT_GAMING_REF),
      affiliate: !!env.VITE_INSTANT_GAMING_REF,
    },
    {
      store: 'Green Man Gaming',
      url: withParam(`https://www.greenmangaming.com/search/?query=${q(title)}`, 'tap_a', env.VITE_GMG_TRACKING),
      affiliate: !!env.VITE_GMG_TRACKING,
    },
  )
  return links
}

export function amazonSearch(term: string): StoreLink {
  return {
    store: 'Amazon',
    url: withParam(`https://www.amazon.com.br/s?k=${q(term)}`, 'tag', env.VITE_AMAZON_TAG),
    affiliate: !!env.VITE_AMAZON_TAG,
  }
}

/** Gear shown in the "Setup" block (Amazon search links). */
export const GEAR = [
  { name: 'PlayStation 5', note: 'Console e bundles', term: 'playstation 5 console' },
  { name: 'Xbox Series', note: 'Console e Game Pass', term: 'xbox series console' },
  { name: 'Nintendo Switch 2', note: 'Console e jogos', term: 'nintendo switch 2' },
  { name: 'Headset gamer', note: 'Pra call com o squad', term: 'headset gamer microfone' },
  { name: 'Controle sem fio', note: 'PC e console', term: 'controle sem fio gamer' },
  { name: 'Gift card', note: 'PSN, Xbox, Steam', term: 'gift card playstation xbox steam' },
] as const

export const relFor = (l: StoreLink) => (l.affiliate ? 'sponsored nofollow noopener' : 'nofollow noopener')
