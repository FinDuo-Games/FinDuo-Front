# Modelo de dados

Tipos em `src/domain/types.ts`. Estado persistido em `src/services/local/db.ts` (`DbState`).

## Onde cada coisa fica

| Dado | Onde | Chave |
|---|---|---|
| Todo o estado do app | `localStorage` | `finduo:v2` |
| Versão anterior (migrada na 1ª carga) | `localStorage` | `finduo:v1` (lida, não apagada) |
| Imagens do chat, feed, capas e logos | IndexedDB | banco `finduo-media`, store `media` |
| Preferências de tela (filtros do Agora) | `localStorage` | `finduo:pref:*` |

## DbState

| Campo | Tipo | O que é |
|---|---|---|
| `account` | `Account \| null` | e-mail, data, cadastro concluído, plano (`free`/`plus`). Nunca senha. |
| `me` | `Profile` | perfil: nick, fotos, jogos (elo/função), estilos, objetivos, IDs, agenda, horas, cor |
| `decisions`, `history` | `Record<cardId, like\|pass>`, `cardId[]` | deck |
| `conversations` | `Conversation[]` | matches (`id` = card) e diretas (`id` = `dm-<userId>`), com `ChatMessage[]` |
| `favorites` | `UserId[]` | jogadores favoritos |
| `presence` | `{ status, game?, since }` | seu status agora |
| `group` | `Group \| null` | grupo atual: líder, moderadores, cards no grupo, chat, histórico, convite |
| `parties` | `Party[]` | partidas (participantes, pedidos, convites, recusados) |
| `communities` | `Community[]` | membros, papéis, pedidos, convites, eventos |
| `teams`, `applications` | `Team[]`, `Application[]` | times, vagas e candidaturas |
| `posts` | `Post[]` | feed (curtidas, salvos, comentários, compartilhamentos) |
| `reviews` | `Review[]` | avaliações (notas por categoria, experiência, denúncia) |
| `notifications`, `notificationPrefs` | | central de notificações |
| `privacy`, `blocked`, `reports` | | privacidade e moderação |
| `integrations` | `Record<discord\|steam\|riot, { linked, handle, at }>` | só interface |
| `sims` | `SimJob[]` | fila do simulador (`kind`, `payload`, `due`) |
| `seededAt` | `number` | quando o mundo de demonstração foi criado |

## Identidades

- `ME = 'me'` é você em qualquer relação (participante, autor, membro, avaliador).
- Jogadores de demonstração: `u1`…`u31` (`src/mocks/users.ts`).
- Cards do deck: `c1`…`c22`. Card de jogador tem 1 membro; card de grupo, vários.

## Status derivados (não salvos)

- **Partida**: `completa` (sem vaga) e `finalizada` por horário vêm de `effectiveStatus()` (`domain/parties.ts`).
- **Compatibilidade**: sempre recalculada (`domain/compatibility.ts`), nunca salva.
- **Reputação**: médias e selos calculados das avaliações não denunciadas (`domain/reputation.ts`).
- **Períodos do card** (Manhã, Noite...): derivados da agenda ao salvar (`periodsOf`).

## Migração v1 → v2

`migrateV1()` em `db.ts`: perfil ganha estilos/objetivos/IDs/horas vazios e uma agenda montada pelos períodos antigos;
matches viram conversas (mensagens antigas marcadas como lidas); o lobby vira `group` com você como líder.
