import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    vue(),
    {
      /* serves /api/deals in `npm run dev` with the same code as the Vercel function */
      name: 'finduo-deals-api',
      configureServer(server) {
        server.middlewares.use('/api/deals', async (req, res) => {
          req.url = req.originalUrl ?? req.url
          const mod = await server.ssrLoadModule('/api/_deals.ts')
          await mod.handleDeals(req, res)
        })
      },
    },
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'FinDuo',
        short_name: 'FinDuo',
        description: 'Ache seu duo, trio ou squad pra jogar.',
        lang: 'pt-BR',
        theme_color: '#05060a',
        background_color: '#05060a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        /* /api é das funções do Vercel (login da Steam): o service worker não pode responder no lugar delas */
        navigateFallbackDenylist: [/^\/api\//, /^\/(robots\.txt|sitemap\.xml)$/],
        /* web push handlers (push and notificationclick) */
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
            handler: 'CacheFirst',
            options: { cacheName: 'fontes', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
    }),
  ],
})
