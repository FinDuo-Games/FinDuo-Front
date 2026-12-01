<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { gsap } from 'gsap'
import { Clock, MapPin, Mic, MicOff, RotateCcw } from 'lucide-vue-next'
import { PLAYERS } from './data'

/**
 * Crachás da squad pendurados num fio: balançam quando o mouse passa e viram quando clica,
 * mostrando o convite atrás. Física de pêndulo simples, sem biblioteca.
 */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const n = PLAYERS.length
/* altura do fio em cada ponto: a mesma curva do <path> (Q com controle em y=160) */
const sag = (t: number) => 16 + 288 * t * (1 - t)

const state = reactive(PLAYERS.map(() => ({ a: 0, v: 0, flipped: false })))
const root = ref<HTMLElement>()
const pivots: HTMLElement[] = []

/** Grade de "QR" decorativa, sempre igual pro mesmo jogador. */
function qr(seed: string) {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return Array.from({ length: 81 }, (_, i) => {
    const x = i % 9, y = Math.floor(i / 9)
    const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5)
    /* cantos de QR: quadradinho vazado */
    if (corner) return !(x % 6 === 1 && y % 6 === 1)
    h = (h * 1103515245 + 12345) >>> 0
    return (h >> 16) % 2 === 0
  })
}
const codes = PLAYERS.map((p) => qr(p.tag))

function flip(i: number) {
  state[i].flipped = !state[i].flipped
  if (!reduced) state[i].v += (state[i].flipped ? 1 : -1) * 2.2
}

let lastX = 0
let raf = 0
let running = false
function pointer(e: PointerEvent) {
  if (reduced || e.pointerType === 'touch') return
  const dx = e.clientX - lastX
  lastX = e.clientX
  pivots.forEach((el, i) => {
    const r = el.getBoundingClientRect()
    if (e.clientY < r.top || e.clientY > r.bottom + 20) return
    const cx = r.left + r.width / 2
    const near = 1 - Math.min(1, Math.abs(e.clientX - cx) / (r.width * 0.75))
    if (near > 0) state[i].v += dx * 0.035 * near
  })
}

function tick() {
  for (const s of state) {
    /* mola puxando pro centro + atrito */
    s.v += -s.a * 0.022 - s.v * 0.035
    s.a += s.v
    s.a = Math.max(-38, Math.min(38, s.a))
  }
  pivots.forEach((el, i) => { el.style.rotate = `${state[i].a}deg` })
  raf = requestAnimationFrame(tick)
}

let io: IntersectionObserver | undefined
let dropped = false
onMounted(() => {
  if (!root.value || reduced) return
  io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) {
      running = true
      tick()
      if (!dropped) {
        dropped = true
        state.forEach((s, i) => { s.a = (i % 2 ? 1 : -1) * (14 + Math.random() * 10) })
        gsap.from(pivots, { y: -420, duration: 1.1, ease: 'back.out(1.4)', stagger: 0.08 })
      }
    } else if (!e.isIntersecting && running) {
      running = false
      cancelAnimationFrame(raf)
    }
  }, { threshold: 0.2 })
  io.observe(root.value)
})
onBeforeUnmount(() => { io?.disconnect(); cancelAnimationFrame(raf) })
</script>

<template>
  <div ref="root" class="line" @pointermove="pointer">
    <svg class="wire" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M -10 16 Q 500 160 1010 16" fill="none" stroke="#8a857c" stroke-width="1.5" vector-effect="non-scaling-stroke" />
    </svg>
    <ul class="badges">
      <li
        v-for="(p, i) in PLAYERS"
        :key="p.id"
        :ref="(el) => { pivots[i] = el as HTMLElement }"
        class="pivot"
        :style="{ left: `${((i + 0.5) / n) * 100}%`, top: `${sag((i + 0.5) / n)}px` }"
      >
        <span class="clip" aria-hidden="true" />
        <button
          type="button"
          class="crach"
          :class="{ 'crach--flipped': state[i].flipped }"
          :aria-pressed="state[i].flipped"
          :aria-label="`${p.tag}: ${state[i].flipped ? 'ver frente do crachá' : 'ver convite da squad'}`"
          @click="flip(i)"
        >
          <span class="face face--front">
            <span class="face-top"><span>{{ p.gameName }}</span><span>{{ p.rank }}</span></span>
            <span class="portrait"><img :src="p.photo" alt="" loading="lazy" draggable="false" /></span>
            <strong class="crach-tag">{{ p.tag }}</strong>
            <span class="role">{{ p.role }}</span>
            <span class="face-bottom"><span>Ver convite</span><i aria-hidden="true" /></span>
          </span>
          <span class="face face--back">
            <span class="back-head">
              <img :src="p.photo" alt="" loading="lazy" draggable="false" />
              <span><strong>{{ p.tag }}</strong><small>Convite pra squad</small></span>
            </span>
            <span class="back-rows">
              <span><MapPin :size="13" aria-hidden="true" />{{ p.region }}</span>
              <span><Clock :size="13" aria-hidden="true" />{{ p.hours }}</span>
              <span><component :is="p.mic ? Mic : MicOff" :size="13" aria-hidden="true" />{{ p.mic ? 'Joga com mic' : 'Sem mic, só chat' }}</span>
            </span>
            <span class="back-foot">
              <span class="qr" aria-hidden="true"><i v-for="(on, k) in codes[i]" :key="k" :class="{ on }" /></span>
              <span class="back-code">FD-{{ p.tag.slice(0, 3).toUpperCase() }}{{ p.compat }}<small><RotateCcw :size="11" aria-hidden="true" />virar</small></span>
            </span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.line { position: relative; height: clamp(24rem, 30vw, 30rem); touch-action: pan-y; }
