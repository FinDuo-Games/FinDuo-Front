/** Cópia profunda de dados simples (JSON). Funciona com proxies reativos do Vue, ao contrário do structuredClone. */
export const clone = <T>(value: T): T => (value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T))
