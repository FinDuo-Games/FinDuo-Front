<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { verifyEmail } from '@/services/auth.service'

const route = useRoute()
const router = useRouter()
const state = ref<'loading' | 'ok' | 'error'>('loading')
const message = ref('')

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : ''
  if (!token) {
    state.value = 'error'
    message.value = 'Link incompleto. Abra o link do e-mail de novo.'
    return
  }
  try {
    await verifyEmail(token)
    state.value = 'ok'
  } catch (e) {
    state.value = 'error'
    message.value = e instanceof Error ? e.message : 'Não deu pra confirmar agora.'
  }
})
</script>

<template>
  <main class="link-page">
    <h1 class="title">Confirmar e-mail</h1>
    <p v-if="state === 'loading'" class="text" role="status">Confirmando…</p>
    <p v-else-if="state === 'ok'" class="text" role="status">E-mail confirmado. Bora jogar.</p>
    <p v-else class="text" role="alert">{{ message }}</p>
    <button v-if="state !== 'loading'" class="btn btn--lg btn--block" @click="router.replace('/')">Abrir o FinDuo</button>
  </main>
</template>

<style scoped>
.link-page { min-height: 100dvh; display: grid; align-content: center; gap: var(--space-lg); max-width: var(--app-width); margin: 0 auto; padding: var(--space-xl) var(--space-lg); }
.title { font-family: var(--font-display); font-stretch: 125%; font-weight: 800; font-size: var(--text-3xl); text-transform: uppercase; }
.text { color: var(--color-text-2); }
</style>