.wire { position: absolute; left: 0; top: 0; width: 100%; height: 100px; overflow: visible; }
.badges { list-style: none; margin: 0; padding: 0; }
.pivot {
  position: absolute;
  width: clamp(9.5rem, 15vw, 12.5rem);
  translate: -50% 0;
  transform-origin: 50% 0;
  display: grid; justify-items: center;
  will-change: rotate;
}
/* arame e presilha */
.clip {
  width: 10px; height: 34px;
  border: 1.5px solid #8a857c;
  border-bottom: 0;
  border-radius: 5px 5px 0 0;
  margin-bottom: -2px;
}
.crach {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4.2;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transform-style: preserve-3d;
  transition: transform 900ms cubic-bezier(0.3, 1.3, 0.4, 1);
  font: inherit; color: inherit; text-align: left;
}
.crach--flipped { transform: rotateY(180deg); }
.crach:focus-visible { outline: 1px solid #7c3aed; outline-offset: 5px; border-radius: 4px; }
.face {
  position: absolute; inset: 0;
  display: flex; flex-direction: column;
  padding: 0.65rem;
  border-radius: 4px;
  backface-visibility: hidden;
  box-shadow: 0 30px 50px -30px rgb(18 17 21 / 0.55), 0 0 0 1px rgb(18 17 21 / 0.08);
}
.face--front { background: #fbfaf7; color: #121115; }
.face-top, .face-bottom, .role, .back-head small, .back-rows, .back-code {
  font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
  font-size: 0.62rem;
}
.face-top, .face-bottom { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; color: #8a857c; }
.face-top span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.face-top span:last-child { color: #7c3aed; flex: none; }
.portrait {
  flex: 1; min-height: 0;
  margin: 0.5rem 0;
  border-radius: 2px;
  overflow: hidden;
  background: #b9a3f5;
}
.portrait img { width: 100%; height: 100%; object-fit: cover; mix-blend-mode: multiply; filter: grayscale(1) contrast(1.1) brightness(1.05); }
.crach-tag {
  font-family: 'Instrument Serif', 'Times New Roman', serif;
  font-weight: 400;
  font-size: 1.5rem;
  line-height: 1;
  letter-spacing: -0.015em;
}
.role { color: #57534e; margin: 0.15rem 0 0.5rem; }
.face-bottom { padding-top: 0.45rem; border-top: 1px solid rgb(18 17 21 / 0.1); }
.face-bottom i { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: #7c3aed; }

/* verso: papel lilás, como crachá de evento */
.face--back {
  transform: rotateY(180deg);
  background: #ddd6fe;
  color: #1e1038;
  justify-content: space-between;
}
.back-head { display: flex; gap: 0.55rem; align-items: center; }
.back-head img { width: 2.2rem; height: 2.2rem; border-radius: 2px; object-fit: cover; filter: grayscale(1); }
.back-head span { display: grid; line-height: 1.1; }
.back-head strong { font-family: 'Instrument Serif', 'Times New Roman', serif; font-weight: 400; font-size: 1.25rem; }
.back-head small { color: #5b21b6; }
.back-rows { display: grid; gap: 0.35rem; }
.back-rows span { display: flex; align-items: center; gap: 0.4rem; }
.back-rows svg { color: #5b21b6; flex: none; }
.back-foot { display: flex; align-items: end; justify-content: space-between; gap: 0.4rem; }
.qr { display: grid; grid-template-columns: repeat(9, 1fr); width: 3.3rem; aspect-ratio: 1; padding: 3px; background: #fbfaf7; border-radius: 2px; }
.qr i.on { background: #1e1038; }
.back-code { display: grid; justify-items: end; gap: 0.1rem; font-variant-numeric: tabular-nums; }
.back-code small { display: inline-flex; align-items: center; gap: 2px; color: #6d5a99; }

@media (max-width: 47.99rem) {
  .line { height: 26rem; }
  .pivot { width: 6.9rem; }
  .pivot:nth-child(n + 4) { display: none; }
  /* no celular ficam 3 crachás, então reposiciona no fio */
  .pivot:nth-child(1) { left: 18% !important; top: 58px !important; }
  .pivot:nth-child(2) { left: 50% !important; top: 88px !important; }
  .pivot:nth-child(3) { left: 82% !important; top: 58px !important; }
  .crach-tag { font-size: 1.15rem; }
}
</style>