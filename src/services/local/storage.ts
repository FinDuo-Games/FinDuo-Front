/** localStorage com tolerância a falha (modo privado, cota cheia, ambiente sem `window`). */

const store = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readJson<T>(key: string): T | null {
  try {
    const raw = store()?.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    store()?.setItem(key, JSON.stringify(value))
    return true
  } catch {
    /* sem espaço ou sem armazenamento: o app segue só na memória */
    return false
  }
}

export function removeKey(key: string) {
  try {
    store()?.removeItem(key)
  } catch {
    /* nada a fazer */
  }
}

/** Preferência simples (aba lembrada, filtro...). */
export const pref = {
  get: <T>(key: string, fallback: T): T => readJson<T>(`finduo:pref:${key}`) ?? fallback,
  set: (key: string, value: unknown) => writeJson(`finduo:pref:${key}`, value),
}
