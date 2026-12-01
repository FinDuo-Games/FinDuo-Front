<script setup lang="ts">
import { ref, watch } from 'vue'
import { Check, Gamepad2, Sparkles, X } from 'lucide-vue-next'
import { sheet } from '@/shared/lib/motion'

/** Oferta do FinDuo Plus. Só vitrine: pagamento ainda não existe nesta versão. */
const props = defineProps<{ open: boolean; reason?: string }>()
const emit = defineEmits<{ close: [] }>()

const notice = ref('')
watch(() => props.open, (o) => { if (o) notice.value = '' })

const PERKS = [
  'Jogos ilimitados no perfil',
  'Ver quem já curtiu você',
  'Voltar quantas vezes quiser',
  'Seu card em destaque no deck',
]
</script>

<template>
  <Transition :css="false" @enter="sheet.enter" @leave="sheet.leave">
    <div v-if="open" class="scrim" @click.self="emit('close')">
      <div class="sheet plus" role="dialog" aria-modal="true" aria-labelledby="plus-title">
        <span class="sheet-grip" aria-hidden="true" />
        <button class="icon-btn close" aria-label="Fechar" @click="emit('close')"><X :size="22" aria-hidden="true" /></button>

        <div class="badge-wrap" aria-hidden="true">
          <span class="plus-badge"><Gamepad2 :size="30" /></span>
        </div>
        <div class="head">
          <h2 id="plus-title">FinDuo <span>Plus</span></h2>
          <p v-if="reason" class="reason">{{ reason }}</p>
        </div>

        <ul class="perks">
          <li v-for="p in PERKS" :key="p"><span class="tick"><Check :size="14" :stroke-width="3" aria-hidden="true" /></span>{{ p }}</li>
        </ul>

        <div class="price">
          <strong>R$ 14,90</strong><span class="muted">/mês</span>
        </div>

        <div class="actions">
          <button class="btn btn--lg btn--block" @click="notice = 'O pagamento ainda não está disponível nesta versão do app. Por enquanto, siga com até 3 jogos.'">
            <Sparkles :size="18" aria-hidden="true" /> Assinar Plus
          </button>
          <button class="btn btn--ghost btn--block" @click="emit('close')">Agora não</button>
          <p v-if="notice" class="notice" role="status">{{ notice }}</p>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.plus { position: relative; justify-items: center; text-align: center; gap: var(--space-md); }
.close { position: absolute; top: var(--space-sm); right: var(--space-sm); }
.badge-wrap { padding-top: var(--space-sm); }
.plus-badge {
  width: 4.5rem; height: 4.5rem; display: grid; place-items: center;
  border-radius: 22px; background: #000; color: var(--color-brand-2);
  box-shadow: 0 10px 30px color-mix(in srgb, var(--color-brand) 45%, transparent);
}
.head { display: grid; gap: var(--space-2xs); }
.head h2 { font-size: var(--text-2xl); font-weight: 800; }
.head h2 span { color: var(--color-brand-2); }
.reason { color: var(--color-text-2); max-width: 30ch; }
.perks { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-sm); justify-self: stretch; text-align: left; }
.perks li { display: flex; align-items: center; gap: var(--space-sm); }
.tick { flex: none; width: 1.5rem; height: 1.5rem; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--color-brand) 30%, transparent); color: #ddd6fe; }
.price { display: flex; align-items: baseline; gap: 4px; }
.price strong { font-size: var(--text-2xl); font-weight: 800; }
.actions { justify-self: stretch; display: grid; gap: var(--space-xs); }
.notice { font-size: var(--text-sm); color: var(--color-text-2); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--color-surface-2); }
</style>
