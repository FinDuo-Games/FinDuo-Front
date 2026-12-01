# Auditoria visual do FinDuo

Data: 01/12/2026 · Escopo: todo o frontend (`src/`), sem redesign. Identidade, paleta, tipografia, componentes e animações foram preservados.

## Como foi feito

1. App rodando no Vite (`localhost:5173`) e inspecionado no navegador embutido.
2. Script de varredura percorrendo as 27 rotas pelo router, medindo em cada uma:
   - elementos que passam da borda da coluna do app (fora de áreas com rolagem horizontal);
   - texto cortado por `overflow: hidden` sem reticências;
   - rolagem horizontal do documento;
   - folga entre o fim do conteúdo e a barra de abas flutuante.
3. Capturas de tela das telas principais, folhas (sheets), menus e estados alternativos.
4. Correção, nova varredura, nova captura.

## Telas analisadas

Entrar · Onboarding (passos 1 e 2) · Descobrir (deck) · Filtros (sheet) · Bora jogar agora · Partidas · Partida · Criar/editar partida · Grupo · Agenda · Comunidades · Comunidade · Criar/editar comunidade · Feed · Publicação · Times · Time · Criar/editar time · Matches · Chat (+ menu "Mais opções") · Perfil · Editar perfil · Integrações · Privacidade · Jogador (perfil de outro, com reputação) · Notificações · FinDuo Plus.

Estados alternativos vistos: edição sem permissão (empty state "Ver partidas/comunidades/times"), perfil incompleto, listas longas (Agora, Feed, Partidas), menu aberto no chat, folha de filtros rolada até o fim.

## Resoluções testadas

320×568, 320×640, 360×740, 375×812, 430×932, 768×1024, 1280×800.

## Problemas encontrados e correções

| # | Tela | Problema | Causa | Correção |
|---|---|---|---|---|
| 1 | Jogador (Reputação), qualquer tela com `ReputationPanel` | Selos ("Parceiro confiável", "Boa comunicação"…) empilhados uns sobre os outros no canto direito, passando 10px da tela | A regra `.badge` do `App.vue` é global (posição absoluta, `right: -10px`) e vazava para o `li.badge` do painel | Regra restrita a `.tabbar .badge` em `src/app/App.vue` |
| 2 | Privacidade | Segmentado "Qualquer jogador / Só meus matches / Ninguém" cortado à direita em 320–375px | `.seg` com colunas `1fr` (mínimo = conteúdo) e `white-space: nowrap` | `.seg` usa `minmax(0, 1fr)`, rótulos podem quebrar em 2 linhas centralizadas; em telas ≤ 360px o texto desce para `--text-xs` |
| 3 | Privacidade | Botões "Baixar meus dados (JSON)", "Restaurar dados de demonstração" etc. passando da tela em 320px | `.btn` com `nowrap` também em botões de largura total | `.btn--block` permite quebrar linha (centralizado, `line-height` 1.25) |
| 4 | Agenda | Linhas de horário (início/até/fim/lixeira) e o toggle de cada dia vazando 50px em 320px | Grid `1fr auto 1fr auto` + largura mínima intrínseca do `input[type=time]` | Colunas `minmax(0, 1fr)`, `min-width: 0` nos campos e padding lateral menor |
| 5 | Bora jogar agora | Lista de jogadores e chips 6px mais largos que a seção em 320px | Trilha `auto` da `.section` crescia com o conteúdo mínimo das linhas (avatar + selos + 3 botões) | `.section` com `grid-template-columns: minmax(0, 1fr)`; em telas ≤ 360px o espaço entre os botões de ação da linha cai de 8 para 4px |
| 6 | Comunidades (e qualquer título de aba) | Título quebrando no meio da palavra ("Comunidade / s") em 320px | `h1` global com `overflow-wrap: break-word` disputando espaço com "Criar" e o sino | Título do `AppHeader` fica em uma linha com reticências e desce para `--text-lg` em telas ≤ 360px |
| 7 | Subnavegação (Comunidades · Feed · Times) | "Comunidades" cortado dentro do segmentado em 320px | Mesmo caso do item 2 | Coberto pela regra de `.seg` em tela estreita |
| 8 | Todas as folhas (sheets) | Rolagem dentro da folha "vazava" para a página de trás no fim do conteúdo; conteúdo largo podia alargar a folha | Faltava `overscroll-behavior`; grid sem trilha limitada | `.sheet` com `overscroll-behavior: contain` e `grid-template-columns: minmax(0, 1fr)` |

Depois das correções, a varredura não encontrou nenhum elemento fora da tela em nenhuma das 27 rotas, em nenhuma das larguras testadas.

## Verificado e sem problema

- **Barra de abas e safe areas:** a barra usa `env(safe-area-inset-bottom)` e `--tabbar-space` reserva o espaço; em todas as rotas com barra, o fim do conteúdo fica 32–87px acima dela. O deck (`/`) passa por baixo de propósito (foto em tela cheia), com os botões acima da barra.
- **Cabeçalho sticky**, menu "Mais opções" do chat e menu do perfil de jogador: sem sobreposição.
- **Camadas (z-index):** escala coerente — conteúdo < 20, barra de abas 20, folhas 50, aviso fixo/celebração 60, visualizador de foto 70, confirmação 80, toasts 90.
- **Folha de filtros** em 320×568: cabe em 85dvh, rola por dentro, "Limpar/Aplicar" ficam visíveis.
- **Chat:** campo de mensagem fixo embaixo, sem cobrir a última mensagem.
- **Onboarding e Entrar** em 320×568: sem rolagem horizontal; "Continuar" fixo embaixo.
- **Linhas roláveis** (filtros de Partidas, chips do Feed, "Querem jogar com você"): cortam de propósito na borda pra indicar rolagem.
- **Foco:** `:focus-visible` global e borda de foco nos campos continuam funcionando.

## Arquivos modificados

- `src/app/App.vue` — `.badge` restrito à barra de abas.
- `src/shared/styles/app.css` — `.btn--block`, `.section`, `.item-actions` (tela estreita), `.seg`, `.sheet`.
- `src/shared/components/AppHeader.vue` — título em uma linha e tamanho em tela estreita.
- `src/features/availability/Disponibilidade.vue` — grid das faixas de horário.

## Pendências (dependem de decisão)

1. **Layout de desktop/tablet.** Acima de 640px o app continua sendo uma coluna de 28rem centralizada (decisão já existente). Aproveitar a largura (ex.: lista + detalhe lado a lado em Matches/Chat, grade de cards em Comunidades/Times) seria mudança de layout, fora do escopo de "ajustar sem redesenhar".
2. **Áreas de toque de 36px.** Chips e `.btn--sm` têm 36px de altura (o recomendado é 44px). Aumentar mudaria a densidade visual de várias telas.
3. **Títulos longos com reticências.** Nomes longos de grupo/comunidade/time no cabeçalho agora cortam com "…" (antes quebravam no meio da palavra). Se o nome completo for importante, dá pra mostrar em duas linhas com fonte menor.
4. **Bloqueio de rolagem do fundo com folha aberta.** Hoje só evitamos o "vazamento" da rolagem; travar o `body` enquanto a folha está aberta é uma mudança de comportamento.
5. **Teclado virtual no mobile.** Não dá pra simular no navegador embutido; vale testar Chat, Publicação e formulários num aparelho real (iOS principalmente).
