<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Matter from 'matter-js'
import { GAME_COVERS, GAME_NAMES, TAGS } from './data'

/**
 * Pílulas de jogos e funções que caem e se empilham quando a seção aparece.
 * No desktop dá pra pegar e jogar com o mouse. Com "reduzir movimento", ficam paradas em fila.
 */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = window.matchMedia('(pointer: coarse)').matches

type Pill = { key: string; label: string; cover?: string; tone: string }
const pills: Pill[] = [
  ...GAME_COVERS.map((g) => ({ key: g, label: GAME_NAMES[g], cover: g, tone: 'white' })),
  ...TAGS.map((t) => ({ key: t.label, label: t.label, tone: t.tone })),
]
/* jogos e tags intercalados, pra cair misturado */
const mixed = pills
  .slice()
  .sort((a, b) => (a.key.length * 7) % 5 - (b.key.length * 7) % 5)
  /* tela estreita: menos pílulas, senão a caixa transborda */
  .slice(0, window.innerWidth < 640 ? 13 : pills.length)

const box = ref<HTMLElement>()
const els: HTMLElement[] = []
const started = ref(false)

let engine: Matter.Engine | undefined
let runner: Matter.Runner | undefined
let raf = 0
let io: IntersectionObserver | undefined
let ro: ResizeObserver | undefined
let walls: Matter.Body[] = []

function buildWalls(w: number, h: number) {
  if (!engine) return
  Matter.Composite.remove(engine.world, walls)
  const t = 200
  walls = [
    Matter.Bodies.rectangle(w / 2, h + t / 2, w * 3, t, { isStatic: true }),
    Matter.Bodies.rectangle(-t / 2, h / 2, t, h * 4, { isStatic: true }),
    Matter.Bodies.rectangle(w + t / 2, h / 2, t, h * 4, { isStatic: true }),
  ]
  Matter.Composite.add(engine.world, walls)
}

function start() {
  if (started.value || !box.value) return
  started.value = true
  const { width: w, height: h } = box.value.getBoundingClientRect()
  engine = Matter.Engine.create({ gravity: { x: 0, y: 1.1 } })
  buildWalls(w, h)

  const bodies = els.map((el, i) => {
    const bw = el.offsetWidth
    const bh = el.offsetHeight
    const x = bw / 2 + Math.random() * Math.max(1, w - bw)
    const y = -bh - i * (bh * 0.9) - Math.random() * 60
    const b = Matter.Bodies.rectangle(x, y, bw, bh, {
      chamfer: { radius: [0, 10, 0, 10] },
      restitution: 0.35,
      friction: 0.3,
      frictionAir: 0.012,
      angle: (Math.random() - 0.5) * 0.9,
    })
    return b
  })
  Matter.Composite.add(engine.world, bodies)

  if (!touch) {
    const mouse = Matter.Mouse.create(box.value)
    /* deixa a rodinha do mouse rolar a página */
    const m = mouse as unknown as { mousewheel: EventListener; element: HTMLElement }
    m.element.removeEventListener('wheel', m.mousewheel)
    m.element.removeEventListener('mousewheel', m.mousewheel)
    m.element.removeEventListener('DOMMouseScroll', m.mousewheel)
    Matter.Composite.add(engine.world, Matter.MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.2, render: { visible: false } } }))
  }

  runner = Matter.Runner.create()
  Matter.Runner.run(runner, engine)

  const draw = () => {
    bodies.forEach((b, i) => {
      const el = els[i]
      if (!el) return
      el.style.transform = `translate(${b.position.x - el.offsetWidth / 2}px, ${b.position.y - el.offsetHeight / 2}px) rotate(${b.angle}rad)`
    })
    raf = requestAnimationFrame(draw)
  }
  draw()

  ro = new ResizeObserver(() => {
    const r = box.value?.getBoundingClientRect()
    if (r) buildWalls(r.width, r.height)
  })
  ro.observe(box.value)
}

onMounted(() => {
  if (reduced) return
  io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { start(); io?.disconnect() } }, { threshold: 0.25 })
  if (box.value) io.observe(box.value)
})
onBeforeUnmount(() => {
  io?.disconnect()
  ro?.disconnect()
  cancelAnimationFrame(raf)
  if (runner) Matter.Runner.stop(runner)
  if (engine) Matter.Engine.clear(engine)
})
</script>

<template>
  <div ref="box" class="pills" :class="{ 'pills--static': reduced }">
    <span
      v-for="(p, i) in mixed"
      :key="p.key"
      :ref="(el) => { els[i] = el as HTMLElement }"
      class="pill"
      :class="[`pill--${p.tone}`, { 'pill--game': p.cover, 'pill--hidden': !reduced && !started }]"
    >
      <img v-if="p.cover" :src="`/games/${p.cover}.jpg`" alt="" draggable="false" />
      {{ p.label }}
    </span>
  </div>
</template>

<style scoped>
.pills {
  position: relative;
  height: clamp(22rem, 54vh, 31rem);
  overflow: hidden;
  user-select: none;
  border-bottom: 1px solid rgb(255 255 255 / 0.25);
}
.pills--static {
  height: auto;
  display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem;
  padding: 1rem 0 2rem;
}
.pill {
  position: absolute; left: 0; top: 0;
  display: inline-flex; align-items: center; gap: 0.6rem;
  padding: 0 1.3rem;
  height: clamp(2.9rem, 5vw, 3.8rem);
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
  font-family: 'Archivo Variable', ui-sans-serif, system-ui, sans-serif;
  font-stretch: 72%;
  font-size: clamp(1rem, 1.7vw, 1.35rem);
  font-weight: 800;
  text-transform: uppercase;
  white-space: nowrap;
  cursor: grab;
  will-change: transform;
}
.pill:active { cursor: grabbing; }
.pills--static .pill { position: static; }
.pill--hidden { visibility: hidden; }
.pill--game { padding-left: 0.35rem; }
.pill img {
  height: calc(100% - 0.7rem); width: auto; aspect-ratio: 1;
  object-fit: cover;
  clip-path: polygon(0 0, 75% 0, 100% 25%, 100% 100%, 0 100%);
  pointer-events: none;
}
/* jogos em branco; funções e modos alternam entre preto, lilás, verde-limão e roxo escuro em letra de pôster */
.pill--white { background: #fff; color: #0a0a0a; }
.pill--yellow {
  background: #a6ff00; color: #0a0a0a;
  font-family: 'Archivo Variable', sans-serif; font-weight: 800; font-stretch: 125%;
  font-size: clamp(1.3rem, 2.3vw, 1.85rem);
}
.pill--green { background: #d4d4d8; color: #0a0a0a; }
.pill--pink { background: #0a0a0a; color: #fff; }
.pill--black {
  background: #1c1c1c; color: #a6ff00;
  font-family: 'Archivo Variable', sans-serif; font-weight: 800; font-stretch: 125%;
  font-size: clamp(1.3rem, 2.3vw, 1.85rem);
}
@media (pointer: coarse) {
  .pill { cursor: default; }
}
</style>