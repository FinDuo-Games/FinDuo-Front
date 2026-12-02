<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { gsap } from 'gsap'
import { Heart, X } from 'lucide-vue-next'
import HoloCard from './HoloCard.vue'
import { PLAYERS } from './data'

/** Pilha de cards que dá pra arrastar: direita é "bora", esquerda é "passa". Sozinha, ela troca de card a cada pouco. */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const order = ref(PLAYERS.map((_, i) => i))
const visible = computed(() => order.value.slice(0, 3).map((i, depth) => ({ p: PLAYERS[i], depth })))
const drag = reactive({ x: 0, y: 0, active: false, start: { x: 0, y: 0 } })
const busy = ref(false)
const root = ref<HTMLElement>()
const last = ref<'like' | 'pass' | null>(null)

const hint = computed(() => Math.max(-1, Math.min(1, drag.x / 120)))

function down(e: PointerEvent) {
  if (busy.value) return
  drag.active = true
  drag.start = { x: e.clientX - drag.x, y: e.clientY - drag.y }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  pause()
}
function move(e: PointerEvent) {
  if (!drag.active) return
  drag.x = e.clientX - drag.start.x
  drag.y = (e.clientY - drag.start.y) * 0.4
}
function up() {
  if (!drag.active) return
  drag.active = false
  if (Math.abs(drag.x) > 110) fling(drag.x > 0 ? 'like' : 'pass')
  else gsap.to(drag, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.55)' })
  resume()
}

function fling(dir: 'like' | 'pass') {
  if (busy.value) return
  busy.value = true
  last.value = dir
  const sign = dir === 'like' ? 1 : -1
  gsap.to(drag, {
    x: sign * (window.innerWidth * 0.6 + 300),
    y: drag.y - 40,
    duration: reduced ? 0 : 0.55,
    ease: 'power2.in',
    onComplete() {
      order.value = [...order.value.slice(1), order.value[0]]
      drag.x = 0
      drag.y = 0
      busy.value = false
    },
  })
}

/* troca sozinha enquanto a seção está na tela e ninguém está mexendo */
let timer: number | undefined
let inView = false
let hovering = false
function schedule() {
  clearTimeout(timer)
  if (reduced || !inView || hovering) return
  timer = window.setTimeout(() => {
    fling(Math.random() > 0.3 ? 'like' : 'pass')
    schedule()
  }, 3200)
}
function pause() { hovering = true; clearTimeout(timer) }
function resume() { hovering = false; schedule() }

let io: IntersectionObserver | undefined
onMounted(() => {
  io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; schedule() }, { threshold: 0.4 })
  if (root.value) io.observe(root.value)
})
onBeforeUnmount(() => { clearTimeout(timer); io?.disconnect() })

function cardStyle(depth: number) {
  if (depth === 0) {
    return {
      transform: `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x * 0.06}deg)`,
      transition: drag.active || busy.value || drag.x !== 0 ? 'none' : undefined,
      zIndex: 3,
    }
  }
  const tilt = depth === 1 ? 4 : -5
  return {
    transform: `translate(${depth * 14}px, ${depth * 10}px) scale(${1 - depth * 0.05}) rotate(${tilt}deg)`,
    zIndex: 3 - depth,
  }
}
</script>

<template>
  <div ref="root" class="deck" @pointerenter="pause" @pointerleave="resume">
    <div class="deck-stack">
      <div
        v-for="c in visible"
        :key="c.p.id"
        class="deck-card"
        :class="{ 'deck-card--top': c.depth === 0 }"
        :style="cardStyle(c.depth)"
        @pointerdown="c.depth === 0 && down($event)"
        @pointermove="c.depth === 0 && move($event)"
        @pointerup="up"
        @pointercancel="up"
      >
        <HoloCard :player="c.p" :tilt="c.depth === 0 && !drag.active" />
        <template v-if="c.depth === 0">
          <span class="stamp stamp--like" :style="{ opacity: Math.max(0, hint) }" aria-hidden="true">bora</span>
          <span class="stamp stamp--pass" :style="{ opacity: Math.max(0, -hint) }" aria-hidden="true">passa</span>
        </template>
      </div>
    </div>
    <div class="deck-actions">
      <button type="button" class="deck-btn deck-btn--pass" aria-label="Passar" @click="fling('pass')"><X :size="20" :stroke-width="2.4" /></button>
      <p class="deck-hint" aria-live="polite">
        <template v-if="last === 'like'">Curtiu. Se rolar de volta, vira match.</template>
        <template v-else-if="last === 'pass'">Passou. Próximo card.</template>
        <template v-else>Arrasta pro lado ou usa os botões</template>
      </p>
      <button type="button" class="deck-btn deck-btn--like" aria-label="Curtir" @click="fling('like')"><Heart :size="20" :stroke-width="2.4" /></button>
    </div>
  </div>
</template>

<style scoped>
.deck { display: grid; justify-items: center; gap: 2rem; }
.deck-stack { position: relative; width: min(19rem, 76vw); aspect-ratio: 5 / 7; }
.deck-card {
  position: absolute; inset: 0;
  transition: transform 800ms cubic-bezier(0.2, 0.9, 0.25, 1.1);
  touch-action: pan-y;
}
.deck-card--top { cursor: grab; }
.deck-card--top:active { cursor: grabbing; }
.stamp {
  position: absolute; top: 14%;
  padding: 0.15rem 0.8rem 0;
  border: 3px solid currentColor;
  font-family: 'Archivo Variable', sans-serif; font-stretch: 125%; font-weight: 800;
  font-size: 2.6rem;
  line-height: 1.05;
  text-transform: uppercase;
  pointer-events: none;
}
.stamp--like { left: 8%; background: #a6ff00; color: #0a0a0a; rotate: -12deg; }
.stamp--pass { right: 8%; background: #fff; color: #0a0a0a; rotate: 12deg; }

.deck-actions { display: flex; align-items: center; gap: 1.2rem; }
.deck-btn {
  display: grid; place-items: center;
  width: 3.4rem; height: 3.4rem;
  border: 0;
  background: #1a1a1a;
  color: #f4f4f5;
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px));
  cursor: pointer;
  transition: background-color 200ms, color 200ms, transform 200ms;
}
.deck-btn:hover { background: #fff; color: #0a0a0a; }
.deck-btn:active { transform: scale(0.94); }
.deck-btn--like { background: #a6ff00; color: #0a0a0a; }
.deck-btn--like:hover { background: #fff; color: #0a0a0a; }
.deck-hint {
  width: min(14rem, 38vw); text-align: center;
  font-stretch: 72%;
  font-weight: 700;
  font-size: 0.78rem;
  text-transform: uppercase;
  color: #a1a1aa;
}</style>