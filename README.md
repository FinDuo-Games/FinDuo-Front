# FinDuo

App mobile (PWA) pra achar duo, trio, squad ou time pra jogar. Funciona tipo Tinder:
você passa ou curte jogadores e grupos com vagas abertas, dá match, conversa e monta seu grupo.

Por enquanto só existe o front, com dados mock e tudo salvo no `localStorage` do navegador.
Login, cadastro e o plano Plus são simulados: nenhuma senha é guardada e nenhum pagamento é feito.

## Estrutura

```
finduo/
  front/    Vue 3 + Vite + TypeScript + Pinia + vue-router + vite-plugin-pwa
            Motion (molas, swipe, transições) e Anime.js (comemoração do match)
  back/     (ainda não existe)
```

## Rodar

```
cd front
npm install
npm run dev        # http://localhost:5173 (também abre na rede local, pra testar no celular)
npm run build      # checa tipos e gera dist/ com service worker
npm run preview    # serve o build, aí dá pra instalar como app
```

## Telas

- **Entrar** (`/entrar`): login e cadastro. Sem conta, qualquer tela leva pra cá.
- **Cadastro guiado** (`/bem-vindo`): depois de criar a conta: foto de perfil, jogos (qualquer jogo, digitado ou dos
  populares, até 3 no plano grátis), bio e fotos.
- **Descobrir** (`/`): deck em tela cheia. Arrasta pra direita ou toca no controle pra curtir, pra esquerda ou X pra
  passar, e "voltar" desfaz o último. Setas do teclado também funcionam. Filtros (jogo, tamanho, tipo) ficam numa
  folha no topo e na URL (`?jogo=valorant&tamanho=3&tipo=grupo`).
- **Matches** (`/matches`, `/matches/:id`): novos matches e conversas. As respostas são automáticas (mock).
- **Grupo** (`/grupo`): abre um grupo pra um jogo e tamanho e chama seus matches pras vagas.
- **Perfil** (`/perfil`): visão geral (foto, elo nos jogos, gostos, galeria). Edição em `/perfil/editar`.

## Onde trocar o mock pela API

- `front/src/data/cards.ts`: os cards do deck. `likesYou` simula se o outro lado curtiu você; as fotos vêm do pravatar.cc.
- `front/src/stores/finduo.ts`: `signIn()`, `deck()`, `decide()`, `send()`, plano (`account.plan`) e o grupo.
  É aqui que entram as chamadas do back.
- `front/src/components/PlusSheet.vue`: a oferta do Plus. O botão de assinar só mostra um aviso.
- O carregamento do deck é simulado em `views/Descobrir.vue` (um timeout que vira o fetch).

## Visual

Escuro e minimalista, com o roxo `#7c3aed` como cor da marca e Inter como fonte.
Cores, raios (botões em 12px) e espaçamentos estão em `front/src/styles/tokens.css`.
