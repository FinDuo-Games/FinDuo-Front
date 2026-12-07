<script setup lang="ts">
import { Check, Minus } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import { useFinduo } from '@/stores/finduo'
import { FREE_FOREVER, PLAN_LIMITS, PLUS_FEATURES, PLUS_PRICE } from '@/domain/plans'
import { confirmAction, feedback } from '@/shared/composables/feedback'

const app = useFinduo()

const fmt = (n: number) => (Number.isFinite(n) ? String(n) : 'Ilimitados')
const LIMITS = [
  { label: 'Jogos no perfil', key: 'games' as const },
  { label: 'Comunidades criadas', key: 'communities' as const },
  { label: 'Times criados', key: 'teams' as const },
]

async function activate() {
  feedback(await app.setPlan('plus'), 'Plus ativado em modo demonstração. Nenhuma cobrança.')
}

async function deactivate() {
  const yes = await confirmAction({ title: 'Voltar pro grátis?', body: 'Você perde os benefícios do Plus neste aparelho. Dá pra ativar de novo quando quiser.', confirm: 'Voltar pro grátis' })
  if (!yes) return
  feedback(await app.setPlan('free'), 'Você voltou pro plano grátis.')
}
</script>

<template>
  <AppHeader title="FinDuo Plus" back />
  <main class="page">
    <section class="panel panel--brand stack hero" aria-labelledby="plus-hero">
      <h2 id="plus-hero" class="hero-title">FinDuo <span>Plus</span></h2>
      <p class="hero-price"><strong>{{ PLUS_PRICE }}</strong><span>/mês</span><small class="xsmall muted">preço demonstrativo</small></p>
      <p class="small">Plano atual: <span class="count-badge">{{ app.isPlus ? 'Plus (demonstração)' : 'Grátis' }}</span></p>
    </section>

    <p class="notice notice--warn">Modo demonstração: nenhum pagamento é feito e nenhum dado de cartão é pedido. A assinatura de verdade chega com o servidor.</p>

    <button v-if="!app.isPlus" class="btn btn--lg btn--block" @click="activate">Ativar Plus (demonstração)</button>
    <button v-else class="btn btn--ghost btn--lg btn--block" @click="deactivate">Voltar pro grátis</button>

    <section class="section" aria-labelledby="plus-cmp">
      <div class="section-head"><h2 id="plus-cmp" class="section-title">Grátis vs Plus</h2></div>
      <div class="panel">
        <table class="cmp">
          <caption class="sr-only">Comparação entre os planos Grátis e Plus</caption>
          <thead><tr><th scope="col">Recurso</th><th scope="col">Grátis</th><th scope="col">Plus</th></tr></thead>
          <tbody>
            <tr v-for="f in PLUS_FEATURES" :key="f.id">
              <th scope="row"><span class="strong">{{ f.title }}</span><span class="xsmall muted">{{ f.text }}</span></th>
              <td><Minus :size="16" aria-hidden="true" /><span class="sr-only">Não incluso</span></td>
              <td class="yes"><Check :size="16" aria-hidden="true" /><span class="sr-only">Incluso</span></td>
            </tr>
            <tr v-for="f in FREE_FOREVER" :key="f">
              <th scope="row"><span class="strong">{{ f }}</span></th>
              <td class="yes"><Check :size="16" aria-hidden="true" /><span class="sr-only">Incluso</span></td>
              <td class="yes"><Check :size="16" aria-hidden="true" /><span class="sr-only">Incluso</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" aria-labelledby="plus-lim">
      <div class="section-head"><h2 id="plus-lim" class="section-title">Limites</h2></div>
      <div class="panel">
        <table class="cmp">
          <caption class="sr-only">Limites de cada plano</caption>
          <thead><tr><th scope="col">Limite</th><th scope="col">Grátis</th><th scope="col">Plus</th></tr></thead>
          <tbody>
            <tr v-for="l in LIMITS" :key="l.key">
              <th scope="row"><span class="strong">{{ l.label }}</span></th>
              <td>{{ fmt(PLAN_LIMITS.free[l.key]) }}</td>
              <td class="yes">{{ fmt(PLAN_LIMITS.plus[l.key]) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<style scoped>
.hero { text-align: center; justify-items: center; }
.hero-title { font-size: var(--text-2xl); font-weight: 800; }
.hero-title span { color: var(--color-brand-2); }
.hero-price { display: flex; align-items: baseline; justify-content: center; gap: 4px; flex-wrap: wrap; }
.hero-price strong { font-size: var(--text-2xl); font-weight: 800; }
.hero-price small { flex-basis: 100%; }
.cmp { width: 100%; border-collapse: collapse; table-layout: fixed; }
.cmp th, .cmp td { padding: var(--space-xs) var(--space-2xs); border-bottom: 1px solid var(--color-line); text-align: center; vertical-align: middle; }
.cmp thead th:first-child, .cmp tbody th { text-align: left; width: 56%; }
.cmp thead th { font-size: var(--text-sm); color: var(--color-muted); font-weight: 600; }
.cmp tbody th { font-weight: 400; }
.cmp tbody th span { display: block; }
.cmp tr:last-child th, .cmp tr:last-child td { border-bottom: 0; }
.cmp td svg { vertical-align: middle; }
.cmp .yes { color: var(--color-brand-2); font-weight: 700; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
