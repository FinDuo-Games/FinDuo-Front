<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff, LoaderCircle } from 'lucide-vue-next'
import { usersService } from '@/services/users.service'
import { ageOf, MIN_AGE, requestPasswordReset } from '@/services/auth.service'
import { useFinduo } from '@/stores/finduo'
import { animate, reduceMotion } from '@/shared/lib/motion'

const store = useFinduo()
const router = useRouter()
const route = useRoute()

type Mode = 'entrar' | 'criar' | 'recuperar'
const mode = ref<Mode>(route.query.modo === 'criar' ? 'criar' : 'entrar')

/* mosaico de jogadores ao fundo: três colunas rolando devagar */
const photos = usersService.all().map((u) => u.photo)
const columns = [0, 1, 2].map((i) => {
  const col = photos.filter((_, j) => j % 3 === i)
  return [...col, ...col]
})

/* formulário */
const nick = ref('')
const email = ref(store.account?.email ?? '')
const password = ref('')
const birthDate = ref('')
const today = new Date().toISOString().slice(0, 10)
const showPassword = ref(false)
const tried = ref(false)
const loading = ref(false)
const notice = ref('')

const emailError = computed(() => {
  if (!email.value.trim()) return 'Digite seu e-mail.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return 'Esse e-mail não parece certo.'
  return ''
})
const passwordError = computed(() => {
  if (mode.value === 'recuperar') return ''
  if (!password.value) return 'Digite sua senha.'
  if (mode.value === 'criar' && password.value.length < 8) return 'Use pelo menos 8 caracteres.'
  return ''
})
const nickError = computed(() => {
  if (mode.value !== 'criar') return ''
  const t = nick.value.trim()
  if (!t) return 'Escolha um nick.'
  if (t.length < 3) return 'O nick precisa de pelo menos 3 letras.'
  return ''
})
const birthError = computed(() => {
  if (mode.value !== 'criar') return ''
  if (!birthDate.value) return 'Informe sua data de nascimento.'
  if (ageOf(birthDate.value) < MIN_AGE) return `O FinDuo é pra quem tem ${MIN_AGE} anos ou mais.`
  return ''
})
const firstError = computed(() => (nickError.value ? 'nick' : birthError.value ? 'birth' : emailError.value ? 'email' : passwordError.value ? 'password' : ''))

const LABEL: Record<Mode, [string, string]> = {
  entrar: ['Entrar', 'Entrando…'],
  criar: ['Criar conta', 'Criando conta…'],
  recuperar: ['Enviar link', 'Enviando…'],
}

function switchMode(m: Mode) {
  if (m === mode.value) return
  mode.value = m
  tried.value = false
  notice.value = ''
  const form = document.querySelector('.form-body')
  if (form && !reduceMotion()) animate(form, { opacity: [0, 1], x: [m === 'criar' ? 24 : -24, 0] }, { type: 'spring', stiffness: 420, damping: 34 })
}

