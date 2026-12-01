<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { AlertCircle, CheckCircle2, Info } from 'lucide-vue-next'
import { answerConfirm, confirmState, toasts } from '@/shared/composables/feedback'
import { animate, pop, reduceMotion } from '@/shared/lib/motion'

/** Toasts no topo e o diálogo de confirmação. Montado uma vez no App. */
const dialog = ref<HTMLElement | null>(null)
watch(() => confirmState.open, async (o) => {
  if (!o) return
  await nextTick()
  dialog.value?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
})
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') answerConfirm(false)
}
const enter = (el: Element, done: () => void) => {
  if (reduceMotion()) return done()
  animate(el, { opacity: [0, 1], y: [-16, 0], scale: [0.96, 1] }, { type: 'spring', stiffness: 480, damping: 30 }).finished.then(done)
}
const leave = (el: Element, done: () => void) => {
  if (reduceMotion()) return done()
  animate(el, { opacity: 0, y: -10 }, { duration: 0.16 }).finished.then(done)
}
</script>

<template>
  <Teleport to="body">
    <div class="toasts" aria-live="polite">
      <TransitionGroup :css="false" @enter="enter" @leave="leave">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast--${t.tone}`" :role="t.tone === 'erro' ? 'alert' : 'status'">
          <component :is="t.tone === 'erro' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2" :size="18" aria-hidden="true" />
          <span class="toast-text">{{ t.text }}</span>
          <button v-if="t.action" class="toast-action" @click="t.action.run()">{{ t.action.label }}</button>
        </div>
      </TransitionGroup>
    </div>

    <Transition :css="false" @enter="pop.enter" @leave="pop.leave">
      <div v-if="confirmState.open && confirmState.req" class="confirm-scrim" @click.self="answerConfirm(false)" @keydown="onKey">
        <div ref="dialog" class="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body">
          <h2 id="confirm-title">{{ confirmState.req.title }}</h2>
          <p v-if="confirmState.req.body" id="confirm-body" class="muted">{{ confirmState.req.body }}</p>
          <div class="confirm-actions">
            <button class="btn btn--ghost" data-autofocus @click="answerConfirm(false)">{{ confirmState.req.cancel ?? 'Cancelar' }}</button>
            <button class="btn" :class="{ 'btn--danger-solid': confirmState.req.danger }" @click="answerConfirm(true)">{{ confirmState.req.confirm ?? 'Confirmar' }}</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.toasts {
  position: fixed; z-index: 90; top: calc(env(safe-area-inset-top) + var(--space-sm)); left: 50%; translate: -50% 0;
  width: min(calc(100% - 2 * var(--space-md)), calc(var(--app-width) - 2 * var(--space-md)));
  display: grid; gap: var(--space-xs); pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex; align-items: center; gap: var(--space-sm);
  padding: var(--space-sm) var(--space-md); border-radius: var(--radius-lg);
  background: #000; color: var(--color-text); box-shadow: 0 12px 30px rgb(0 0 0 / 0.6), inset 0 0 0 1px var(--color-line-strong);
  font-size: var(--text-sm); font-weight: 500;
}
.toast--ok svg { color: var(--color-like); flex: none; }
.toast--erro svg { color: var(--color-pass); flex: none; }
.toast--info svg { color: var(--color-brand-2); flex: none; }
.toast-text { flex: 1; min-width: 0; }
.toast-action { flex: none; background: none; border: 0; color: var(--color-brand-2); font-weight: 700; cursor: pointer; }

.confirm-scrim { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: var(--space-lg); background: var(--color-scrim); }
.confirm { width: min(100%, 22rem); display: grid; gap: var(--space-sm); padding: var(--space-lg); border-radius: var(--radius-xl); background: var(--color-surface); box-shadow: var(--shadow-card); }
.confirm h2 { font-size: var(--text-lg); }
.confirm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-xs); margin-top: var(--space-xs); }
.btn--danger-solid { background: var(--color-pass); }
</style>
