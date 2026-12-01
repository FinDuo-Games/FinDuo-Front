/** Hash FNV-1a de 32 bits: mesma entrada, mesmo número. Usado pra escolhas determinísticas. */
export function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Escolhe um item da lista a partir de uma semente de texto (sempre o mesmo pra mesma semente). */
export function pickBy<T>(list: readonly T[], seed: string): T {
  return list[hash(seed) % list.length]
}

let counter = 0
/** Id único local (não precisa ser previsível, só único). */
export function uid(prefix: string): string {
  counter = (counter + 1) % 1_000_000
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
}
