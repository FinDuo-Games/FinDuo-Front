import { animate, stagger } from 'motion'

/** Respeita "reduzir movimento" do sistema: as animações viram cortes secos. */
export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const
export const SPRING_SOFT = { type: 'spring', stiffness: 260, damping: 26 } as const

const t = <O extends object>(o: O) => (reduceMotion() ? { duration: 0 } : o)

/** Vibração curta no celular; ignora em aparelhos sem suporte. */
export function haptic(pattern: number | number[] = 12) {
  try { navigator.vibrate?.(pattern) } catch { /* sem vibração */ }
}

/** Pulo de mola num botão ou ícone ao tocar. */
export function bounce(el: Element | null | undefined, peak = 1.18) {
  if (!el || reduceMotion()) return
  animate(el, { scale: [1, 0.86, peak, 1] }, { duration: 0.42, ease: 'easeOut' })
}

/* ---------- ganchos pra <Transition :css="false"> ---------- */

/** Folha de baixo: o fundo escurece e a folha sobe com mola. */
export const sheet = {
  enter(el: Element, done: () => void) {
    const panel = el.querySelector('.sheet')
    animate(el, { opacity: [0, 1] }, t({ duration: 0.2 }))
    if (panel) animate(panel, { y: ['100%', '0%'] }, t(SPRING)).finished.then(done)
    else done()
  },
  leave(el: Element, done: () => void) {
    const panel = el.querySelector('.sheet')
    animate(el, { opacity: 0 }, t({ duration: 0.2, delay: 0.05 }))
    if (panel) animate(panel, { y: '100%' }, t({ duration: 0.22, ease: 'easeIn' as const })).finished.then(done)
    else done()
  },
}

/** Só o fundo aparece/some. */
export const fade = {
  enter(el: Element, done: () => void) {
    animate(el, { opacity: [0, 1] }, t({ duration: 0.2 })).finished.then(done)
  },
  leave(el: Element, done: () => void) {
    animate(el, { opacity: 0 }, t({ duration: 0.18 })).finished.then(done)
  },
}

/** Diálogo central: entra com escala e mola. */
export const pop = {
  enter(el: Element, done: () => void) {
    animate(el, { opacity: [0, 1], scale: [0.92, 1] }, t(SPRING)).finished.then(done)
  },
  leave(el: Element, done: () => void) {
    animate(el, { opacity: 0, scale: 0.96 }, t({ duration: 0.16 })).finished.then(done)
  },
}

/** Painel que desce do topo (menus). */
export const drop = {
  enter(el: Element, done: () => void) {
    animate(el, { opacity: [0, 1], y: [-10, 0] }, t(SPRING)).finished.then(done)
  },
  leave(el: Element, done: () => void) {
    animate(el, { opacity: 0, y: -8 }, t({ duration: 0.14 })).finished.then(done)
  },
}

/* ---------- troca de tela: swipe horizontal ---------- */

/** Direção da navegação atual: 1 = a nova tela vem da direita, -1 = vem da esquerda, 0 = sem deslize. */
export const nav = { dir: 1, inner: false }

/** Cabeçalho e abas da seção: na troca entre abas internas eles ficam parados. */
const CHROME = '.app-header, .section-tabs'
/** O que desliza: a tela inteira, ou só o conteúdo quando é troca de aba interna. */
function movers(node: HTMLElement): Element[] {
  if (!nav.inner || !node.querySelector(':scope > .section-tabs')) return [node]
  return [...node.children].filter((c) => !c.matches(CHROME))
}

/**
 * Cada rota tem uma posição (`meta.order`, da esquerda pra direita) ou é uma tela "por cima" (`meta.overlay`).
 * Ir pra direita desliza da direita; voltar, da esquerda. Telas por cima entram e saem pela direita.
 */
export function setNavDirection(from: { order?: number; overlay?: boolean; matched?: boolean }, to: { order?: number; overlay?: boolean }) {
  if (from.matched === false) nav.dir = 0 /* primeira carga: nada desliza */
  else if (to.overlay) nav.dir = 1
  else if (from.overlay) nav.dir = -1
  else if (from.order === undefined || to.order === undefined) nav.dir = 0
  else nav.dir = from.order === to.order ? 1 : Math.sign(to.order - from.order)
}

const SLIDE = { duration: 0.38, ease: [0.32, 0.72, 0, 1] as const }

/** A tela nova entra deslizando de um lado enquanto a antiga sai pelo outro, as duas juntas. */
export const page = {
  enter(el: Element, done: () => void) {
    const node = el as HTMLElement
    const targets = movers(node)
    let ended = false
    const finish = () => {
      if (ended) return
      ended = true
      /* sem transform sobrando: senão os overlays position:fixed da tela ficam presos nela */
      for (const m of [node, ...targets] as HTMLElement[]) m.style.transform = ''
      done()
    }
    const a = animate(targets, { x: [`${nav.dir * 100}%`, '0%'] }, t(SLIDE))
    a.finished.then(finish)
    /* se a aba estiver em segundo plano a animação pausa; a tela não pode ficar fora do lugar */
    window.setTimeout(() => { if (!ended) { a.stop(); finish() } }, 800)
  },
  leave(el: Element, done: () => void) {
    const node = el as HTMLElement
    /* a tela que sai fica por cima do lugar dela, fora do fluxo, enquanto a nova entra */
    Object.assign(node.style, { position: 'absolute', top: '0', left: '0', width: '100%', pointerEvents: 'none' })
    let ended = false
    const finish = () => { if (!ended) { ended = true; done() } }
    const targets = movers(node)
    /* troca interna: o cabeçalho da tela nova já está no mesmo lugar, o da antiga some */
    if (targets[0] !== node) node.querySelectorAll<HTMLElement>(':scope > .app-header, :scope > .section-tabs').forEach((c) => (c.style.visibility = 'hidden'))
    animate(targets, { x: ['0%', `${nav.dir * -100}%`] }, t(SLIDE)).finished.then(finish)
    window.setTimeout(finish, 800)
  },
}

/** Itens de lista entram em cascata. */
export function cascade(els: Element[] | NodeListOf<Element>) {
  if (!els.length || reduceMotion()) return
  animate(els as Element[], { opacity: [0, 1], y: [14, 0] }, { ...SPRING_SOFT, delay: stagger(0.045) })
}

export { animate, stagger }
