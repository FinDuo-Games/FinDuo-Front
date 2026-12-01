<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ChevronDown, Info, MapPin, Mic, MicOff, Monitor, Clock } from 'lucide-vue-next'
import type { Card, Presence } from '@/domain/types'
import type { Compatibility } from '@/domain/compatibility'
import { SIZE_LABEL, gameById } from '@/domain/games'
import Slots from '@/shared/components/Slots.vue'
import CompatibilityBadge from '@/shared/components/CompatibilityBadge.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import WhyMatch from '@/shared/components/WhyMatch.vue'
import { animate, haptic, reduceMotion } from '@/shared/lib/motion'

const props = defineProps<{
  card: Card
  active: boolean
  depth: number
  lift?: number
  enterFrom?: 'like' | 'pass' | null
  compat?: Compatibility
  presence?: Presence
  plus?: boolean
}>()
const emit = defineEmits<{ decide: [decision: 'like' | 'pass']; progress: [value: number]; upgrade: [] }>()

const game = computed(() => gameById(props.card.game))
const free = computed(() => props.card.size - props.card.members.length)
const isGroup = computed(() => props.card.kind === 'group')
const photos = computed(() => props.card.members.map((m) => m.photo).slice(0, 4))
const failed = ref<Record<number, boolean>>({})

const open = ref(false)

/* ---------- arrastar, com física de mola (Motion) ---------- */
const THRESHOLD = 110
const FLICK = 650 // px/s: um peteleco rápido já decide, mesmo curto
const pos = reactive({ x: 0, y: 0 })
const dragging = ref(false)
const animating = ref(false)
const leaving = ref<'like' | 'pass' | null>(null)
let startX = 0
let startY = 0
let pointerId: number | null = null
let samples: { x: number; t: number }[] = []
let running: { stop: () => void } | null = null

function stopRunning() { running?.stop(); running = null; animating.value = false }

function down(e: PointerEvent) {
  if (!props.active || leaving.value) return
  if ((e.target as HTMLElement).closest('button, a, .details')) return
  stopRunning()
  pointerId = e.pointerId
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  startX = e.clientX - pos.x
  startY = e.clientY - pos.y / 0.25
  samples = [{ x: e.clientX, t: e.timeStamp }]
  dragging.value = true
}
function move(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== pointerId) return
  pos.x = e.clientX - startX
  pos.y = (e.clientY - startY) * 0.25
  samples.push({ x: e.clientX, t: e.timeStamp })
  if (samples.length > 5) samples.shift()
}
function velocity() {
  const a = samples[0]
  const b = samples[samples.length - 1]
  const dt = (b.t - a.t) / 1000
  return dt > 0 ? (b.x - a.x) / dt : 0
}
function up(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== pointerId) return
  dragging.value = false
  pointerId = null
  const vx = velocity()
  const dir = Math.abs(pos.x) > THRESHOLD ? Math.sign(pos.x) : Math.abs(vx) > FLICK && Math.abs(pos.x) > 20 ? Math.sign(vx) : 0
  if (dir) return fling(dir > 0 ? 'like' : 'pass', vx)
  if (Math.abs(pos.x) < 6 && Math.abs(pos.y) < 6 && e.type === 'pointerup') open.value = !open.value
  springTo(0, 0)
}

function springTo(x: number, y: number) {
  animating.value = true
  const a = animate(pos, { x, y }, reduceMotion() ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 26 })
  running = a
  a.finished.then(() => { if (running === a) { running = null; animating.value = false } })
}

function fling(decision: 'like' | 'pass', vx = 0) {
  if (leaving.value) return
  stopRunning()
  leaving.value = decision
  if (decision === 'like') haptic(15)
  const sign = decision === 'like' ? 1 : -1
  const speed = Math.max(Math.abs(vx), 1400)
  const dist = window.innerWidth + 260 - Math.abs(pos.x)
  animating.value = true
  if (reduceMotion()) return emit('decide', decision)
  const a = animate(pos, { x: sign * (window.innerWidth + 260), y: pos.y + 60 }, { duration: Math.min(0.42, Math.max(0.2, dist / speed)), ease: [0.25, 0.6, 0.4, 1] })
  running = a
  /* se a aba estiver em segundo plano a animação pausa; a decisão não pode ficar presa nela */
  let sent = false
  const send = () => { if (!sent) { sent = true; emit('decide', decision) } }
  a.finished.then(send)
  window.setTimeout(send, 700)
}
defineExpose({ fling })

/* volta do desfazer: entra pelo lado de onde saiu */
onMounted(() => {
  if (!props.enterFrom || reduceMotion()) return
  pos.x = (props.enterFrom === 'like' ? 1 : -1) * (window.innerWidth + 120)
  pos.y = 40
  springTo(0, 0)
})
onBeforeUnmount(() => running?.stop())

