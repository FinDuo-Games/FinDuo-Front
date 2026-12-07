<script setup lang="ts">
import { Check, Gamepad2, Sparkles } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import { useFinduo } from '@/stores/finduo'
import { PLUS_FEATURES, PLUS_PRICE } from '@/domain/plans'
import { confirmAction, feedback } from '@/shared/composables/feedback'

/** Oferta do FinDuo Plus. Modo demonstração: ativar só troca o plano neste aparelho, sem cobrança. */
defineProps<{ open: boolean; reason?: string }>()
const emit = defineEmits<{ close: [] }>()

const app = useFinduo()
const PERKS = PLUS_FEATURES.slice(0, 5)

async function activate() {
  if (feedback(await app.setPlan('plus'), 'Plus ativado em modo demonstração. Nenhuma cobrança.')) emit('close')
}

async function deactivate() {
  const yes = await confirmAction({ title: 'Voltar pro grátis?', body: 'Você perde os benefícios do Plus neste aparelho. Dá pra ativar de novo quando quiser.', confirm: 'Voltar pro grátis' })
  if (!yes) return
  if (feedback(await app.setPlan('free'), 'Você voltou pro plano grátis.')) emit('close')
}
</script>

<template>
  <Sheet :open="open" title="FinDuo Plus" @close="emit('close')">
    <div class="plus">
      <span class="plus-badge" aria-hidden="true"><Gamepad2 :size="30" /></span>
      <p v-if="reason" class="reason">{{ reason }}</p>

      <ul class="perks">
        <li v-for="p in PERKS" :key="p.id">
          <span class="tick"><Check :size="14" :stroke-width="3" aria-hidden="true" /></span>
          <span><strong>{{ p.title }}</strong><span class="perk-text">{{ p.text }}</span></span>
        </li>
      </ul>

      <p class="price"><strong>{{ PLUS_PRICE }}</strong><span class="muted">/mês</span><small class="xsmall muted">preço demonstrativo</small></p>

      <div class="actions">
        <template v-if="!app.isPlus">
          <button class="btn btn--lg btn--block" @click="activate"><Sparkles :size="18" aria-hidden="true" /> Ativar Plus (demonstração)</button>
          <RouterLink to="/plus" class="btn btn--ghost btn--block" @click="emit('close')">Ver tudo do Plus</RouterLink>
          <button class="btn btn--ghost btn--block" @click="emit('close')">Agora não</button>
        </template>
        <template v-else>
          <p class="notice" role="status">Você já é Plus (demonstração)</p>
          <RouterLink to="/plus" class="btn btn--ghost btn--block" @click="emit('close')">Ver tudo do Plus</RouterLink>
          <button class="btn btn--ghost btn--block" @click="deactivate">Voltar pro grátis</button>
        </template>
      </div>
      <p class="xsmall muted">Nenhuma cobrança: é só pra testar os dois planos.</p>
    </div>
  </Sheet>
</template>

<style scoped>
.plus { display: grid; justify-items: center; text-align: center; gap: var(--space-md); }
.plus-badge {
  width: 4.5rem; height: 4.5rem; display: grid; place-items: center;
  border-radius: 22px; background: #000; color: var(--color-brand-2);
  box-shadow: 0 10px 30px color-mix(in srgb, var(--color-brand) 45%, transparent);
}
.reason { color: var(--color-text-2); max-width: 30ch; }
.perks { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-sm); justify-self: stretch; text-align: left; }
.perks li { display: flex; align-items: flex-start; gap: var(--space-sm); }
.perks strong { display: block; font-weight: 600; }
.perk-text { display: block; font-size: var(--text-sm); color: var(--color-muted); }
.tick { flex: none; margin-top: 2px; width: 1.5rem; height: 1.5rem; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--color-brand) 30%, transparent); color: #ddd6fe; }
.price { display: flex; align-items: baseline; justify-content: center; gap: 4px; flex-wrap: wrap; }
.price strong { font-size: var(--text-2xl); font-weight: 800; }
.price small { flex-basis: 100%; }
.actions { justify-self: stretch; display: grid; gap: var(--space-xs); }
</style>
