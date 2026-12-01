/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base do back (serviço separado). Vazio = app roda só com mocks. */
  readonly VITE_API_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
