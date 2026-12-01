# Auditoria do FinDuo (antes da 2.0)

Data: 30/11/2026 · Escopo: repositório `finduo-web` (só front) no commit `18469a0` + alterações locais não commitadas.

## 1. Resumo

O FinDuo é um PWA mobile-first em Vue 3 que funciona como um "Tinder de duo/squad": deck com swipe, match,
chat e um grupo (lobby) pra preencher vagas. Tudo roda no navegador com dados mock salvos no `localStorage`.
A base é pequena (~3.900 linhas), bem organizada por funcionalidade e com bom cuidado visual e de acessibilidade.
O que falta para virar uma plataforma social é estrutura: um modelo de dados que suporte várias entidades,
serviços locais com contrato, regras de negócio testáveis e uma navegação que aguente mais áreas.

## 2. Stack e dependências

| Pacote | Versão | Situação |
|---|---|---|
| vue | ^3.5.46 | atual |
| vite | ^8.4.0 | atual |
| typescript | ^6.0.3 | atual |
| pinia | ^4.1.0 | atual |
| vue-router | ^5.6.0 | atual |
| motion | ^14.14.0 | atual (swipe, molas, transições) |
| animejs | ^4.5.0 | atual (comemorações) |
| vite-plugin-pwa | ^2.0.0 | atual |
| lucide-vue-next | ^1.0.0 | ícones |
| vue-tsc | ^3.3.14 | checagem de tipos no build |

- **Não havia test runner.** Foi adicionado `vitest` (dev) nesta etapa.
- Build de partida (`npm run build`): **passa**, sem erros de tipo. Bundle principal ~200 kB (75 kB gzip).

## 3. Funcionalidades encontradas

| Área | Arquivo | Estado |
|---|---|---|
| Login/cadastro | `features/auth/Entrar.vue` | simulado (qualquer e-mail entra, senha nunca é salva) |
| Cadastro guiado | `features/onboarding/Onboarding.vue` | completo (foto, jogos, bio, fotos, comemoração) |
| Deck com swipe | `features/discover/*` | completo (Motion, peteleco, carimbos, teclado, filtros na URL) |
| Match | `Descobrir.vue` + `celebrate.ts` | completo (Anime.js) |
| Curtiram você | `Matches.vue` (não commitado) | completo, grátis |
| Chat | `features/matches/Chat.vue` | básico: texto, respostas automáticas aleatórias |
| Grupo (lobby) | `features/group/Grupo.vue` | um grupo por vez, convites a matches, pedidos (Plus primeiro) |
| Perfil | `features/profile/*` | completo: capa, progresso, elo, gostos, galeria, edição |
| Plus | `features/plus/PlusSheet.vue` | só vitrine; **não havia como testar o estado Plus** |
| PWA | `vite.config.ts` | manifest + service worker |

## 4. Simulado ou incompleto

1. **Respostas do chat aleatórias** (`Math.random`) e não identificadas como simulação; não dá pra desligar.
2. **Plano Plus inalcançável**: `account.plan` só é `'free'`; nada muda pra `'plus'`, então os ramos Plus nunca rodam.
3. **"Quem curtiu você"** é uma flag fixa (`likesYou`) no card.
4. **Pedidos pro grupo** são "jogadores do mesmo jogo que não são matches"; não chegam com o tempo.
5. **Sem compatibilidade**: o deck é a lista de cards na ordem do arquivo, sem pontuação nem explicação.
6. **Sem bloqueio, denúncia ou privacidade.**
7. **Horários** são só rótulos (Manhã/Tarde/Noite...), sem agenda semanal.
8. **Fotos dos mocks** vêm do pravatar.cc (precisa de internet; há fallback de iniciais).
9. **"Esqueci a senha"** só mostra um aviso (correto para esta etapa).

## 5. Problemas de arquitetura

| Problema | Onde | Impacto |
|---|---|---|
| Store único "faz-tudo" | `stores/finduo.ts` | conta, perfil, deck, chat e grupo misturados; difícil crescer e testar |
| Tipos de domínio dentro de mocks | `mocks/cards.ts` define `Card`/`Player` | features dependem de mocks pra tipar |
| Features importam mocks direto | `Entrar.vue`, `Descobrir.vue` | acoplamento ao dado fake |
| Sem camada de serviço | `services/http.ts` existe mas nada usa | troca pro back exigiria reescrever telas |
| Dados não determinísticos | `pick()` com `Math.random` | conversas diferentes a cada vez; impossível testar |
| Timers soltos no store | `send()` usa `setTimeout` | resposta se perde ao recarregar |
| Fotos em data URL no `localStorage` | perfil e galeria | ok hoje; estoura a cota se chat/feed guardarem imagens |
| CSS duplicado | `.count`, `.block-head`, `.row`, `.small`, `.glass` em várias telas | inconsistência visual e retrabalho |
| Clonagem via `JSON.parse(JSON.stringify())` | edição de perfil, onboarding | funciona, mas perde tipos e `undefined` |
| Ordem das telas fixa | `shared/lib/motion.ts` (`ORDER`) | não acompanha rotas novas |
| Sem testes | — | regressões passam despercebidas |

Não há dependências circulares hoje. A regra "feature não importa outra feature" é respeitada (exceção documentada: `plus`).

## 6. Pontos fortes a preservar

- Deck com física de mola, peteleco, carimbos, carta de trás crescendo e atalhos de teclado.
- Transições horizontais entre abas, folhas que sobem, cascata nas listas, comemoração do match.
- Acessibilidade: rótulos em botões de ícone, `aria-live`, foco visível, `prefers-reduced-motion`.
- Tokens visuais centralizados (`tokens.css`): escuro, roxo `#7c3aed`/`#8b5cf6`, Inter, raio 12px.
- Filtros na URL (dá pra compartilhar o link do deck filtrado).
- Trabalho local não commitado (Curtiram você, Plus no voltar, pedidos do grupo) — mantido e integrado.

## 7. Oportunidades

- Modelo de dados único e versionado, com migração do `finduo:v1` (ninguém perde perfil nem matches).
- Serviços locais com contrato TypeScript, um por área, prontos pra virar HTTP.
- Regras puras em `domain/` (compatibilidade, agenda, partidas, reputação, privacidade, planos) com testes.
- Simulador persistente (fila de eventos com horário) no lugar de `setTimeout` solto, com chave liga/desliga.
- IndexedDB pra imagens do chat e do feed.
- Componentes reutilizáveis (status, elo, compatibilidade, cards de partida/comunidade/time, estados vazios, esqueletos).
- Navegação em 5 abas com subnavegação por seção.

Plano de execução: [ROADMAP.md](ROADMAP.md). Desenho técnico: [ARCHITECTURE.md](ARCHITECTURE.md).
