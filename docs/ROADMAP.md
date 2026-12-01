# Roadmap · FinDuo 2.0 (só front)

Legenda: ✅ feito · 🟡 parcial · ⬜ pendente. Detalhe de cada item em [FEATURES.md](FEATURES.md).

## Fase 1 · Fundação e descoberta

| Item | Estado |
|---|---|
| Auditoria (`AUDIT.md`) | ✅ |
| Arquitetura em camadas (`domain` → `services` → `stores` → `features`) | ✅ |
| Banco local versionado (`finduo:v2`) + migração do v1 + IndexedDB pra mídia | ✅ |
| 15 serviços locais com contrato (`services/contracts.ts`) | ✅ |
| Perfil gamer expandido | ✅ |
| Disponibilidade (status + agenda semanal + exceções) | ✅ |
| Matchmaking inteligente (compatibilidade, motivos, filtros, ordem, diversificação) | ✅ |
| Bora jogar agora | ✅ |

## Fase 2 · Jogabilidade e organização

| Item | Estado |
|---|---|
| Central de partidas | ✅ |
| Convites (partida, grupo, comunidade) | ✅ |
| Calendário | ✅ |
| Evolução dos grupos | ✅ |
| Chat evoluído | ✅ |
| Central de notificações | ✅ (push real: futuro) |

## Fase 3 · Comunidade

| Item | Estado |
|---|---|
| Comunidades | ✅ |
| Times e clãs | ✅ |
| Recrutamento | ✅ |
| Feed gamer | ✅ (vídeo dentro do app: futuro) |
| Reputação | ✅ |

## Fase 4 · Refinamento

| Item | Estado |
|---|---|
| Integrações demonstrativas | 🟡 só interface, por definição |
| FinDuo Plus (modo demonstração) | ✅ |
| Privacidade e moderação | ✅ no front (proteção real: back) |
| Responsividade (testado em 375 px) e acessibilidade | ✅ |
| Testes (59: regras e serviços) | ✅ |
| Polimento visual | ✅ |

## Próximos passos

1. Back separado: autenticação, usuários reais, partidas/comunidades/times/feed persistidos, WebSocket pro chat.
2. Trocar cada `*.service.ts` pela versão HTTP (o contrato já existe).
3. Moderação de verdade (fila de denúncias, bloqueio no servidor).
4. Integrações oficiais (Discord, Steam, Riot), push e pagamento.
5. Testes de componente/E2E (Playwright) nos fluxos principais.
