import { createTimeline, splitText, stagger, utils } from 'animejs'
import { reduceMotion } from '@/shared/lib/motion'

const HEART = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2 0 3.4 1.1 4.4 2.5 1-1.4 2.4-2.5 4.4-2.5 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>'
const COLORS = ['#7c3aed', '#8b5cf6', '#6d28d9', '#a78bfa', '#9333ea']

/**
 * Coreografia do "Deu match!" (Anime.js): as letras do título caem com elástico,
 * as duas fotos se encontram no meio, corações explodem do centro e os botões sobem.
 */
export function celebrate(root: HTMLElement) {
  const title = root.querySelector<HTMLElement>('.match-title')
  const line = root.querySelector('.match-line')
  const me = root.querySelector('.face--me')
  const them = root.querySelector('.face--them')
  const actions = root.querySelectorAll('.match-actions > *')
  const burst = root.querySelector<HTMLElement>('.burst')
  if (reduceMotion() || !title) return

  const { chars } = splitText(title, { chars: true })

  /* corações */
  const sparks: HTMLElement[] = []
  if (burst) {
    burst.replaceChildren()
    for (let i = 0; i < 28; i++) {
      const s = document.createElement('span')
      const size = utils.random(10, 26)
      s.className = 'spark'
      s.innerHTML = HEART
      s.style.width = s.style.height = `${size}px`
      s.style.color = COLORS[i % COLORS.length]
      burst.append(s)
      sparks.push(s)
    }
  }

  const tl = createTimeline({ defaults: { ease: 'outExpo' } })

  tl.add(root, { opacity: { from: 0 }, duration: 200 }, 0)
    .add(chars, {
      translateY: { from: -60 },
      rotate: { from: () => utils.random(-30, 30) },
      opacity: { from: 0 },
      scale: { from: 0.4 },
      ease: 'outElastic(1, .55)',
      duration: 900,
      delay: stagger(40),
    }, 0)
    .add(sparks, {
      translateX: () => utils.random(-190, 190),
      translateY: () => utils.random(-260, 120),
      rotate: () => utils.random(-90, 90),
      scale: [{ from: 0, to: 1.2, duration: 300 }, { to: 0.6, duration: 900 }],
      opacity: [{ from: 0, to: 1, duration: 150 }, { to: 0, duration: 900, delay: 400 }],
      duration: 1400,
      delay: stagger(12),
    }, 120)

  if (me && them) {
    tl.add(me, { translateX: { from: -160 }, rotate: { from: -40 }, opacity: { from: 0 }, ease: 'outBack(1.6)', duration: 700 }, 150)
      .add(them, { translateX: { from: 160 }, rotate: { from: 40 }, opacity: { from: 0 }, ease: 'outBack(1.6)', duration: 700 }, 150)
  }
  if (line) tl.add(line, { opacity: { from: 0 }, translateY: { from: 10 }, duration: 500 }, 350)
  if (actions.length) tl.add(actions, { opacity: { from: 0 }, translateY: { from: 24 }, duration: 600, delay: stagger(80) }, 500)

  return tl
}