/* conta pro deck o quanto já arrastou, pra carta de trás crescer junto */
watch(() => pos.x, (x) => { if (props.active) emit('progress', Math.min(1, Math.abs(x) / THRESHOLD)) })

const style = computed(() => {
  if (!props.active) {
    const d = Math.max(0, props.depth - (props.depth === 1 ? props.lift ?? 0 : 0))
    return { transform: `translateY(${d * 8}px) scale(${1 - d * 0.04})` }
  }
  return { transform: `translate(${pos.x}px, ${pos.y}px) rotate(${pos.x / 20}deg)` }
})
const likeOpacity = computed(() => Math.min(1, Math.max(0, pos.x / THRESHOLD)))
const passOpacity = computed(() => Math.min(1, Math.max(0, -pos.x / THRESHOLD)))
</script>

<template>
  <article
    class="card"
    :class="{ 'is-dragging': dragging || animating, 'is-active': active, 'is-open': open }"
    :style="style"
    :aria-hidden="active ? undefined : 'true'"
    :aria-label="active ? `${card.name}, ${game?.name}` : undefined"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
  >
    <!-- foto: jogador = retrato; grupo = mosaico dos membros -->
    <div class="photo" :class="`photo--n${photos.length}`">
      <template v-for="(src, i) in photos" :key="i">
        <img v-if="!failed[i]" :src="src" alt="" draggable="false" @error="failed[i] = true" />
        <span v-else class="photo-fallback">{{ card.members[i]?.tag.slice(0, 2).toUpperCase() }}</span>
      </template>
    </div>
    <div class="shade" aria-hidden="true" />

    <span class="stamp stamp--like" :style="{ opacity: likeOpacity }" aria-hidden="true">BORA</span>
    <span class="stamp stamp--pass" :style="{ opacity: passOpacity }" aria-hidden="true">PASSO</span>


    <div class="info">
      <div class="pill-row">
        <span class="pill">{{ game?.name }}</span>
        <span class="pill">
          <template v-if="isGroup">{{ free }} {{ free === 1 ? 'vaga' : 'vagas' }}</template>
          <template v-else>Procura {{ SIZE_LABEL[card.size].toLowerCase() }}</template>
        </span>
        <CompatibilityBadge v-if="compat" :score="compat.score" glass class="pill-compat" />
      </div>
      <div class="title-row">
        <div class="title">
          <h2 class="name">{{ card.name }}</h2>
          <p class="sub">
            <span class="rank">{{ card.rank }}</span>
            <span aria-hidden="true">·</span>
            {{ isGroup ? `Grupo de ${SIZE_LABEL[card.size].toLowerCase()}` : card.roles.join(', ') }}
          </p>
          <p class="where">
            <MapPin :size="14" aria-hidden="true" /> {{ card.region }}
            <StatusIndicator v-if="presence" :status="presence" label class="where-status" />
          </p>
          <p v-if="compat?.reasons[0] && !open" class="top-reason">{{ compat.reasons[0] }}</p>
        </div>
        <button class="info-btn" :aria-expanded="open" :aria-label="open ? 'Fechar detalhes' : 'Ver detalhes'" @click="open = !open">
          <component :is="open ? ChevronDown : Info" :size="20" aria-hidden="true" />
        </button>
      </div>

      <Slots v-if="isGroup && !open" :size="card.size" :members="card.members" :px="34" />

      <div v-if="open" class="details">
        <p class="bio">{{ card.bio }}</p>
        <WhyMatch v-if="compat" :compat="compat" :plus="!!plus" dark @upgrade="emit('upgrade')" />
        <div class="block">
          <h3 class="label">Procura</h3>
          <ul class="tags">
            <li v-for="w in card.wants" :key="w" class="tag tag--want">{{ w }}</li>
          </ul>
        </div>
        <ul class="facts">
          <li><Clock :size="16" aria-hidden="true" /> {{ card.schedule.join(', ') }}</li>
          <li><Monitor :size="16" aria-hidden="true" /> {{ card.platform }}</li>
          <li><component :is="card.mic ? Mic : MicOff" :size="16" aria-hidden="true" /> {{ card.mic ? 'Com mic' : 'Só chat' }}</li>
          <li><span class="dot" aria-hidden="true" /> {{ card.vibe }}</li>
        </ul>
        <div v-if="isGroup" class="block">
          <h3 class="label">No grupo</h3>
          <ul class="members">
            <li v-for="m in card.members" :key="m.id">
              <img :src="m.photo" alt="" draggable="false" />
              <span><strong>{{ m.tag }}</strong> {{ m.role }} · {{ m.rank }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--color-surface-2);
  box-shadow: var(--shadow-card);
  touch-action: pan-y;
  user-select: none;
  transition: transform var(--dur-short) var(--ease-out);
  will-change: transform;
  isolation: isolate;
}
.card:not(.is-active) { pointer-events: none; filter: brightness(0.7); transition: transform 180ms var(--ease-out), filter var(--dur-short); }
.card.is-active { cursor: grab; }
.card.is-dragging { cursor: grabbing; transition: none; }

