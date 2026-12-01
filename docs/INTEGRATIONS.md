# Integrações

**Só a Steam tem integração de verdade preparada** (desligada até você configurar a chave, veja abaixo). As outras não funcionam nesta etapa. O front não faz OAuth, não chama APIs de terceiros e não
inventa estatísticas. As telas existem pra validar a experiência e mostram sempre "Integração futura · modo demonstração".

| Integração | Hoje (front) | O que o back precisa fazer |
|---|---|---|
| Discord | guarda o usuário digitado; "copiar convite" copia um link de demonstração (`discord.gg/finduo-demo`) | OAuth2, criar convites reais, opcionalmente bot pra canais de partida |
| Steam | **preparada**: "Entrar com a Steam" (OpenID) + jogos e horas pela Web API, via funções do Vercel em `api/steam/`. Sem chave: modo demonstração (ID digitado) | já feito em `api/steam/`; falta só a chave |
| Riot Games | valida `nome#tag`; mostra os jogos Riot do perfil com o elo **informado pelo usuário** | RSO (Riot Sign On) e APIs de conta/ranked com chave de produção |
| Epic / BattleTag | só campos de texto no perfil | conforme as APIs de cada empresa |
| Pagamento (Plus) | botão alterna o plano em modo demonstração, sem cobrança | gateway de pagamento, assinatura, webhooks |
| Push | notificações só locais | Web Push (VAPID) via service worker já existente |
| Mídia | imagens no IndexedDB do aparelho | armazenamento de arquivos (upload, URLs assinadas) |

Ligando no back: `src/services/http.ts` (cliente com `VITE_API_URL` e Bearer). Cada serviço em `src/services/*.service.ts`
implementa um contrato de `src/services/contracts.ts`; basta trocar a implementação.

## Ligando a Steam

As funções ficam em `api/` (funções do Vercel, sem dependência nova). Nada é salvo no servidor: o Steam ID
verificado vai num cookie `HttpOnly` assinado, e o app guarda o perfil e os jogos no aparelho.

| Rota | O que faz |
|---|---|
| `GET /api/steam/status` | `{ configured }`: o app mostra o botão só quando é `true` |
| `GET /api/steam/login` | manda pra página de login da Steam |
| `GET /api/steam/callback` | confere a resposta com a Steam (`check_authentication`), grava o cookie e volta pra `/perfil/integracoes?steam=ok` |
| `GET /api/steam/me` | nick, avatar, link do perfil e até 50 jogos com horas (ordem: mais jogado) |
| `POST /api/steam/logout` | apaga o cookie |

Pra ligar:

1. Crie a chave em https://steamcommunity.com/dev/apikey (grátis, com uma conta Steam). Domínio: `finduo-three.vercel.app`.
2. No Vercel → projeto → Settings → Environment Variables, adicione:
   - `STEAM_API_KEY`: a chave
   - `STEAM_SESSION_SECRET`: um texto aleatório com 32+ caracteres (ex.: gerado por um gerenciador de senhas)
3. Faça um novo deploy. A tela de Integrações passa a mostrar "Entrar com a Steam".

Notas:
- Jogos só aparecem se a pessoa deixar "Detalhes do jogo" público na Steam; senão a tela explica como liberar.
- Rodando só o Vite (`npm run dev`) as funções não existem e a tela fica em demonstração. Pra testar local, use `vercel dev`.
- `vercel.json` não reescreve `/api/*` pro `index.html`, e o service worker não responde por `/api/*`.
