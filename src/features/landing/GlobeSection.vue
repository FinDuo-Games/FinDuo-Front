<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import land110 from 'world-atlas/land-110m.json'
import { PLAYERS } from './data'

const SIZE = 1000
const R = 440
const CENTER = SIZE / 2

/** Cidades dos jogadores de demonstração. */
const CITY: Record<string, [number, number]> = {
  'São Paulo': [-46.63, -23.55],
  Curitiba: [-49.27, -25.43],
  'Rio de Janeiro': [-43.17, -22.91],
  Recife: [-34.88, -8.05],
  'Belo Horizonte': [-43.94, -19.92],
}
/** Regiões de servidor onde a partida acontece. */
const REGIONS: { id: string; at: [number, number] }[] = [
  { id: 'US-EAST', at: [-77.4, 38.9] },
  { id: 'US-WEST', at: [-122.3, 37.7] },
  { id: 'EU-WEST', at: [-0.1, 51.5] },
  { id: 'AP-TOKYO', at: [139.7, 35.7] },
  { id: 'AP-SYDNEY', at: [151.2, -33.9] },
  { id: 'ME-DUBAI', at: [55.3, 25.2] },
]
const pins = PLAYERS.map((p, i) => ({ ...p, at: CITY[p.region], spread: (i - 2) * 0.85 }))

const topo = land110 as unknown as Topology<{ land: GeometryCollection }>
const land = feature(topo, topo.objects.land)
const grid = geoGraticule10()

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const root = ref<HTMLElement>()
const svg = ref<SVGSVGElement>()
const landEl = ref<SVGPathElement>()
const gridEl = ref<SVGPathElement>()
const regionEls = ref<SVGGElement[]>([])
const pinEls = ref<SVGGElement[]>([])
const active = ref<string>()

const projection = geoOrthographic().scale(R).translate([CENTER, CENTER]).clipAngle(90).precision(0.6)
const path = geoPath(projection)
const rot = { lambda: 30, phi: -12, speed: 0.06 }

let frame = 0
let visible = true
let dragging: { x: number; y: number; lambda: number; phi: number } | undefined
let io: IntersectionObserver | undefined

function draw() {
  projection.rotate([rot.lambda, rot.phi])
  const centerLonLat: [number, number] = [-rot.lambda, -rot.phi]
  landEl.value?.setAttribute('d', path(land) ?? '')
  gridEl.value?.setAttribute('d', path(grid) ?? '')

  REGIONS.forEach((r, i) => {
    const el = regionEls.value[i]
    if (!el) return
    const front = geoDistance(r.at, centerLonLat) < Math.PI / 2 - 0.05
    const p = projection(r.at)
    el.style.opacity = front && p ? '1' : '0'
    if (p) el.setAttribute('transform', `translate(${p[0]} ${p[1]})`)
  })

  pins.forEach((pin, i) => {
    const el = pinEls.value[i]
    if (!el) return
    const p = projection(pin.at)
    const front = geoDistance(pin.at, centerLonLat) < Math.PI / 2 - 0.08
    el.style.opacity = front && p ? '1' : '0'
    if (!p) return
    /* balão sai pra fora do globo, em leque, pra não encavalar */
    const a = Math.atan2(p[1] - CENTER, p[0] - CENTER) + pin.spread
    const len = 120 + (i % 2) * 50
    const bx = p[0] + Math.cos(a) * len
    const by = p[1] + Math.sin(a) * len
    el.querySelector('line')?.setAttribute('x1', String(p[0]))
    el.querySelector('line')?.setAttribute('y1', String(p[1]))
    el.querySelector('line')?.setAttribute('x2', String(bx))
    el.querySelector('line')?.setAttribute('y2', String(by))
    el.querySelector('.pin-dot')?.setAttribute('transform', `translate(${p[0]} ${p[1]})`)
    el.querySelector('.pin-bubble')?.setAttribute('transform', `translate(${bx} ${by})`)
  })
}

function loop() {
  if (visible && !dragging && !reduced) rot.lambda += rot.speed
  draw()
  frame = requestAnimationFrame(loop)
}

function toSvg(e: PointerEvent) {
  const r = svg.value!.getBoundingClientRect()
  return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE }
}
function onDown(e: PointerEvent) {
  const { x, y } = toSvg(e)
  dragging = { x, y, lambda: rot.lambda, phi: rot.phi }
  svg.value?.setPointerCapture(e.pointerId)
}
function onMove(e: PointerEvent) {
  if (!dragging) return
  const { x, y } = toSvg(e)
  rot.lambda = dragging.lambda + (x - dragging.x) * 0.25
  rot.phi = Math.max(-60, Math.min(60, dragging.phi - (y - dragging.y) * 0.25))
}
function onUp() { dragging = undefined }

onMounted(() => {
  draw()
  frame = requestAnimationFrame(loop)
  io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  if (root.value) io.observe(root.value)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  io?.disconnect()
})
</script>

