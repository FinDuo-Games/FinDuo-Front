# FinDuo · Web

Front do FinDuo: plataforma gamer social mobile (PWA). Deck tipo Tinder pra achar duo, trio, squad ou time,
"Bora jogar agora", partidas, grupos, agenda, comunidades, times e clãs, feed gamer, chat, reputação e notificações.

O FinDuo não é monolito. Este repositório é **só o front**; o back roda como serviço(s) separado(s)
e o front fala com ele por HTTP (`VITE_API_URL`). Enquanto o back não existe, tudo roda com dados mock
salvos no `localStorage`. Login, cadastro e o plano Plus são simulados: nenhuma senha é guardada e
nenhum pagamento é feito.

## Stack

Vue 3 + Vite + TypeScript + Pinia + vue-router + vite-plugin-pwa.
Motion (molas, swipe, transições) e Anime.js (comemoração do match).

## Rodar

```
npm install
cp .env.example .env   # opcional: aponte VITE_API_URL pro back quando ele existir
npm run dev            # http://localhost:5173 (também abre na rede local, pra testar no celular)
npm run build          # checa tipos e gera dist/ com service worker
npm test               # testes das regras e serviços (vitest)
npm run preview        # serve o build, aí dá pra instalar como app
```

## Estrutura

Organizado em camadas e por funcionalidade. Imports usam o atalho `@/` (= `src/`). Detalhes em
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
src/
  app/        casca (App.vue, 5 abas), rotas, subnavegação
  domain/     tipos e regras puras: compatibilidade, deck, agenda, partidas, reputação, privacidade, planos
  mocks/      dados de demonstração (cards, jogadores, mundo)
  services/   um serviço por área + contratos; local/ = banco persistido, IndexedDB, simulador
  stores/     Pinia (fatias do banco + derivados)
  shared/     componentes, composables, animações, estilos
  features/   telas: auth, onboarding, discover, availability, parties, group, matches, communities,
              teams, feed, notifications, profile, plus
```

## Documentação

[AUDIT](docs/AUDIT.md) · [ROADMAP](docs/ROADMAP.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) ·
[FEATURES](docs/FEATURES.md) · [DATA_MODEL](docs/DATA_MODEL.md) · [INTEGRATIONS](docs/INTEGRATIONS.md) ·
[FRONTEND_MOCKS](docs/FRONTEND_MOCKS.md)

## Telas

Landing (`/inicio`: quem abre `/` sem conta cai aqui; feita com GSAP, Three.js, Matter.js e Lenis, em
`src/features/landing`) · Descobrir (`/`, `/agora`) · Partidas (`/partidas`, `/grupo`, `/disponibilidade`) · Comunidades (`/comunidades`, `/feed`,
`/times`) · Matches (`/matches`, chat) · Perfil (`/perfil`, editar, integrações, privacidade) · `/jogador/:id` ·
`/notificacoes` · `/plus`. Lista completa em [docs/FEATURES.md](docs/FEATURES.md).

## Ligando no back

1. Configure `VITE_API_URL` no `.env`.
2. Reimplemente cada `src/services/*.service.ts` com `http()` de `services/http.ts`, seguindo `services/contracts.ts`.
3. Tire o simulador e os mocks. Telas e stores continuam iguais. Ver [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Visual

Escuro e minimalista, roxo `#7c3aed` como cor da marca, fonte Inter, botões com raio de 12px.
Tudo em `src/shared/styles/tokens.css`.
