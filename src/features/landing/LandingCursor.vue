<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'

/**
 * Cursor que segue o mouse com atraso: cresce em links e mostra um rótulo onde houver data-cursor.
 * Só em mouse de verdade; o cursor do sistema continua aparecendo.
 */
const enabled = window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const el = ref<HTMLElement>()
const label = ref('')

let xTo: ((v: number) => void) | undefined
let yTo: ((v: number) => void) | undefined

function move(e: PointerEvent) {
  xTo?.(e.clientX)
  yTo?.(e.clientY)
}
function over(e: PointerEvent) {
  const t = e.target as HTMLElement | null
  const tagged = t?.closest<HTMLElement>('[data-cursor]')
  const clickable = t?.closest('a, button, [role="button"]')
  label.value = tagged?.dataset.cursor ?? ''
  gsap.to(el.value!, { scale: tagged ? 3.2 : clickable ? 1.8 : 1, duration: 0.45, ease: 'expo.out' })
}

onMounted(() => {
  if (!enabled || !el.value) return
  gsap.set(el.value, { xPercent: -50, yPercent: -50, x: -100, y: -100 })
  xTo = gsap.quickTo(el.value, 'x', { duration: 0.5, ease: 'power3.out' })
  yTo = gsap.quickTo(el.value, 'y', { duration: 0.5, ease: 'power3.out' })
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerover', over, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerover', over)
})
</script>

<template>
  <div v-if="enabled" ref="el" class="cursor" aria-hidden="true">
    <span v-if="label" class="cursor-label">{{ label }}</span>
  </div>
</template>

<style scoped>
.cursor {
  position: fixed; left: 0; top: 0; z-index: 90;
  width: 26px; height: 26px;
  display: grid; place-items: center;
  border: 2px solid #fff;
  pointer-events: none;
  mix-blend-mode: difference;
}
.cursor-label {
  font-family: 'Archivo Variable', ui-sans-serif, sans-serif;
  font-stretch: 72%;
  font-weight: 800;
  font-size: 3.6px;
  text-transform: uppercase;
  color: #fff;
  white-space: nowrap;
}
</style>
