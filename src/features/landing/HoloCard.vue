<script setup lang="ts">
import { reactive } from 'vue'
import type { LandingPlayer } from './data'

/** Card de jogador estilo figurinha impressa: inclina com o mouse e tem um brilho perolado discreto. */
const props = defineProps<{ player: LandingPlayer; tilt?: boolean }>()

const t = reactive({ rx: 0, ry: 0, mx: 50, my: 50, on: false })

function move(e: PointerEvent) {
  if (!props.tilt || e.pointerType === 'touch') return
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const px = (e.clientX - r.left) / r.width
  const py = (e.clientY - r.top) / r.height
  t.rx = (0.5 - py) * 14
  t.ry = (px - 0.5) * 18
  t.mx = px * 100
  t.my = py * 100
  t.on = true
}
function leave() {
  Object.assign(t, { rx: 0, ry: 0, mx: 50, my: 50, on: false })
}
</script>

<template>
  <div class="holo-wrap" @pointermove="move" @pointerleave="leave">
    <article
      class="holo"
      :class="{ 'holo--on': t.on }"
      :style="{ '--rx': `${t.rx}deg`, '--ry': `${t.ry}deg`, '--mx': `${t.mx}%`, '--my': `${t.my}%` }"
      :aria-label="`Card de ${player.tag}, ${player.role} de ${player.gameName}, ${player.rank}`"
    >
      <header class="holo-head">
        <span>{{ player.gameName }}</span>
        <span>{{ player.rank }}</span>
      </header>
      <div class="holo-art">
        <img :src="player.photo" alt="" loading="lazy" draggable="false" />
      </div>
      <div class="holo-info">
        <strong class="holo-name">{{ player.tag }}</strong>
        <span class="holo-role">{{ player.role }}<template v-if="player.mic"> · com mic</template></span>
      </div>
      <dl class="holo-stats">
        <div><dt>Reputação</dt><dd>{{ player.rep }}</dd></div>
        <div><dt>Compatível</dt><dd>{{ player.compat }}%</dd></div>
        <div><dt>Sequência</dt><dd>{{ player.streak }}d</dd></div>
      </dl>
      <span class="holo-sheen" aria-hidden="true" />
      <span class="holo-glare" aria-hidden="true" />
    </article>
  </div>
</template>

<style scoped>
.holo-wrap { perspective: 1000px; }
.holo {
  position: relative;
  width: 100%;
  aspect-ratio: 5 / 7;
  padding: 0.7rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  background: #121016;
  color: #fff;
  font-family: 'Archivo Variable', ui-sans-serif, system-ui, sans-serif;
  clip-path: polygon(0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 22px 100%, 0 calc(100% - 22px));
  transform: rotateX(var(--rx)) rotateY(var(--ry));
  transform-style: preserve-3d;
  transition: transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1);
  overflow: hidden;
  user-select: none;
}
/* contorno roxo seguindo o canto cortado */
.holo::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: #7c3aed;
  clip-path: polygon(evenodd, 0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 22px 100%, 0 calc(100% - 22px), 0 0, 2px 2px, 2px calc(100% - 22.8px), 22.8px calc(100% - 2px), calc(100% - 2px) calc(100% - 2px), calc(100% - 2px) 22.8px, calc(100% - 22.8px) 2px, 2px 2px);
}
.holo--on { transition: transform 90ms linear; }

.holo-head, .holo-role, .holo-stats dt {
  font-stretch: 72%;
  font-weight: 800;
  font-size: 0.7rem;
  text-transform: uppercase;
  color: #9b6cff;
}
.holo-head { position: absolute; z-index: 1; top: 0.7rem; left: 0.7rem; right: 0.7rem; display: flex; justify-content: space-between; align-items: start; }
.holo-head span { padding: 0.2rem 0.45rem; background: #09090b; color: #fff; }
.holo-head span:last-child { background: #7c3aed; }

.holo-art {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #7c3aed;
}
.holo-art img {
  width: 100%; height: 100%;
  object-fit: cover;
  mix-blend-mode: multiply;
  filter: grayscale(1) contrast(1.2) brightness(1.1);
}

.holo-info { display: grid; gap: 0.15rem; }
.holo-name {
  font-family: 'Anton', Impact, sans-serif;
  font-weight: 400;
  font-size: clamp(1.9rem, 2.8vw, 2.4rem);
  line-height: 0.95;
  text-transform: uppercase;
}
.holo-stats {
  margin: 0;
  display: grid; grid-template-columns: repeat(3, 1fr);
  border-top: 1px solid rgb(255 255 255 / 0.12);
  padding-top: 0.5rem;
}
.holo-stats div { display: grid; gap: 0.05rem; }
.holo-stats div + div { padding-left: 0.6rem; border-left: 1px solid rgb(255 255 255 / 0.1); }
.holo-stats dt { order: 2; color: #71717a; font-size: 0.62rem; }
.holo-stats dd { margin: 0; font-family: 'Anton', Impact, sans-serif; font-size: 1.3rem; line-height: 1.1; font-variant-numeric: tabular-nums; }

/* brilho holográfico: aparece só quando o card inclina */
.holo-sheen, .holo-glare { position: absolute; inset: 0; pointer-events: none; }
.holo-sheen {
  background: linear-gradient(115deg, transparent 20%, #b794ff 38%, #7ee8ff 50%, #ff9bd2 62%, transparent 80%);
  background-size: 250% 250%;
  background-position: var(--mx) var(--my);
  mix-blend-mode: color-dodge;
  opacity: 0;
  transition: opacity 500ms;
}
.holo-glare {
  background: radial-gradient(circle at var(--mx) var(--my), rgb(255 255 255 / 0.35), transparent 50%);
  mix-blend-mode: overlay;
  opacity: 0;
  transition: opacity 500ms;
}
.holo--on .holo-sheen { opacity: 0.35; }
.holo--on .holo-glare { opacity: 1; }

@media (prefers-reduced-motion: reduce) {
  .holo { transform: none; }
}
</style>