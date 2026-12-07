/**
 * Web push on this device: permission, subscription and categories on the server.
 * The server sends match and message pushes; `public/push-sw.js` shows them when the app is closed.
 */
import { reactive, watch } from 'vue'
import { hasApi, http } from '@/services/http'
import { db } from '@/services/local/db'
import { readJson, writeJson } from '@/services/local/storage'
import { onSynced, session } from '@/services/remote/sync'

const WANT_KEY = 'finduo:push'

export const pushState = reactive({
  supported: typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  permission: (typeof Notification !== 'undefined' ? Notification.permission : 'denied') as NotificationPermission,
  /** Server has VAPID keys. */
  available: false,
  enabled: false,
  busy: false,
  error: '',
})

let publicKey: string | null = null

function keyBytes(base64: string): Uint8Array {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function registration(): Promise<ServiceWorkerRegistration> {
  /* production: Workbox worker imports push-sw.js; development: register it alone */
  if (import.meta.env.DEV) await navigator.serviceWorker.register('/push-sw.js', { scope: '/' })
  return navigator.serviceWorker.ready
}

const categories = () => Object.entries(db.notificationPrefs).filter(([, on]) => on).map(([c]) => c)

async function loadKey() {
  if (publicKey !== null || !hasApi) return publicKey
  const res = await http<{ publicKey: string | null }>('/push/key').catch(() => ({ publicKey: null }))
  publicKey = res.publicKey
  pushState.available = !!publicKey
  return publicKey
}

async function sendSubscription(sub: PushSubscription) {
  await http('/push/subscriptions', { method: 'PUT', json: { subscription: sub.toJSON(), categories: categories() } })
}

/** Asks permission (when needed), subscribes and registers this device for the signed-in account. */
export async function enablePush(): Promise<boolean> {
  pushState.error = ''
  if (!pushState.supported) {
    pushState.error = 'Este navegador não recebe push. No iPhone, adicione o app à tela de início primeiro.'
    return false
  }
  if (!session.userId) {
    pushState.error = 'Entre na sua conta pra ativar o push.'
    return false
  }
  pushState.busy = true
  try {
    const key = await loadKey()
    if (!key) {
      pushState.error = 'O servidor ainda não envia push.'
      return false
    }
    pushState.permission = await Notification.requestPermission()
    if (pushState.permission !== 'granted') {
      pushState.error = 'Permissão negada. Libere as notificações nas configurações do navegador.'
      return false
    }
    const reg = await registration()
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) as BufferSource }))
    await sendSubscription(sub)
    pushState.enabled = true
    writeJson(WANT_KEY, true)
    return true
  } catch {
    pushState.error = 'Não deu pra ativar o push. Tente de novo.'
    return false
  } finally {
    pushState.busy = false
  }
}

/** Stops push on this device. `keepWish` keeps the choice for the next sign-in (used on sign-out). */
export async function disablePush(keepWish = false) {
  if (!keepWish) writeJson(WANT_KEY, false)
  pushState.enabled = false
  if (!pushState.supported) return
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (!sub) return
    if (session.userId) await http('/push/subscriptions', { method: 'DELETE', json: { endpoint: sub.endpoint } }).catch(() => undefined)
    if (!keepWish) await sub.unsubscribe()
  } catch {
    /* nothing else to undo */
  }
}

/* after sign-in: re-attach this device to the account that is now signed in */
onSynced(async () => {
  await loadKey()
  pushState.permission = pushState.supported ? Notification.permission : 'denied'
  if (pushState.available && pushState.permission === 'granted' && readJson<boolean>(WANT_KEY)) await enablePush()
})

/* category toggles in the app also filter pushes on the server */
let prefsTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => ({ ...db.notificationPrefs }),
  () => {
    if (!pushState.enabled) return
    clearTimeout(prefsTimer)
    prefsTimer = setTimeout(async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      const sub = await reg?.pushManager.getSubscription()
      if (sub) await sendSubscription(sub).catch(() => undefined)
    }, 600)
  },
)