<template>
  <div ref="root" class="globe">
    <div class="hud" aria-hidden="true">
      <span>ORTHO // 110M</span>
      <span>SCAN // REGIÕES</span>
    </div>
    <svg
      ref="svg"
      class="globe-svg"
      :viewBox="`0 0 ${SIZE} ${SIZE}`"
      role="img"
      aria-label="Globo com as regiões de servidor e jogadores de demonstração"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    >
      <defs>
        <radialGradient id="globe-fill" cx="42%" cy="38%" r="70%">
          <stop offset="0%" stop-color="#1b1b1b" />
          <stop offset="100%" stop-color="#070707" />
        </radialGradient>
        <radialGradient id="globe-rim" cx="50%" cy="50%" r="50%">
          <stop offset="88%" stop-color="#fff" stop-opacity="0" />
          <stop offset="100%" stop-color="#fff" stop-opacity="0.14" />
        </radialGradient>
        <clipPath id="pin-clip"><circle r="34" /></clipPath>
      </defs>

      <circle :cx="CENTER" :cy="CENTER" :r="R + 26" fill="url(#globe-rim)" />
      <circle :cx="CENTER" :cy="CENTER" :r="R" fill="url(#globe-fill)" stroke="rgb(255 255 255 / 0.18)" />
      <path ref="gridEl" class="globe-grid" />
      <path ref="landEl" class="globe-land" />

      <g v-for="(r, i) in REGIONS" :key="r.id" :ref="(el) => { if (el) regionEls[i] = el as SVGGElement }" class="region">
        <circle r="5" class="region-dot" />
        <circle r="5" class="region-ping" />
        <text x="12" y="4">{{ r.id }}</text>
      </g>

      <g
        v-for="(p, i) in pins"
        :key="p.id"
        :ref="(el) => { if (el) pinEls[i] = el as SVGGElement }"
        class="pin"
        :class="{ 'pin--on': active === p.id }"
        @pointerenter="active = p.id"
        @pointerleave="active = undefined"
      >
        <line class="pin-line" />
        <circle r="6" class="pin-dot" />
        <g class="pin-bubble">
          <circle r="40" class="pin-ring" />
          <image :href="p.photo" x="-34" y="-34" width="68" height="68" clip-path="url(#pin-clip)" preserveAspectRatio="xMidYMid slice" />
          <g class="pin-tag" transform="translate(48 -14)">
            <rect width="168" height="46" />
            <text x="10" y="19" class="pin-name">{{ p.tag }}</text>
            <text x="10" y="37" class="pin-meta">{{ p.gameName }} · {{ p.region }}</text>
          </g>
        </g>
      </g>
    </svg>
    <i class="corner" aria-hidden="true" /><i class="corner" aria-hidden="true" /><i class="corner" aria-hidden="true" /><i class="corner" aria-hidden="true" />
  </div>
</template>

<style scoped>
.globe { position: relative; width: min(100%, 52rem); margin: 0 auto; aspect-ratio: 1; }
.globe-svg { width: 100%; height: 100%; overflow: visible; cursor: grab; touch-action: pan-y; user-select: none; }
.globe-svg:active { cursor: grabbing; }
.globe-grid { fill: none; stroke: rgb(255 255 255 / 0.07); stroke-width: 1; }
.globe-land { fill: #d4d4d8; stroke: #d4d4d8; stroke-width: 0.6; }

.region { transition: opacity 300ms; pointer-events: none; }
.region-dot { fill: #a6ff00; }
.region-ping { fill: none; stroke: #a6ff00; stroke-width: 2; transform-box: fill-box; transform-origin: center; animation: ping 2.4s ease-out infinite; }
.region text { font-family: 'JetBrains Mono Variable', ui-monospace, monospace; font-size: 15px; font-weight: 700; fill: #0a0a0a; paint-order: stroke; stroke: #d4d4d8; stroke-width: 4px; }
@keyframes ping { from { transform: scale(1); opacity: 0.9; } to { transform: scale(5); opacity: 0; } }

.pin { transition: opacity 300ms; }
.pin-line { stroke: rgb(255 255 255 / 0.55); stroke-width: 1.2; }
.pin-dot { fill: #a6ff00; stroke: #0a0a0a; stroke-width: 2; }
.pin-ring { fill: #0a0a0a; stroke: rgb(255 255 255 / 0.35); stroke-width: 2; transition: stroke 200ms; }
.pin image { filter: grayscale(1) contrast(1.15); }
.pin-tag { opacity: 0; transition: opacity 200ms; pointer-events: none; }
.pin-tag rect { fill: #a6ff00; }
.pin-name { font-family: 'Archivo Variable', sans-serif; font-stretch: 125%; font-weight: 800; font-size: 16px; text-transform: uppercase; fill: #0a0a0a; }
.pin-meta { font-family: 'JetBrains Mono Variable', monospace; font-size: 11px; fill: #0a0a0a; }
.pin--on .pin-ring { stroke: #a6ff00; }
.pin--on .pin-tag { opacity: 1; }
.pin--on .pin-line { stroke: #a6ff00; }

.hud { position: absolute; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; font-family: 'JetBrains Mono Variable', monospace; font-size: 0.7rem; color: #71717a; pointer-events: none; }
.corner { position: absolute; width: 16px; height: 16px; border: 1px solid #a6ff00; pointer-events: none; }
.corner:nth-of-type(1) { top: 1.6rem; left: 0; border-width: 1px 0 0 1px; }
.corner:nth-of-type(2) { top: 1.6rem; right: 0; border-width: 1px 1px 0 0; }
.corner:nth-of-type(3) { bottom: 0; left: 0; border-width: 0 0 1px 1px; }
.corner:nth-of-type(4) { bottom: 0; right: 0; border-width: 0 1px 1px 0; }

@media (prefers-reduced-motion: reduce) { .region-ping { animation: none; } }
</style>
