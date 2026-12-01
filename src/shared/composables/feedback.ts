/** Feedback global: avisos rápidos (toast) e confirmações. Os hosts ficam no App.vue. */
import { reactive } from 'vue'
import type { Result } from '@/domain/types'

export interface Toast {
  id: number
  text: string
  tone: 'ok' | 'erro' | 'info'
  action?: { label: string; run: () => void }
}

export const toasts = reactive<Toast[]>([])
let seq = 0

export function toast(text: string, tone: Toast['tone'] = 'ok', action?: Toast['action'], ms = 3200) {
  const t: Toast = { id: ++seq, text, tone, action }
  toasts.push(t)
  if (toasts.length > 3) toasts.shift()
  setTimeout(() => {
    const i = toasts.findIndex((x) => x.id === t.id)
    if (i >= 0) toasts.splice(i, 1)
  }, ms)
}

/** Mostra o erro do serviço, ou a mensagem de sucesso. Devolve se deu certo. */
export function feedback<T>(r: Result<T>, okText?: string): r is { ok: true; value: T } {
  if (!r.ok) toast(r.error, 'erro')
  else if (okText) toast(okText)
  return r.ok
}

export interface ConfirmRequest {
  title: string
  body?: string
  confirm?: string
  cancel?: string
  danger?: boolean
}
export const confirmState = reactive<{ open: boolean; req: ConfirmRequest | null; resolve: ((v: boolean) => void) | null }>({ open: false, req: null, resolve: null })

/** Pergunta antes de uma ação. `await confirmAction({...})` devolve true se confirmou. */
export function confirmAction(req: ConfirmRequest): Promise<boolean> {
  confirmState.resolve?.(false)
  return new Promise((resolve) => {
    Object.assign(confirmState, { open: true, req, resolve })
  })
}
export function answerConfirm(v: boolean) {
  confirmState.resolve?.(v)
  Object.assign(confirmState, { open: false, resolve: null })
}

/** Carregamento simulado curto (vira o fetch quando o back existir). */
const loaded = new Set<string>()
export function simulatedLoad(ms = 320, key = typeof location === 'undefined' ? '' : location.pathname) {
  /* como um cache de verdade: o esqueleto aparece só na primeira abertura de cada tela; depois os dados já estão aí */
  const state = reactive({ loading: !loaded.has(key) })
  if (state.loading) setTimeout(() => { state.loading = false; loaded.add(key) }, ms)
  return state
}

/** Copia texto; devolve se deu certo. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
