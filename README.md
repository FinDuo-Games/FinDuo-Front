# FinDuo · Web

Front do FinDuo: app mobile (PWA) pra achar duo, trio, squad ou time pra jogar. Funciona tipo Tinder:
você passa ou curte jogadores e grupos com vagas abertas, dá match, conversa e monta seu grupo.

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
npm run preview        # serve o build, aí dá pra instalar como app
```

## Estrutura

Organizado por funcionalidade. Imports usam o atalho `@/` (= `src/`).

```
src/
  main.ts              entrada
  app/                 casca do app: App.vue (barra de abas, transições) e router.ts (rotas e guardas)
  features/            uma pasta por área do produto; cada uma tem suas telas e componentes próprios
    auth/              Entrar.vue (login e cadastro)
    onboarding/        Onboarding.vue (foto, jogos, bio, fotos)
    discover/          Descobrir.vue + SwipeCard.vue (deck)
    matches/           Matches.vue + Chat.vue
    group/             Grupo.vue
    profile/           Perfil.vue + EditarPerfil.vue
    plus/              PlusSheet.vue (oferta do plano)
  shared/              o que mais de uma feature usa
    components/        Avatar, Slots, GamePicker
    lib/               motion (animações), celebrate (Anime.js), photo (recorte de imagem)
    styles/            tokens.css (cores, raios, espaços) e app.css (base)
  domain/              regras e catálogos do negócio (games.ts: jogos, elos, funções)
  services/            acesso ao back separado (http.ts; um arquivo por serviço quando existirem)
  stores/              estado do app (Pinia)
  mocks/               dados fake até o back existir (cards.ts)
```

Regra: `features/*` pode importar de `shared`, `domain`, `services`, `stores` e `mocks`, mas não de outra feature
(exceção: `plus`, que é usada como componente por onboarding e profile).

## Telas

- **Entrar** (`/entrar`): login e cadastro. Sem conta, qualquer tela leva pra cá.
- **Cadastro guiado** (`/bem-vindo`): foto de perfil, jogos (qualquer jogo, até 3 no plano grátis), bio e fotos.
- **Descobrir** (`/`): deck em tela cheia; filtros na URL (`?jogo=valorant&tamanho=3&tipo=grupo`).
- **Matches** (`/matches`, `/matches/:id`): novos matches e conversas.
- **Grupo** (`/grupo`): abre um grupo e chama seus matches pras vagas.
- **Perfil** (`/perfil`, `/perfil/editar`): visão geral e edição.

## Ligando no back

1. Configure `VITE_API_URL` no `.env`.
2. Crie o serviço em `src/services/` (ex.: `auth.ts`, `deck.ts`) usando `http()` de `services/http.ts`.
3. Troque a chamada mock no store (`src/stores/finduo.ts`: `signIn()`, `deck()`, `decide()`, `send()`, grupo)
   pela do serviço, e apague o que sobrar em `src/mocks/`.

## Visual

Escuro e minimalista, roxo `#7c3aed` como cor da marca, fonte Inter, botões com raio de 12px.
Tudo em `src/shared/styles/tokens.css`.
