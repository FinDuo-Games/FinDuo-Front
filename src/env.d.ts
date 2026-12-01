/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base do back (serviço separado). Vazio = app roda só com mocks. */
  readonly VITE_API_URL?: string
  /** Google AdSense publisher id (ca-pub-...). Empty = ad slots show a placeholder. */
  readonly VITE_ADSENSE_CLIENT?: string
  readonly VITE_ADSENSE_SLOT_DEALS?: string
  /** Affiliate ids. Empty = plain store links, no commission. */
  readonly VITE_AMAZON_TAG?: string
  readonly VITE_NUUVEM_AFFILIATE?: string
  readonly VITE_INSTANT_GAMING_REF?: string
  readonly VITE_GMG_TRACKING?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
