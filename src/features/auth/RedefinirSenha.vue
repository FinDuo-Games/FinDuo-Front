<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LoaderCircle } from 'lucide-vue-next'
import { resetPassword } from '@/services/auth.service'

const route = useRoute()
const router = useRouter()
const token = typeof route.query.token === 'string' ? route.query.token : ''

const password = ref('')
const confirm = ref('')
const tried = ref(false)
const loading = ref(false)
const done = ref(false)
const notice = ref(token ? '' : 'Link incompleto. Abra o link do e-mail de novo.')

const error = computed(() => {
  if (password.value.length < 8) return 'Use pelo menos 8 caracteres.'
  if (password.value !== confirm.value) return 'As senhas não são iguais.'
  return ''
})

async function submit() {
  tried.value = true
  if (error.value || !token) return
  loading.value = true
  notice.value = ''
  try {
    await resetPassword(token, password.value)
    done.value = true
  } catch (e) {
    notice.value = e instanceof Error ? e.message : 'Não deu pra salvar. Tente de novo.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="link-page">
    <h1 class="title">Nova senha</h1>
    <template v-if="done">
      <p class="text" role="status">Senha trocada. Entre com a senha nova.</p>
      <button class="btn btn--lg btn--block" @click="router.replace('/entrar')">Entrar</button>
    </template>
    <form v-else class="form" novalidate @submit.prevent="submit">
      <label class="field">
        <span>Senha nova</span>
        <input v-model="password" class="input" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" />
      </label>
      <label class="field">
        <span>Repita a senha</span>
        <input v-model="confirm" class="input" type="password" autocomplete="new-password" :aria-invalid="tried && !!error" />
        <span v-if="tried && error" class="field-error">{{ error }}</span>
      </label>
      <p v-if="notice" class="text" role="status">{{ notice }}</p>
      <button class="btn btn--lg btn--block" type="submit" :disabled="loading || !token">
        <LoaderCircle v-if="loading" :size="18" class="spin" aria-hidden="true" />
        {{ loading ? 'Salvando…' : 'Salvar senha' }}
      </button>
    </form>
  </main>
</template>

<style scoped>
.link-page { min-height: 100dvh; display: grid; align-content: center; gap: var(--space-lg); max-width: var(--app-width); margin: 0 auto; padding: var(--space-xl) var(--space-lg); }
.title { font-family: var(--font-display); font-stretch: 125%; font-weight: 800; font-size: var(--text-3xl); text-transform: uppercase; }
.form { display: grid; gap: var(--space-md); }
.field { display: grid; gap: var(--space-2xs); font-size: var(--text-sm); color: var(--color-text-2); }
.field-error { color: var(--color-pass); }
.text { color: var(--color-text-2); }
.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
</style>
