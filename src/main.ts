import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from '@/app/App.vue'
import { router } from '@/app/router'
import { setupPwa } from '@/app/pwa'
import '@fontsource-variable/jetbrains-mono/wght.css'
import '@fontsource-variable/jetbrains-mono/wght-italic.css'
import '@/shared/styles/app.css'
import { resumeSession } from '@/services/remote/sync'

/* imagens aparecem com fade quando carregam (ou falham, pra quem trata o erro mostrar o fallback) */
const markReady = (e: Event) => { if (e.target instanceof HTMLImageElement) e.target.classList.add('img-ready') }
document.addEventListener('load', markReady, true)
document.addEventListener('error', markReady, true)

createApp(App).use(createPinia()).use(router).mount('#app')
setupPwa()
void resumeSession()
