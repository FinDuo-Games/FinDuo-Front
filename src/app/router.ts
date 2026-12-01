import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { setNavDirection } from '@/shared/lib/motion'
import { useFinduo } from '@/stores/finduo'

export type Section = 'descobrir' | 'partidas' | 'comunidades' | 'matches' | 'perfil'

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    /** Aba da barra inferior que fica acesa. */
    section?: Section
    /** Posição pra direção do deslize (esquerda → direita). */
    order?: number
    /** Tela cheia: sem barra de abas. */
    full?: boolean
    /** Abre por cima de qualquer aba (entra pela direita, sai pela direita). */
    overlay?: boolean
  }
}

const r = (path: string, name: string, load: () => Promise<unknown>, meta: RouteRecordRaw['meta'] = {}, props = false): RouteRecordRaw =>
  ({ path, name, component: load as never, meta, props })

export const routes: RouteRecordRaw[] = [
  r('/entrar', 'entrar', () => import('@/features/auth/Entrar.vue'), { public: true, full: true }),
  r('/bem-vindo', 'onboarding', () => import('@/features/onboarding/Onboarding.vue'), { full: true }),

  r('/', 'descobrir', () => import('@/features/discover/Descobrir.vue'), { section: 'descobrir', order: 0 }),
  r('/agora', 'agora', () => import('@/features/availability/Agora.vue'), { section: 'descobrir', order: 0.3 }),

  r('/partidas', 'partidas', () => import('@/features/parties/Partidas.vue'), { section: 'partidas', order: 1 }),
  r('/grupo', 'grupo', () => import('@/features/group/Grupo.vue'), { section: 'partidas', order: 1.1 }),
  r('/disponibilidade', 'agenda', () => import('@/features/availability/Disponibilidade.vue'), { section: 'partidas', order: 1.2 }),
  r('/partidas/nova', 'partida-nova', () => import('@/features/parties/PartidaForm.vue'), { section: 'partidas', order: 1.5, full: true }),
  r('/partidas/:id', 'partida', () => import('@/features/parties/Partida.vue'), { section: 'partidas', order: 1.6 }, true),
  r('/partidas/:id/editar', 'partida-editar', () => import('@/features/parties/PartidaForm.vue'), { section: 'partidas', order: 1.7, full: true }, true),

  r('/comunidades', 'comunidades', () => import('@/features/communities/Comunidades.vue'), { section: 'comunidades', order: 2 }),
  r('/feed', 'feed', () => import('@/features/feed/Feed.vue'), { section: 'comunidades', order: 2.1 }),
  r('/times', 'times', () => import('@/features/teams/Times.vue'), { section: 'comunidades', order: 2.2 }),
  r('/comunidades/nova', 'comunidade-nova', () => import('@/features/communities/ComunidadeForm.vue'), { section: 'comunidades', order: 2.5, full: true }),
  r('/comunidades/:id', 'comunidade', () => import('@/features/communities/Comunidade.vue'), { section: 'comunidades', order: 2.6 }, true),
  r('/comunidades/:id/editar', 'comunidade-editar', () => import('@/features/communities/ComunidadeForm.vue'), { section: 'comunidades', order: 2.7, full: true }, true),
  r('/feed/:id', 'post', () => import('@/features/feed/Post.vue'), { section: 'comunidades', order: 2.6 }, true),
  r('/times/novo', 'time-novo', () => import('@/features/teams/TimeForm.vue'), { section: 'comunidades', order: 2.5, full: true }),
  r('/times/:id', 'time', () => import('@/features/teams/Time.vue'), { section: 'comunidades', order: 2.6 }, true),
  r('/times/:id/editar', 'time-editar', () => import('@/features/teams/TimeForm.vue'), { section: 'comunidades', order: 2.7, full: true }, true),

  r('/matches', 'matches', () => import('@/features/matches/Matches.vue'), { section: 'matches', order: 3 }),
  r('/matches/:id', 'chat', () => import('@/features/matches/Chat.vue'), { section: 'matches', order: 3.5, full: true }, true),

  r('/perfil', 'perfil', () => import('@/features/profile/Perfil.vue'), { section: 'perfil', order: 4 }),
  r('/perfil/editar', 'editar', () => import('@/features/profile/EditarPerfil.vue'), { section: 'perfil', order: 4.5, full: true }),
  r('/perfil/integracoes', 'integracoes', () => import('@/features/profile/Integracoes.vue'), { section: 'perfil', order: 4.5 }),
  r('/perfil/privacidade', 'privacidade', () => import('@/features/profile/Privacidade.vue'), { section: 'perfil', order: 4.5 }),

  r('/jogador/:id', 'jogador', () => import('@/features/profile/Jogador.vue'), { overlay: true }, true),
  r('/notificacoes', 'notificacoes', () => import('@/features/notifications/Notificacoes.vue'), { overlay: true }),
  r('/plus', 'plus', () => import('@/features/plus/Plus.vue'), { overlay: true }),

  { path: '/:rest(.*)*', redirect: '/' },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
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
router.beforeEach((to, from) => {
  setNavDirection({ order: from.meta.order, overlay: from.meta.overlay, matched: from.matched.length > 0 }, { order: to.meta.order, overlay: to.meta.overlay })
})