async function submit() {
  tried.value = true
  notice.value = ''
  if (firstError.value) {
    document.getElementById(firstError.value)?.focus()
    return
  }
  loading.value = true
  if (mode.value === 'recuperar') {
    try {
      await requestPasswordReset(email.value)
      notice.value = 'Se existir uma conta com esse e-mail, enviamos um link pra criar uma senha nova. Confira a caixa de entrada e o spam.'
    } catch (e) {
      notice.value = e instanceof Error ? e.message : 'Não deu pra enviar agora. Tente de novo.'
    } finally {
      loading.value = false
    }
    return
  }
  try {
    await store.signIn(email.value, mode.value === 'criar' ? nick.value : undefined, undefined, password.value, mode.value === 'criar' ? birthDate.value : undefined)
    const back = typeof route.query.volta === 'string' && route.query.volta.startsWith('/') ? route.query.volta : '/'
    router.replace(mode.value === 'criar' ? '/bem-vindo' : back)
  } catch (e) {
    notice.value = e instanceof Error ? e.message : 'Não deu pra entrar. Tente de novo.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth">
    <div class="backdrop" aria-hidden="true">
      <div class="mosaic">
        <div v-for="(col, i) in columns" :key="i" class="mosaic-col" :class="`mosaic-col--${i}`">
          <img v-for="(src, j) in col" :key="j" :src="src" alt="" decoding="async" draggable="false" />
        </div>
      </div>
      <div class="mosaic-shade" />
    </div>

    <header class="brand">
      <h1 class="logo">Fin<span>Duo</span></h1>
      <p class="tagline">Ache seu duo, trio ou squad pra jogar.</p>
    </header>

    <section class="panel" aria-labelledby="auth-title">
      <h2 id="auth-title" class="visually-hidden">{{ mode === 'entrar' ? 'Entrar' : 'Criar conta' }}</h2>

      <div class="segmented" role="tablist" aria-label="Escolha">
        <button type="button" role="tab" :aria-selected="mode === 'entrar'" @click="switchMode('entrar')">Entrar</button>
        <button type="button" role="tab" :aria-selected="mode === 'criar'" @click="switchMode('criar')">Criar conta</button>
        <span class="seg-thumb" :class="{ 'is-right': mode === 'criar' }" aria-hidden="true" />
      </div>

      <form class="form" novalidate @submit.prevent="submit">
        <div class="form-body">
          <label v-if="mode === 'criar'" class="field">
            <span>Nick</span>
            <input
              id="nick" v-model="nick" class="input" maxlength="20" autocomplete="nickname" placeholder="Como te chamam no jogo"
              :aria-invalid="tried && !!nickError" aria-describedby="nick-err"
            />
            <span v-if="tried && nickError" id="nick-err" class="field-error">{{ nickError }}</span>
          </label>

          <label v-if="mode === 'criar'" class="field">
            <span>Data de nascimento</span>
            <input
              id="birth" v-model="birthDate" class="input" type="date" :max="today" min="1900-01-01" autocomplete="bday"
              :aria-invalid="tried && !!birthError" aria-describedby="birth-err"
            />
            <span v-if="tried && birthError" id="birth-err" class="field-error">{{ birthError }}</span>
          </label>

          <label class="field">
            <span>E-mail</span>
            <input
              id="email" v-model="email" class="input" type="email" inputmode="email" autocomplete="email" placeholder="voce@email.com"
              :aria-invalid="tried && !!emailError" aria-describedby="email-err"
            />
            <span v-if="tried && emailError" id="email-err" class="field-error">{{ emailError }}</span>
          </label>

          <p v-if="mode === 'recuperar'" class="notice">Digite o e-mail da conta. Enviamos um link pra criar uma senha nova.</p>

          <label v-if="mode !== 'recuperar'" class="field">
            <span class="label-row">
              Senha
              <button v-if="mode === 'entrar'" type="button" class="link" @click="switchMode('recuperar')">Esqueci a senha</button>
            </span>
            <span class="password">
              <input
                id="password" v-model="password" class="input" :type="showPassword ? 'text' : 'password'"
                :autocomplete="mode === 'criar' ? 'new-password' : 'current-password'"
                :placeholder="mode === 'criar' ? 'Mínimo 8 caracteres' : 'Sua senha'"
                :aria-invalid="tried && !!passwordError" aria-describedby="password-err"
              />
              <button type="button" class="eye" :aria-label="showPassword ? 'Esconder senha' : 'Mostrar senha'" @click="showPassword = !showPassword">
                <component :is="showPassword ? EyeOff : Eye" :size="18" aria-hidden="true" />
              </button>
            </span>
            <span v-if="tried && passwordError" id="password-err" class="field-error">{{ passwordError }}</span>
          </label>

          <p v-if="notice" class="notice" role="status">{{ notice }}</p>
        </div>

        <button class="btn btn--lg btn--block" type="submit" :disabled="loading">
          <LoaderCircle v-if="loading" :size="18" class="spin" aria-hidden="true" />
          {{ loading ? LABEL[mode][1] : LABEL[mode][0] }}
        </button>

        <p class="switch">
          <template v-if="mode === 'recuperar'">Lembrou? <button type="button" class="link" @click="switchMode('entrar')">Voltar pra entrar</button></template>
          <template v-else-if="mode === 'entrar'">Não tem conta? <button type="button" class="link" @click="switchMode('criar')">Cadastre-se</button></template>
          <template v-else>Já tem conta? <button type="button" class="link" @click="switchMode('entrar')">Entrar</button></template>
        </p>
        <p v-if="mode === 'criar'" class="terms">Ao criar a conta você concorda com os Termos de uso e a Política de privacidade.</p>
      </form>
    </section>
  </main>
</template>

<style scoped>
.auth {
  position: relative;
  min-height: 100dvh;
  display: flex; flex-direction: column; justify-content: flex-end;
  overflow: hidden;
  isolation: isolate;
  background: #000;
}

/* mosaico: preso ao topo da tela, some num degradê pro preto */
.backdrop { position: absolute; top: 0; left: 0; right: 0; height: 72dvh; z-index: -1; overflow: hidden; }
.mosaic {
  position: absolute; inset: -15% -20% 0;
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
  rotate: -8deg;
}
.mosaic-col { display: grid; gap: 10px; align-content: start; animation: drift 40s linear infinite; }
.mosaic-col--1 { animation-direction: reverse; animation-duration: 48s; }
.mosaic-col--2 { animation-duration: 44s; }
.mosaic-col img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: var(--radius-lg); display: block; }
@keyframes drift { to { transform: translateY(-50%); } }
.mosaic-shade {
  position: absolute; inset: 0;
  background:
    linear-gradient(to bottom, rgb(0 0 0 / 0.3) 0%, rgb(0 0 0 / 0.5) 45%, #000 92%),
    radial-gradient(80% 50% at 50% 30%, color-mix(in srgb, var(--color-brand) 30%, transparent), transparent 70%);
}

/* marca */
.brand {
  flex: 1;
  display: grid; align-content: center; justify-items: center; gap: var(--space-xs);
  padding: calc(env(safe-area-inset-top) + var(--space-2xl)) var(--space-lg) var(--space-lg);
  text-align: center;
}
.logo { font-size: 3.25rem; font-weight: 800; letter-spacing: -0.05em; color: #fff; line-height: 1; text-shadow: 0 4px 30px rgb(0 0 0 / 0.6); }
.logo span { color: var(--color-brand-2); }
.tagline { color: rgb(255 255 255 / 0.85); font-size: var(--text-lg); max-width: 22ch; }

/* painel */
.panel {
  display: grid; gap: var(--space-lg);
  background: #000;
  box-shadow: 0 -40px 40px 0 #000;
  padding: var(--space-lg) var(--space-lg) calc(env(safe-area-inset-bottom) + var(--space-lg));
}

.segmented {
  position: relative;
  display: grid; grid-template-columns: 1fr 1fr;
  padding: 4px;
  border-radius: calc(var(--radius-btn) + 4px);
  background: var(--color-surface-2);
}
.segmented button {
  position: relative; z-index: 1;
  min-height: 2.5rem; border: 0; border-radius: var(--radius-btn);
  background: transparent; color: var(--color-muted);
  font-weight: 600; font-size: var(--text-sm); cursor: pointer;
  transition: color var(--dur-short);
}
.segmented button[aria-selected="true"] { color: #fff; }
.seg-thumb {
  position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px);
  border-radius: var(--radius-btn);
  background: #000;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.5);
  transition: transform var(--dur-short) var(--ease-spring);
}
.seg-thumb.is-right { transform: translateX(100%); }

.form { display: grid; gap: var(--space-md); }
.form-body { display: grid; gap: var(--space-md); }
.label-row { display: flex; justify-content: space-between; align-items: baseline; }
.password { position: relative; display: block; }
.password .input { padding-right: 3rem; }
.eye {
  position: absolute; right: 6px; top: 50%; translate: 0 -50%;
  width: 2.5rem; height: 2.5rem; display: grid; place-items: center;
  border: 0; border-radius: var(--radius-btn); background: transparent; color: var(--color-muted); cursor: pointer;
}
.eye:hover { color: var(--color-text); }

.link { background: none; border: 0; padding: 0; color: var(--color-brand-2); font: inherit; font-weight: 600; font-size: var(--text-sm); cursor: pointer; }
.link:hover { text-decoration: underline; }
.notice { font-size: var(--text-sm); color: var(--color-text-2); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--color-surface-2); }
.switch { text-align: center; font-size: var(--text-sm); color: var(--color-muted); }
.terms { text-align: center; font-size: var(--text-xs); color: var(--color-muted); max-width: 34ch; justify-self: center; }

.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }

@media (prefers-reduced-motion: reduce) {
  .mosaic-col { animation: none; }
}
</style>
