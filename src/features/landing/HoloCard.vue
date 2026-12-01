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
  --paper: #efece5;
  --ink: #121115;
  position: relative;
  width: 100%;
  aspect-ratio: 5 / 7;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  border-radius: 6px;
  background: var(--paper);
  color: var(--ink);
  font-family: 'Geist Variable', ui-sans-serif, system-ui, sans-serif;
  box-shadow: 0 40px 80px -40px rgb(0 0 0 / 0.9), 0 0 0 1px rgb(0 0 0 / 0.08);
  transform: rotateX(var(--rx)) rotateY(var(--ry));
  transform-style: preserve-3d;
  transition: transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1);
  overflow: hidden;
  user-select: none;
}
.holo--on { transition: transform 90ms linear; }

.holo-head, .holo-role, .holo-stats dt {
  font-family: 'JetBrains Mono Variable', ui-monospace, monospace;
  font-size: 0.66rem;
  color: #6b6760;
}
.holo-head { display: flex; justify-content: space-between; }
.holo-head span:last-child { color: #7c3aed; }

.holo-art {
  position: relative;
  flex: 1;
  min-height: 0;
  border-radius: 3px;
  overflow: hidden;
  background: #b9a3f5;
}
.holo-art img {
  width: 100%; height: 100%;
  object-fit: cover;
  mix-blend-mode: multiply;
  filter: grayscale(1) contrast(1.1) brightness(1.05);
}

.holo-info { display: grid; gap: 0.1rem; }
.holo-name {
  font-family: 'Instrument Serif', 'Times New Roman', serif;
  font-weight: 400;
  font-size: clamp(1.9rem, 2.8vw, 2.3rem);
  line-height: 0.95;
  letter-spacing: -0.02em;
}
.holo-stats {
  margin: 0;
  display: grid; grid-template-columns: repeat(3, 1fr);
  border-top: 1px solid rgb(18 17 21 / 0.15);
  padding-top: 0.55rem;
}
.holo-stats div { display: grid; gap: 0.1rem; }
.holo-stats div + div { padding-left: 0.6rem; border-left: 1px solid rgb(18 17 21 / 0.12); }
.holo-stats dt { order: 2; }
.holo-stats dd { margin: 0; font-size: 1.05rem; font-weight: 500; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }

/* brilho perolado: aparece de leve só quando o card inclina */
.holo-sheen, .holo-glare { position: absolute; inset: 0; pointer-events: none; border-radius: inherit; }
.holo-sheen {
  background: linear-gradient(115deg, transparent 20%, #d8c8ff 38%, #c7f0ff 50%, #ffe3f1 62%, transparent 80%);
  background-size: 250% 250%;
  background-position: var(--mx) var(--my);
  mix-blend-mode: soft-light;
  opacity: 0;
  transition: opacity 500ms;
}
.holo-glare {
  background: radial-gradient(circle at var(--mx) var(--my), rgb(255 255 255 / 0.4), transparent 50%);
  mix-blend-mode: overlay;
  opacity: 0;
  transition: opacity 500ms;
}
.holo--on .holo-sheen { opacity: 0.9; }
.holo--on .holo-glare { opacity: 1; }

@media (prefers-reduced-motion: reduce) {
  .holo { transform: none; }
}
</style>
