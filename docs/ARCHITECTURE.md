# Arquitetura do front (FinDuo 2.0)

O FinDuo continua **só front**. Não existe back, banco, API própria nem servidor nesta etapa. Toda funcionalidade
roda no navegador com dados de demonstração, regras locais e persistência local. O back será separado e entra
trocando a implementação dos serviços (`src/services/*.service.ts`), sem mexer nas telas.

## Camadas

```
features/*  (telas)  ──▶  stores/* (Pinia)  ──▶  services/*.service.ts  ──▶  services/local/db.ts (estado persistido)
     │                        │                        │                              │
     └──▶ shared/*            └──▶ domain/* (regras puras, tipos)  ◀──────────────────┘
                                                                     mocks/* (dados de demonstração, seed)
```

| Pasta | Responsabilidade | Pode importar |
|---|---|---|
| `domain/` | tipos do negócio e regras puras (compatibilidade, agenda, partidas, reputação, privacidade, planos). Sem Vue, sem `window`. | só `domain/` |
| `mocks/` | dados de demonstração e `createSeed(now)` | `domain/` |
| `services/local/` | banco local reativo (`db`), `localStorage`, IndexedDB (mídia), simulador | `domain/`, `mocks/` |
| `services/*.service.ts` | contrato de cada área + implementação local (validação, efeitos, notificações) | `domain/`, `services/local/`, outros serviços |
| `stores/` | estado de tela (Pinia): fatias do `db`, derivados e ações que chamam serviços | `domain/`, `services/` |
| `shared/` | componentes, composables, libs de animação e estilos | `domain/`, `stores/` (só widgets conectados) |
| `features/` | telas por área | tudo acima; **não importa outra feature** (exceção: `plus`) |
| `app/` | casca, rotas, navegação | tudo |

Regras: sem dependência circular; `domain` nunca importa de fora; mocks não são importados por telas.

## Estado e persistência

- **`services/local/db.ts`**: um objeto `reactive<DbState>` é a fonte da verdade local. Tudo que muda passa por
  um serviço. Um `watch` profundo grava em `localStorage` (chave `finduo:v2`) com debounce.
- **Migração**: na primeira carga, se existir `finduo:v1` (versão anterior), conta, perfil, decisões, matches e
  grupo são convertidos pro modelo novo. Nada do usuário se perde.
- **IndexedDB** (`services/local/media.ts`, banco `finduo-media`): imagens enviadas no chat, no feed e capas.
  O `db` guarda só o id da mídia. Sem IndexedDB (modo privado, testes), cai pra memória.
- **Restaurar demonstração**: `resetDemo()` recria o mundo de demonstração mantendo conta e perfil;
  `wipeAll()` apaga tudo (inclusive mídia).
- **Preferências simples** (aba lembrada etc.) ficam no `localStorage` em chaves próprias.

## Simulador

`services/local/simulator.ts` é uma **fila persistida** de eventos com horário (`db.sims`): resposta no chat,
leitura, aprovação de pedido por um anfitrião de demonstração, candidatura a um time, curtida num post...
Um relógio de 1 s executa o que venceu; ao abrir o app, o que venceu enquanto estava fechado roda na hora.

- Tudo que o simulador gera vem marcado `simulated: true` e a tela mostra **"simulação"**.
- Escolhas são determinísticas (hash do contexto), nunca `Math.random`.
- A chave **Respostas simuladas** (Privacidade) desliga o simulador e cancela a fila.

## Serviços

Um arquivo por área, cada um exportando um objeto que implementa a interface de `services/contracts.ts`:
`auth`, `users`, `discover`, `matches`, `messages`, `groups`, `parties`, `availability`, `communities`, `teams`,
`feed`, `reputation`, `notifications`, `privacy`, `integrations`.

- Comandos devolvem `Result<T>` (`{ ok: true, value }` ou `{ ok: false, error }`), com mensagem pronta pra tela.
- Consultas são síncronas sobre o `db` (no back, viram chamadas com cache no store).
- Nenhum serviço faz `fetch`. `services/http.ts` continua pronto pra quando o back existir.

## Regras de negócio (domain)

| Arquivo | O que decide |
|---|---|
| `compatibility.ts` | pontuação 0–100 determinística e configurável (pesos) + motivos "Por que vocês combinam?" |
| `deck.ts` | filtros, exclusões (decididos, bloqueados), ordenação e diversificação do deck |
| `availability.ts` | agenda semanal, exceções, períodos, sobreposição de horários |
| `parties.ts` | status efetivo, vagas, elegibilidade (elo/plataforma), permissões do anfitrião |
| `reputation.ts` | elegibilidade pra avaliar, médias, selos, ocultação de comentários negativos |
| `privacy.ts` | quem pode mandar mensagem/convite, filtros por bloqueio |
| `plans.ts` | o que é grátis e o que é Plus, limites |

## Navegação

Barra inferior com 5 abas: **Descobrir · Partidas · Comunidades · Matches · Perfil**. Cada aba tem uma
subnavegação no topo:

| Aba | Subnavegação | Rotas |
|---|---|---|
| Descobrir | Deck · Agora | `/`, `/agora` |
| Partidas | Partidas · Grupo · Agenda | `/partidas`, `/grupo`, `/disponibilidade` |
| Comunidades | Comunidades · Feed · Times | `/comunidades`, `/feed`, `/times` |
| Matches | — | `/matches`, `/matches/:id` (chat) |
| Perfil | atalhos pra integrações, privacidade, Plus | `/perfil/*` |

Notificações ficam no sino do topo (`/notificacoes`), perfis públicos em `/jogador/:id`.
