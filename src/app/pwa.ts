/** Estado do app como PWA: versão nova disponível e conexão. */
import { reactive } from 'vue'
import { registerSW } from 'virtual:pwa-register'

export const appStatus = reactive({ needRefresh: false, offline: typeof navigator !== 'undefined' && !navigator.onLine })

const PUBLIC_PATHS = ['/', '/inicio']

let updateSW: ((reload?: boolean) => Promise<void>) | undefined

/** Recarrega com a versão nova (só quando a pessoa toca em "Atualizar", pra não perder o que ela estava digitando). */
export function applyUpdate() {
  appStatus.needRefresh = false
  void updateSW?.(true)
}

export function setupPwa() {
  window.addEventListener('online', () => (appStatus.offline = false))
  window.addEventListener('offline', () => (appStatus.offline = true))
  if (import.meta.env.DEV) return
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh: () => {
      /* páginas públicas não têm formulário aberto: atualiza direto */
      if (PUBLIC_PATHS.includes(location.pathname)) return void updateSW?.(true)
      appStatus.needRefresh = true
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return
      /* procura versão nova de hora em hora e sempre que o app volta pra frente */
      const check = () => { if (navigator.onLine) void reg.update() }
      setInterval(check, 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    },
  })
}
