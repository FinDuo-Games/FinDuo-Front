import { createRouter, createWebHistory } from 'vue-router'
import { setNavDirection } from './lib/motion'
import { useFinduo } from './stores/finduo'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/entrar', name: 'entrar', component: () => import('./views/Entrar.vue'), meta: { public: true } },
    { path: '/bem-vindo', name: 'onboarding', component: () => import('./views/Onboarding.vue') },
    { path: '/', name: 'descobrir', component: () => import('./views/Descobrir.vue') },
    { path: '/matches', name: 'matches', component: () => import('./views/Matches.vue') },
    { path: '/matches/:id', name: 'chat', component: () => import('./views/Chat.vue'), props: true },
    { path: '/grupo', name: 'grupo', component: () => import('./views/Grupo.vue') },
    { path: '/perfil', name: 'perfil', component: () => import('./views/Perfil.vue') },
    { path: '/perfil/editar', name: 'editar', component: () => import('./views/EditarPerfil.vue') },
    { path: '/:rest(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

/* sem conta, tudo leva pro login; logado, o login leva pro app */
router.beforeEach((to) => {
  const store = useFinduo()
  if (!to.meta.public && !store.loggedIn) return { name: 'entrar', query: to.fullPath !== '/' ? { volta: to.fullPath } : {} }
  if (to.name === 'entrar' && store.loggedIn) return { name: store.needsOnboarding ? 'onboarding' : 'descobrir' }
  /* conta nova termina o cadastro antes de usar o app */
  if (store.needsOnboarding && to.name !== 'onboarding' && !to.meta.public) return { name: 'onboarding' }
  if (to.name === 'onboarding' && store.loggedIn && !store.needsOnboarding) return { name: 'descobrir' }
})
router.beforeEach((to, from) => { setNavDirection(from.name, to.name) })
