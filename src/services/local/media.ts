/**
 * Imagens grandes (chat, feed, capas) ficam no IndexedDB, não no localStorage.
 * O banco local guarda só o id. Sem IndexedDB (modo privado, testes) cai pra memória.
 */
import { reactive } from 'vue'
import { uid } from '@/domain/hash'

const DB_NAME = 'finduo-media'
const STORE = 'media'

/** Cache reativo: quem mostra a imagem re-renderiza quando ela chega do IndexedDB. */
export const mediaCache = reactive(new Map<string, string>())

let opening: Promise<IDBDatabase | null> | null = null
function open(): Promise<IDBDatabase | null> {
  if (opening) return opening
  opening = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return open().then(
    (idb) =>
      new Promise((resolve) => {
        if (!idb) return resolve(undefined)
        try {
          const req = run(idb.transaction(STORE, mode).objectStore(STORE))
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => resolve(undefined)
        } catch {
          resolve(undefined)
        }
      }),
  )
}

export async function putMedia(dataUrl: string): Promise<string> {
  const id = uid('img')
  mediaCache.set(id, dataUrl)
  await tx('readwrite', (s) => s.put(dataUrl, id))
  return id
}

export async function loadMedia(id: string): Promise<string | undefined> {
  const hit = mediaCache.get(id)
  if (hit) return hit
  const url = await tx<string>('readonly', (s) => s.get(id))
  if (url) mediaCache.set(id, url)
  return url
}

export async function deleteMedia(id: string) {
  mediaCache.delete(id)
  await tx('readwrite', (s) => s.delete(id))
}

export async function clearMedia() {
  mediaCache.clear()
  await tx('readwrite', (s) => s.clear())
}
