# Mocks e simulação no front

## Dados de demonstração (`src/mocks/`)

| Arquivo | Conteúdo |
|---|---|
| `cards.ts` | 22 cards do deck (14 originais + 8 novos), jogadores e grupos, em 8 jogos |
| `users.ts` | 31 jogadores derivados dos cards + estilos, objetivos, status, IDs. Horas calculadas por hash (fixas) |
| `world.ts` | `createWorld(now)`: 13 partidas, 6 comunidades, 4 times, 12 posts, 22 avaliações, 5 notificações; textos de resposta |

Regras: nada é aleatório (escolhas por `hash()`/`pickBy()`), datas relativas ao momento do seed, tudo marcado `demo: true`.
Telas não importam `mocks/` direto: passam por serviços.

## Simulador (`src/services/local/simulator.ts`)

Fila persistida em `db.sims`. Um relógio de 500 ms roda o que venceu; ao abrir o app, roda o que venceu com ele fechado.

| Evento | Quem agenda | O que faz |
|---|---|---|
| `msg-deliver`, `msg-reply` | enviar mensagem | marca entregue; resposta do jogador (marca lidas) |
| `group-reply` | mensagem no grupo | alguém do grupo responde |
| `party-host-decision` | pedir pra entrar | anfitrião aprova se você cumpre elo/plataforma/mic, senão recusa com motivo |
| `party-invite-answer` | convidar pra partida | convidado aceita se não está indisponível e há vaga |
| `party-incoming-request` | criar partida pública | até 2 jogadores compatíveis pedem pra entrar |
| `community-approval` | pedir pra entrar em privada | dono aprova |
| `community-incoming`, `community-invite-answer` | criar comunidade / convidar | pedidos ou entradas de demonstração |
| `team-answer` | candidatar-se | time responde pelos requisitos (elo, mic) |
| `team-incoming` | abrir vaga | até 2 candidaturas de demonstração |
| `post-reaction` | publicar | 2 jogadores do mesmo jogo curtem (um comenta) |

- Tudo que sai do simulador tem `simulated: true` e aparece como **simulação**.
- **Desligar**: Privacidade → "Respostas simuladas" (ou no menu do chat). Cancela a fila e nada novo é agendado.

## Restaurar e limpar

- **Restaurar dados de demonstração**: recria o mundo (partidas, comunidades, times, feed, avaliações, notificações). Mantém conta, perfil, matches e conversas.
- **Apagar tudo / Excluir conta de demonstração**: limpa `localStorage` e IndexedDB e volta pro login.
- Conta nova (cadastro): começa do zero com um mundo de demonstração novo.

## Testes

`npx vitest run` usa o mesmo banco local em memória (sem `localStorage`), relógio fixo (`src/test/world.ts`)
e roda o simulador avançando o tempo.
