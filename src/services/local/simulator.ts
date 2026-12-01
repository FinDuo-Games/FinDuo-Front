/**
 * Simulador local: uma fila persistida de eventos com horário (resposta no chat, aprovação de pedido,
 * candidatura a time...). Cada serviço registra o que acontece em cada tipo de evento.
 * Tudo que sai daqui é marcado como simulação na tela. A chave "Respostas simuladas" desliga a fila.
 */
import { reactive } from 'vue'
import { uid } from '@/domain/hash'
import { db, type SimJob } from '@/services/local/db'

type Handler = (payload: Record<string, string>, now: number) => void
const handlers = new Map<string, Handler>()

/**
 * Relógio reativo. `now` muda a cada tick (digitando...); `coarse` só a cada 30 s (status de partidas,
 * "há 5 min"), pra listas não re-renderizarem o tempo todo.
 */
export const clock = reactive({ now: Date.now(), coarse: Math.floor(Date.now() / 30_000) * 30_000 })

export function onSim(kind: string, handler: Handler) {
  handlers.set(kind, handler)
}

/** Agenda um evento. Com as simulações desligadas, não agenda nada e devolve null. */
export function schedule(kind: string, payload: Record<string, string>, delayMs: number, now = Date.now()): string | null {
  if (!db.privacy.simulations) return null
  const job: SimJob = { id: uid('sim'), kind, payload, due: now + delayMs }
  db.sims.push(job)
  return job.id
}

export function pending(kind: string, match: (p: Record<string, string>) => boolean = () => true) {
  return db.sims.filter((j) => j.kind === kind && match(j.payload))
}

export function cancelSims(match: (j: SimJob) => boolean = () => true) {
  db.sims = db.sims.filter((j) => !match(j))
}

/** Roda o que já venceu, na ordem. Devolve quantos rodaram. */
export function runDue(now = Date.now()): number {
  if (!db.privacy.simulations) {
    if (db.sims.length) db.sims = []
    return 0
  }
  const due = db.sims.filter((j) => j.due <= now).sort((a, b) => a.due - b.due)
  if (!due.length) return 0
  const ids = new Set(due.map((j) => j.id))
  db.sims = db.sims.filter((j) => !ids.has(j.id))
  for (const job of due) {
    try {
      handlers.get(job.kind)?.(job.payload, now)
    } catch (err) {
      console.warn('[simulador]', job.kind, err)
    }
  }
  return due.length
}

let interval: ReturnType<typeof setInterval> | undefined
export function startSimulator() {
  if (interval) return
  runDue()
  interval = setInterval(() => {
    clock.now = Date.now()
    const coarse = Math.floor(clock.now / 30_000) * 30_000
    if (coarse !== clock.coarse) clock.coarse = coarse
    runDue(clock.now)
  }, 500)
}
export function stopSimulator() {
  clearInterval(interval)
  interval = undefined
}
