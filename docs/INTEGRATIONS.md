# Integrações

**Nenhuma integração externa funciona nesta etapa.** O front não faz OAuth, não chama APIs de terceiros e não
inventa estatísticas. As telas existem pra validar a experiência e mostram sempre "Integração futura · modo demonstração".

| Integração | Hoje (front) | O que o back precisa fazer |
|---|---|---|
| Discord | guarda o usuário digitado; "copiar convite" copia um link de demonstração (`discord.gg/finduo-demo`) | OAuth2, criar convites reais, opcionalmente bot pra canais de partida |
| Steam | valida formato (Steam ID de 17 dígitos ou URL personalizada); mostra biblioteca de demonstração sem horas | OpenID Steam, Web API (biblioteca, horas) com chave no servidor |
| Riot Games | valida `nome#tag`; mostra os jogos Riot do perfil com o elo **informado pelo usuário** | RSO (Riot Sign On) e APIs de conta/ranked com chave de produção |
| Epic / BattleTag | só campos de texto no perfil | conforme as APIs de cada empresa |
| Pagamento (Plus) | botão alterna o plano em modo demonstração, sem cobrança | gateway de pagamento, assinatura, webhooks |
| Push | notificações só locais | Web Push (VAPID) via service worker já existente |
| Mídia | imagens no IndexedDB do aparelho | armazenamento de arquivos (upload, URLs assinadas) |

Ligando no back: `src/services/http.ts` (cliente com `VITE_API_URL` e Bearer). Cada serviço em `src/services/*.service.ts`
implementa um contrato de `src/services/contracts.ts`; basta trocar a implementação.
