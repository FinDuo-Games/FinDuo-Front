# FinDuo: documentação do projeto

> App mobile (PWA) pra achar **duo, trio, squad ou time** pra jogar. Funciona tipo Tinder: você vê jogadores e grupos
> com vagas abertas, curte ou passa, dá match, conversa e monta seu grupo.

Este documento descreve o front inteiro, tela por tela. Estado atual: **só front**, com dados mock salvos no
navegador. O back vai ser separado (não é monolito) e entra pela camada `src/services/`.

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Mapa de telas e navegação](#2-mapa-de-telas-e-navegação)
3. [Tela: Entrar (login e cadastro)](#3-tela-entrar-login-e-cadastro)
4. [Tela: Cadastro guiado (onboarding)](#4-tela-cadastro-guiado-onboarding)
5. [Tela: Descobrir (deck)](#5-tela-descobrir-deck)
6. [Tela: Matches](#6-tela-matches)
7. [Tela: Chat](#7-tela-chat)
8. [Tela: Grupo](#8-tela-grupo)
9. [Tela: Perfil](#9-tela-perfil)
10. [Tela: Editar perfil](#10-tela-editar-perfil)
11. [Janela: FinDuo Plus](#11-janela-finduo-plus)
12. [Elementos globais](#12-elementos-globais)
13. [Planos: Grátis x Plus](#13-planos-grátis-x-plus)
14. [Dados e estado](#14-dados-e-estado)
15. [Arquitetura e pastas](#15-arquitetura-e-pastas)
16. [Visual e animações](#16-visual-e-animações)
17. [O que é simulado hoje e como ligar no back](#17-o-que-é-simulado-hoje-e-como-ligar-no-back)
18. [Como rodar](#18-como-rodar)

---

## 1. Visão geral

| Item | Valor |
|---|---|
| Nome | FinDuo |
| Tipo | PWA mobile-first (instala no celular como app) |
| Público | Quem joga online e quer achar gente pra jogar junto |
| Proposta | Facilitar encontrar parceiros: quem curtiu você é visível pra todos, sem paywall |
| Stack | Vue 3, Vite, TypeScript, Pinia, vue-router, vite-plugin-pwa |
| Animação | Motion (molas, swipe, transições) e Anime.js (comemorações) |
| Repositório | https://github.com/gaboel0/FinDuo (só o front) |

**Conceitos do domínio**

- **Card**: o que aparece no deck. Pode ser um **jogador** procurando grupo ou um **grupo** com vagas abertas.
- **Tamanho de grupo**: Duo (2), Trio (3), Squad (4), Time (5). Cada jogo aceita só alguns tamanhos.
- **Match**: quando você curte alguém que também curtiu você. Abre uma conversa.
- **Grupo (lobby)**: grupo que você abre pra um jogo e tamanho; você chama matches ou aceita pedidos pras vagas.
- **Plano**: Grátis ou Plus (ver [seção 13](#13-planos-grátis-x-plus)).

**Catálogo de jogos** (`src/domain/games.ts`): Valorant, Counter-Strike 2, League of Legends, Fortnite,
Apex Legends, Rainbow Six Siege, Rocket League e Warzone, cada um com elos, funções e tamanhos de grupo próprios.
O usuário também pode **digitar qualquer outro jogo** (fica salvo como jogo personalizado).

---

## 2. Mapa de telas e navegação

| Rota | Tela | Barra de abas | Acesso |
|---|---|---|---|
| `/entrar` | Entrar (login e cadastro) | não | público |
| `/bem-vindo` | Cadastro guiado | não | só conta nova que ainda não terminou |
| `/` | Descobrir | sim | logado |
| `/matches` | Matches | sim | logado |
| `/matches/:id` | Chat | não | logado |
| `/grupo` | Grupo | sim | logado |
| `/perfil` | Perfil | sim | logado |
| `/perfil/editar` | Editar perfil | não | logado |

**Regras de acesso** (`src/app/router.ts`)

- Sem conta: qualquer rota leva pra `/entrar` (guardando a rota de volta em `?volta=`).
- Logado indo pra `/entrar`: vai pro app (ou pro cadastro guiado, se a conta é nova).
- Conta nova sem cadastro terminado: qualquer rota leva pra `/bem-vindo`.
- Rota desconhecida: volta pra `/`.

**Fluxo principal**

```
Entrar ──criar conta──▶ Cadastro guiado (foto → jogos → bio → fotos → pronto) ──▶ Descobrir
   └────entrar─────────────────────────────────────────────────────────────────▶ Descobrir

Descobrir ──curtir quem curtiu você──▶ "Deu match!" ──▶ Chat
Matches ──▶ Chat ──▶ "Chamar pro meu grupo"
Grupo ──▶ aceitar pedidos / chamar matches
Perfil ──▶ Editar perfil | Alterar plano | Sair
```

**Transição entre telas**: swipe horizontal. A ordem é Descobrir → Matches → Grupo → Perfil; ir pra uma aba à
direita faz a tela entrar pela direita, e voltar faz ela entrar pela esquerda. Chat e Editar perfil entram pela
direita, como uma tela por cima.

---

## 3. Tela: Entrar (login e cadastro)

**Arquivo**: `src/features/auth/Entrar.vue` · **Rota**: `/entrar` (aceita `?modo=criar` pra abrir já no cadastro)

**Layout**

- Fundo: mosaico com as fotos dos jogadores em 3 colunas rolando devagar, inclinado, sumindo num degradê preto.
- Centro: logo **FinDuo** ("Duo" em roxo) e a frase "Ache seu duo, trio ou squad pra jogar."
- Embaixo: painel preto com um seletor **Entrar | Criar conta** (a parte escolhida desliza).

**Modo Entrar**

| Campo | Regra |
|---|---|
| E-mail | obrigatório, formato de e-mail |
| Senha | obrigatória; botão de olho mostra/esconde |

- Link **Esqueci a senha**: mostra aviso de que a recuperação chega junto com o servidor.
- Botão **Entrar** (mostra "Entrando…" com spinner).
- Rodapé: "Não tem conta? **Cadastre-se**".
- Depois de entrar: volta pra tela que a pessoa tentou abrir, ou pra Descobrir.

**Modo Criar conta**

| Campo | Regra |
|---|---|
| Nick | obrigatório, mínimo 3 letras, máx. 20 |
| E-mail | obrigatório, formato de e-mail |
| Senha | mínimo 6 caracteres |

- Botão **Criar conta** e texto de aceite dos Termos de uso e da Política de privacidade.
- Depois de criar: conta nova começa do zero (perfil, curtidas, matches e grupo limpos) e vai pro
  [cadastro guiado](#4-tela-cadastro-guiado-onboarding).

**Validação**: os erros aparecem em vermelho embaixo de cada campo e o cursor vai pro primeiro campo com problema.

**Hoje é simulado**: qualquer e-mail válido entra; só o e-mail fica salvo, a senha nunca é guardada.

---

## 4. Tela: Cadastro guiado (onboarding)

**Arquivo**: `src/features/onboarding/Onboarding.vue` · **Rota**: `/bem-vindo`

Assistente em 4 etapas, com barra de progresso no topo, botão de voltar e um botão principal fixo embaixo.
As etapas deslizam pro lado. Tudo é editado num rascunho e só vai pro perfil no fim.

### Etapa 1: Foto de perfil

- Título "Sua foto de perfil" e dica de usar uma foto com o rosto.
- Foto redonda grande com botão de câmera; tocar abre a galeria do celular.
- A imagem é cortada em quadrado e reduzida no aparelho (480 px).
- **Continuar** só libera com foto; **Pular** no topo deixa seguir sem.

### Etapa 2: Jogos

- Título "O que você joga?" e contador **"X de 3"** (no Plus, "de ∞").
- Link **Mais jogos com Plus** abre a [oferta do Plus](#11-janela-finduo-plus).
- **Campo de busca** "Digite qualquer jogo":
  - sugere jogos do catálogo enquanto digita (ignora acento e maiúscula);
  - se o jogo não existe no catálogo, oferece **Adicionar "nome"**;
  - Enter adiciona direto.
- **Populares**: grade com os 8 jogos do catálogo pra tocar e escolher.
- **Seu elo e função**: um bloco por jogo escolhido, com sigla, nome e X pra tirar.
  - Jogo do catálogo: listas de elo e função.
  - Jogo digitado: campos livres de elo e função (opcionais).
- Tentar adicionar um 4º jogo no plano grátis abre a oferta do Plus.
- **Continuar** precisa de pelo menos 1 jogo.

### Etapa 3: Bio

- Título "Conta um pouco de você".
- Texto de até 200 caracteres, com contador.
- **Ideias** prontas pra tocar e adicionar: "Procuro duo fixo.", "Jogo mais de noite.", "Tenho mic e Discord.",
  "Sem tilt, só resenha.", "Quero subir de elo.", "Jogo pra relaxar."
- Opcional: o botão vira **Pular** se a bio estiver vazia.

### Etapa 4: Fotos

- Título "Mostre seu setup".
- Grade de 6 espaços (formato 4:5) pra adicionar e remover fotos da galeria.
- Opcional: o botão vira **Pular e concluir** sem fotos, ou **Concluir** com fotos.

### Tela final: Perfil pronto!

- Comemoração com Anime.js: título cai letra por letra, foto entra girando, corações roxos explodem do centro.
- Mostra sua foto, "nick, agora é achar seu duo." e a lista de jogos com elo.
- Botão **Começar a procurar** leva pra Descobrir.

---

## 5. Tela: Descobrir (deck)

**Arquivos**: `src/features/discover/Descobrir.vue`, `SwipeCard.vue` · **Rota**: `/`

**Layout**

- A foto do card ocupa **a tela inteira**, por trás de tudo (inclusive da barra de abas flutuante).
- Topo (por cima da foto): logo **FinDuo**, botão **Montar perfil** (só se o perfil não tem nick) e botão de
  **filtros** (com bolinha roxa quando há filtro ativo).
- Base do card: etiquetas (jogo e "Procura duo" ou "2 vagas"), nome grande, elo · função ou "Grupo de squad",
  cidade e botão **ⓘ**.
- Card de grupo: a foto vira mosaico com os membros, e embaixo aparecem as fotos dos membros e círculos "+" pras vagas.

**Botões de ação** (redondos, flutuando acima da barra de abas)

| Botão | Ação | Plano |
|---|---|---|
| ↺ amarelo | Voltar o último perfil | **Plus** (no grátis abre a oferta; tem bolinha roxa de brilho) |
| ✕ vermelho | Passar | todos |
| 🎮 roxo em fundo preto | Curtir ("Bora") | todos |

**Gestos e atalhos**

- Arrastar pra direita: curtir. Pra esquerda: passar. Aparece o carimbo **BORA** (verde) ou **PASSO** (vermelho).
- Um peteleco rápido decide mesmo arrastando pouco; soltar no meio volta com efeito de mola.
- A carta de trás cresce enquanto você arrasta a da frente.
- Tocar no card ou no **ⓘ** abre os detalhes por cima da foto: bio, o que procura, horários, plataforma,
  microfone, clima e, em grupos, a lista de membros com função e elo.
- Teclado: **→** curtir, **←** passar, **Backspace** voltar (Plus), **Esc** fecha janelas.
- Celular vibra ao curtir e ao dar match.

**Filtros** (folha que sobe de baixo; ficam na URL, ex.: `?jogo=valorant&tamanho=3&tipo=grupo`)

- **Jogo**: Todos ou um dos 8 do catálogo.
- **Tamanho**: Qualquer, Duo, Trio, Squad, Time (tamanhos que o jogo não aceita ficam desativados).
- **Mostrar**: Todos, Jogadores ou Grupos.
- Botões **Limpar** e **Aplicar**.

**"Deu match!"** (quando você curte quem já curtiu você)

- Tela escura com o título caindo letra por letra, as duas fotos se encontrando e corações explodindo.
- Botões **Mandar mensagem** (abre o chat) e **Continuar procurando**.

**Estados**

- Carregando: bloco cinza pulsando.
- Fila vazia: "Acabou por aqui", com **Limpar filtros** (se houver) e **Rever quem eu pulei**.

---

## 6. Tela: Matches

**Arquivo**: `src/features/matches/Matches.vue` · **Rota**: `/matches`

Três seções, de cima pra baixo:

1. **Curtiram você** (grátis, sem esconder ninguém): todo mundo que curtiu você e ainda espera resposta, com
   contador roxo. Cada linha tem foto, nome, jogo · elo e dois botões:
   - **✕** passa;
   - **🎮** curte de volta e vira match na hora.
2. **Novos matches**: fileira horizontal de fotos redondas (anel roxo se tem mensagem nova) dos matches com quem
   você ainda não falou. Tocar abre o chat.
3. **Mensagens**: conversas em andamento, com foto, nome, horário, jogo · elo, prévia da última mensagem
   ("Você: …" quando foi sua) e bolinha roxa se não lida.

**Estado vazio**: "Nenhum match ainda" com botão **Descobrir jogadores**.

O número na aba Matches soma **mensagens não lidas + curtidas esperando resposta**.

---

## 7. Tela: Chat

**Arquivo**: `src/features/matches/Chat.vue` · **Rota**: `/matches/:id`

- **Topo**: voltar, foto, nome, jogo · elo e botão **⋯**.
- **Menu ⋯**: "Desfazer o match apaga a conversa pros dois." com **Cancelar** e **Desfazer match**.
- **Faixa do grupo** (abaixo do topo), conforme o caso:
  - **Chamar pro meu grupo**: se você tem um grupo aberto no mesmo jogo e cabe;
  - "✓ Está no seu grupo": se já foi chamado;
  - **Abrir um grupo**: se você não tem grupo.
- **Conversa**: começa com a foto e "Vocês deram match. Combinem horário e jogo."; balões arredondados
  (os seus em roxo, à direita), cada um com horário. Mensagem nova entra com mola do lado de quem mandou.
- **Campo de mensagem** (até 500 caracteres) e botão de enviar roxo.
- Abrir a conversa marca como lida.

**Hoje é simulado**: o match abre com uma mensagem automática e cada mensagem sua recebe uma resposta pronta
depois de 1 a 2 segundos.

---

## 8. Tela: Grupo

**Arquivo**: `src/features/group/Grupo.vue` · **Rota**: `/grupo`

### Sem grupo: "Abra um grupo"

| Campo | Opções |
|---|---|
| Jogo | jogos do catálogo (começa no primeiro jogo do catálogo que está no seu perfil) |
| Tamanho | só os tamanhos que o jogo aceita (ex.: "Trio · 3") |
| Clima | Competitivo, Casual, Tryhard, Só zoeira, Aprendendo |
| Recado | opcional, até 160 caracteres |

Botão **Abrir grupo**.

### Com grupo aberto

1. **Cartão do grupo**: jogo · clima, tamanho em destaque (ex.: "Trio"), fotos de quem está e círculos das vagas,
   barra de progresso, "Faltam N vagas" ou "Grupo fechado. Bora jogar!" e o recado.
2. **No grupo**: quem você já colocou, com botão **Tirar**.
3. **Pedidos pra entrar** (enquanto houver vaga), com contador:
   - aviso "Quem é Plus aparece primeiro.";
   - **quem é Plus vem no topo**, com fundo roxo e etiqueta "Plus";
   - cada pedido tem **✕** (recusar) e **Aceitar** (ou "Não cabe" se o grupo não comporta).
4. **Seus matches em [jogo]**: matches do mesmo jogo pra **Chamar** (ou "Não cabe"). Sem nenhum: link
   **Procurar agora** abre o Descobrir filtrado no jogo.
5. **Fechar grupo** com confirmação ("Fechar e soltar todo mundo?").

**Vagas**: você ocupa 1. Um jogador ocupa 1; um grupo ocupa o número de membros dele.

**Hoje é simulado**: os pedidos são os jogadores do mesmo jogo que ainda não são seus matches.

---

## 9. Tela: Perfil

**Arquivo**: `src/features/profile/Perfil.vue` · **Rota**: `/perfil`

Visão geral de como os outros te veem. Botão **Editar** no topo.

1. **Capa**: foto principal grande (ou iniciais em degradê roxo com **Adicionar foto**), nick, cidade,
   plataforma e microfone.
2. **Perfil X% completo** (some ao chegar em 100%): barra roxa, link **Completar** e o que falta. Conta 6 itens:
   foto principal, nick, bio, cidade, 3 gostos e 2 fotos na galeria.
3. **Sobre**: a bio.
4. **Elo nos jogos**: um cartão por jogo com sigla, nome, função e o elo em destaque (jogos digitados aparecem
   com sigla gerada a partir do nome).
5. **Gostos**: os gostos escolhidos em roxo, mais clima e horários.
6. **Fotos** (X/6): galeria em grade; o "+" adiciona direto daqui. Tocar numa foto abre em tela cheia com
   contador, setas, **apagar** e fechar (setas do teclado e Esc funcionam).
7. **Plano**: cartão "Plano Grátis · Até 3 jogos no perfil" (ou "Plano Plus") e botão **Alterar plano**, que abre a
   [oferta do Plus](#11-janela-finduo-plus).
8. **Conta**: "Conectado como e-mail" e **Sair da conta** (volta pro login; os dados do perfil ficam no aparelho).

---

## 10. Tela: Editar perfil

**Arquivo**: `src/features/profile/EditarPerfil.vue` · **Rota**: `/perfil/editar`

Topo com voltar (sem salvar), título e **Salvar**. Também tem **Salvar perfil** no fim. Edita um rascunho; só grava
ao salvar.

| Bloco | Conteúdo |
|---|---|
| Fotos | foto principal (trocar/remover) e galeria de até 6 |
| Básico | Nick (obrigatório, mín. 3), Cidade, Bio (até 200) |
| Jogos e elo | o mesmo seletor do cadastro (busca livre + populares + elo/função), limite do plano; pelo menos 1 jogo |
| Gostos | até 8 entre 16: FPS, MOBA, Battle royale, RPG, Estratégia, Luta, Corrida, Esporte, Indie, Terror, Anime, Música, Streams, Memes, Campeonatos, Speedrun |
| Clima | Competitivo, Casual, Tryhard, Só zoeira, Aprendendo |
| Quando você joga | Manhã, Tarde, Noite, Madrugada, Fim de semana (vários) |
| Plataforma | PC, PlayStation, Xbox, Switch, Mobile |
| Microfone | botão liga/desliga ("Com mic" ou "Só chat" no card) |

Passar do limite de jogos abre a oferta do Plus.

---

## 11. Janela: FinDuo Plus

**Arquivo**: `src/features/plus/PlusSheet.vue` (folha que sobe de baixo)

Abre a partir de:

- 4º jogo no cadastro ou na edição;
- link "Mais jogos com Plus";
- botão **Voltar** no Descobrir (plano grátis);
- botão **Alterar plano** no Perfil.

Conteúdo: ícone de controle roxo, "FinDuo **Plus**", o motivo de ter aberto, os benefícios, preço
**R$ 14,90/mês**, **Assinar Plus** e **Agora não**.

**Hoje é simulado**: "Assinar Plus" só mostra que o pagamento ainda não está disponível nesta versão.

---

## 12. Elementos globais

**Barra de abas** (`src/app/App.vue`)

- Pílula preta flutuando acima da borda, sem borda e com sombra.
- Abas: **Descobrir**, **Matches** (com contador), **Grupo**, **Perfil**.
- Aba ativa: texto branco, ícone roxo e fundo roxo translúcido. Ícone dá um pulinho ao tocar.
- Some no Chat, em Editar perfil, no login e no cadastro guiado.

**Avatar**: foto redonda; sem foto (ou se falhar), iniciais num degradê.

**Vibração**: curta ao curtir e ao adicionar foto; padrão diferente em match e no fim do cadastro.

**Acessibilidade**: rótulos em todos os botões de ícone, avisos de status lidos por leitor de tela, foco visível
pelo teclado e todas as animações desligam se o sistema pedir "reduzir movimento".

---

## 13. Planos: Grátis x Plus

| Recurso | Grátis | Plus |
|---|---|---|
| Ver quem curtiu você | ✅ | ✅ |
| Curtir, passar, match, chat | ✅ | ✅ |
| Abrir grupo e aceitar pedidos | ✅ | ✅ |
| Jogos no perfil | até **3** | **ilimitados** |
| Prioridade nos grupos (pedido aparece primeiro) | — | ✅ |
| Voltar o último perfil do deck | — | ✅ |

O plano fica em `account.plan` (`'free'` ou `'plus'`); o limite de jogos em `GAME_LIMIT` no store.

---

## 14. Dados e estado

**Store** (`src/stores/finduo.ts`, Pinia), salvo no `localStorage` na chave `finduo:v1`:

| Estado | O que guarda |
|---|---|
| `account` | e-mail, data, se terminou o cadastro, plano (nunca a senha) |
| `profile` | nick, foto, galeria, plataforma, cidade, mic, clima, horários, jogos (jogo, elo, função), bio, gostos |
| `decisions` | curtiu ou passou, por card |
| `history` | ordem das decisões (pro voltar) |
| `matches` | matches com mensagens e não lidas |
| `lobby` | grupo aberto: jogo, tamanho, clima, recado, convidados e pedidos recusados |

**Derivados**: `likedYou` (quem curtiu e espera resposta), `requests` (pedidos pro grupo, Plus primeiro),
`unreadTotal`, `seatsTaken`, `gameLimit`, `isPlus`, `needsOnboarding`.

**Mocks** (`src/mocks/cards.ts`): 14 cards (jogadores e grupos) em todos os jogos do catálogo, com fotos de
exemplo do pravatar.cc. Cada card tem `likesYou` (se curtiu você) e alguns têm `plus`.

**Jogos personalizados**: salvos com id `custom:Nome`; `gameLabel()` e `gameShort()` em `src/domain/games.ts`
mostram nome e sigla.

**Fotos**: cortadas e reduzidas no aparelho (`src/shared/lib/photo.ts`) e guardadas como data URL.

---

## 15. Arquitetura e pastas

O FinDuo **não é monolito**: este repositório é só o front, e o back vai rodar separado. O front é organizado por
funcionalidade; imports usam o atalho `@/` (= `src/`).

```
src/
  main.ts              entrada
  app/                 App.vue (barra de abas, transições) e router.ts (rotas e guardas)
  features/
    auth/              Entrar.vue
    onboarding/        Onboarding.vue
    discover/          Descobrir.vue, SwipeCard.vue
    matches/           Matches.vue, Chat.vue
    group/             Grupo.vue
    profile/           Perfil.vue, EditarPerfil.vue
    plus/              PlusSheet.vue
  shared/
    components/        Avatar, Slots, GamePicker
    lib/               motion, celebrate, photo
    styles/            tokens.css, app.css
  domain/              games.ts (catálogo, elos, funções, jogos personalizados)
  services/            http.ts (cliente pro back via VITE_API_URL)
  stores/              finduo.ts
  mocks/               cards.ts
```

**Regra**: uma feature não importa de outra (exceção: `plus`, usada por onboarding, discover e profile).

---

## 16. Visual e animações

- **Estilo**: escuro e minimalista, fonte Inter.
- **Cor da marca**: roxo `#7c3aed` (tom mais claro `#8b5cf6` pra ícones; degradê roxo nos botões principais).
- **Cores de ação**: verde (BORA), vermelho (passar/erro), amarelo (voltar).
- **Raios**: todos os botões em 12px (`--radius-btn`); botões de ação do deck e fotos de perfil são redondos.
- **Tokens**: tudo em `src/shared/styles/tokens.css`.
- **Logo**: "Fin" branco + "Duo" roxo. Ícone do app: dois cards roxos sobrepostos.

| Animação | Onde | Biblioteca |
|---|---|---|
| Swipe com física de mola, peteleco, carta de trás crescendo | Descobrir | Motion |
| Troca de tela deslizando na horizontal | todas | Motion |
| Folhas subindo, menus descendo, listas em cascata | filtros, Plus, chat, matches | Motion |
| "Deu match!" e "Perfil pronto!" (letras, fotos, corações) | Descobrir, cadastro | Anime.js |
| Mosaico de fotos rolando | Entrar | CSS |

---

## 17. O que é simulado hoje e como ligar no back

| Parte | Hoje | Onde trocar |
|---|---|---|
| Login e cadastro | qualquer e-mail entra; só o e-mail é salvo | `signIn()` no store → `services/auth.ts` |
| Recuperar senha | só um aviso | tela Entrar → serviço de auth |
| Deck | 14 cards fixos, carregamento de mentira | `deck()` no store, `mocks/cards.ts` |
| Quem curtiu você | campo `likesYou` nos cards | `likedYou` no store |
| Chat | respostas automáticas | `send()` no store |
| Pedidos pro grupo | jogadores do mesmo jogo | `requests` no store |
| Plano e pagamento | botão só avisa | `PlusSheet.vue`, `account.plan` |
| Fotos | data URL no navegador | upload num serviço de arquivos |
| Fotos dos mocks | pravatar.cc (precisa de internet) | fotos reais vindas do back |

**Passos pra ligar no back**

1. Copiar `.env.example` pra `.env` e preencher `VITE_API_URL`.
2. Criar um arquivo por serviço em `src/services/` usando `http()` de `services/http.ts` (já manda o token como Bearer).
3. Trocar a chamada mock no store pela do serviço e apagar o que sobrar em `src/mocks/`.

---

## 18. Como rodar

```
npm install
cp .env.example .env   # opcional
npm run dev            # http://localhost:5173 (também na rede local, pra testar no celular)
npm run build          # checa tipos e gera dist/ com service worker
npm run preview        # serve o build, dá pra instalar como app
```
