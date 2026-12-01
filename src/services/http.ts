/**
 * Cliente HTTP do front. O back do FinDuo roda separado (não é monolito), então todo acesso
 * a dados passa por aqui, apontando pra `VITE_API_URL`.
 *
 * Hoje o app ainda usa mocks (`src/mocks`) e o store local; quando um serviço existir,
 * a chamada entra num arquivo de `src/services/` (ex.: `auth.ts`, `deck.ts`) usando `http()`.
 */

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

/** true quando há um back configurado; enquanto for false, o app segue nos mocks. */
export const hasApi = API_URL.length > 0

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message)
  }
}

let token: string | null = null
/** Token da sessão, mandado como Bearer em toda chamada. */
export function setAuthToken(value: string | null) {
  token = value
}

export async function http<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  if (!hasApi) throw new Error('VITE_API_URL não configurada: o app está rodando só com mocks.')
  const { json, headers, ...rest } = init
  const res = await fetch(`${API_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })
  const text = await res.text()
  const body = text ? safeJson(text) : undefined
  if (!res.ok) throw new HttpError(res.status, `HTTP ${res.status} em ${path}`, body)
  return body as T
}

function safeJson(text: string) {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