/* foto */
.photo { position: absolute; inset: 0; display: grid; gap: 2px; z-index: -2; background: var(--color-surface-3); }
.photo img, .photo-fallback { width: 100%; height: 100%; object-fit: cover; display: block; min-height: 0; }
.photo-fallback { display: grid; place-items: center; font-size: 3rem; font-weight: 800; color: rgb(255 255 255 / 0.5); background: var(--gradient-brand); }
.photo--n2 { grid-template-columns: 1fr 1fr; }
.photo--n3 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
.photo--n3 > :first-child { grid-row: span 2; }
.photo--n4 { grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }

.shade {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: linear-gradient(to bottom, rgb(0 0 0 / 0.55) 0%, transparent 20%, transparent 42%, rgb(0 0 0 / 0.8) 70%, rgb(0 0 0 / 0.97) 100%);
  transition: background var(--dur-short);
}
.is-open .shade { background: rgb(0 0 0 / 0.78); }

/* carimbos */
.stamp {
  position: absolute; top: calc(var(--topbar-h) + 4rem); z-index: 3;
  padding: var(--space-2xs) var(--space-md);
  border: 3px solid currentColor;
  border-radius: var(--radius-sm);
  font-size: var(--text-2xl);
  font-weight: 800;
  letter-spacing: 0.06em;
  pointer-events: none;
}
.stamp--like { left: var(--space-lg); color: var(--color-like); rotate: -14deg; }
.stamp--pass { right: var(--space-lg); color: var(--color-pass); rotate: 14deg; }

.pill-row { flex: none; display: flex; gap: var(--space-xs); flex-wrap: wrap; }
.pill {
  padding: var(--space-2xs) var(--space-sm);
  border-radius: var(--radius-full);
  background: rgb(255 255 255 / 0.16);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  font-size: var(--text-xs);
  font-weight: 600;
  color: #fff;
}

/* texto */
.info {
  position: absolute; left: 0; right: 0; bottom: 0;
  display: flex; flex-direction: column; justify-content: flex-end; gap: var(--space-sm);
  padding: var(--space-lg) var(--space-lg) calc(var(--tabbar-space) + 5.75rem);
  color: #fff;
}
.is-open .info { top: calc(var(--topbar-h) + env(safe-area-inset-top) + 3rem); }
.title-row, .slots { flex: none; }
.title-row { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-sm); }
.title { min-width: 0; display: grid; gap: var(--space-3xs); }
.name { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; line-height: 1.05; }
.sub { display: flex; flex-wrap: wrap; gap: var(--space-2xs) var(--space-xs); font-size: var(--text-md); color: rgb(255 255 255 / 0.9); }
.rank { font-weight: 700; }
.where { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--space-2xs); font-size: var(--text-sm); color: rgb(255 255 255 / 0.72); }
.where-status { margin-left: var(--space-xs); --ring: transparent; }
.where-status :deep(.status-label) { color: rgb(255 255 255 / 0.85); }
.top-reason { font-size: var(--text-sm); font-weight: 600; color: #bbf7d0; }
.pill-compat { margin-left: auto; }

.info-btn {
  flex: none;
  width: 2.5rem; height: 2.5rem;
  display: grid; place-items: center;
  border: 0; border-radius: var(--radius-btn);
  background: rgb(255 255 255 / 0.18);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #fff; cursor: pointer;
  transition: background-color var(--dur-micro);
}
.info-btn:hover { background: rgb(255 255 255 / 0.28); }

.details { flex: 0 1 auto; display: grid; align-content: start; gap: var(--space-md); overflow-y: auto; min-height: 0; touch-action: pan-y; padding-top: var(--space-xs); animation: up var(--dur-short) var(--ease-out); }
.bio { color: rgb(255 255 255 / 0.9); line-height: 1.55; }
.block { display: grid; gap: var(--space-xs); }
.label { font-size: var(--text-xs); font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: rgb(255 255 255 / 0.6); }
.tag--want { background: rgb(255 255 255 / 0.14); color: #fff; }
.facts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-xs) var(--space-md); font-size: var(--text-sm); color: rgb(255 255 255 / 0.88); }
.facts li { display: flex; align-items: center; gap: var(--space-xs); min-width: 0; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--gradient-brand); margin-inline: 4px; }
.members { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-xs); font-size: var(--text-sm); }
.members li { display: flex; align-items: center; gap: var(--space-sm); color: rgb(255 255 255 / 0.75); }
.members img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
.members strong { color: #fff; font-weight: 600; }

@keyframes up { from { opacity: 0; transform: translateY(12px); } }

@media (prefers-reduced-motion: reduce) {
  .card { transition: none; }
}
</style>
