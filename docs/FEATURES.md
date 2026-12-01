# Funcionalidades · FinDuo 2.0

Tudo roda no navegador. "Simulado" = gerado pelo simulador local e marcado na tela como **simulação**.
"Demonstração" = dado fictício de exemplo, marcado como **demo**.

## Descobrir

| Funcionalidade | Onde | Estado |
|---|---|---|
| Deck com swipe, peteleco, carimbos, teclado (preservado) | `/` | ✅ |
| Compatibilidade 0–100 por card, determinística | badge no card | ✅ |
| "Por que vocês combinam?" com motivos e avisos | detalhes do card (ⓘ) | ✅ |
| Nota de cada fator (estatística) | detalhes do card | ✅ Plus |
| Ordenação por compatibilidade + disponibilidade, diversificada por jogo | deck | ✅ |
| Sem repetir decididos, matches e bloqueados | deck | ✅ |
| Filtros básicos: jogo, tamanho, tipo, plataforma, microfone | filtros | ✅ |
| Filtros avançados: elo, função, horário, objetivo, estilo, disponível agora | filtros | ✅ Plus |
| Voltar o último e histórico de cards (rever um card) | botão ↺ e ícone de relógio | ✅ Plus |
| Estado vazio com caminhos (limpar, rever, Agora, Partidas) | deck vazio | ✅ |
| Bora jogar agora: seu status, quem procura agora, favoritos, conversar, convidar | `/agora` | ✅ |

## Partidas, grupo e agenda

| Funcionalidade | Onde | Estado |
|---|---|---|
| Disponíveis, Próximas, Minhas, Convites, Histórico | `/partidas` | ✅ |
| Filtros: jogo, elo, plataforma, modo, data, horário, vagas | `/partidas` | ✅ |
| Criar/editar com todos os campos + aviso de agenda | `/partidas/nova`, `/partidas/:id/editar` | ✅ |
| Pedir pra entrar (anfitrião de demo responde pelos requisitos) | `/partidas/:id` | ✅ simulado |
| Aprovar/recusar pedidos (pedidos de demo chegam depois de criar) | `/partidas/:id` | ✅ simulado |
| Convidar, remover, iniciar, encerrar, cancelar, sair | `/partidas/:id` | ✅ |
| Aceitar/recusar convites recebidos | `/partidas?aba=convites` | ✅ |
| Divulgar no feed e mandar numa conversa | `/partidas/:id` | ✅ |
| Grupo: líder, moderadores, passar liderança, objetivo, público/privado, elo, chat, link de convite (demo), histórico, agendar partida | `/grupo` | ✅ |
| Agenda semanal (seg–dom, várias faixas), modelos, exceções, comparação com outro jogador | `/disponibilidade` | ✅ |

## Social

| Funcionalidade | Onde | Estado |
|---|---|---|
| Comunidades: descobrir, criar, editar, excluir, entrar, pedir, convites, papéis, eventos, partidas, posts, gestão | `/comunidades/*` | ✅ |
| Times: vagas (recrutamento), diretório, meus times, página pública, candidatura, gestão (vagas, candidaturas, posições, admins, braçadeira) | `/times/*` | ✅ |
| Feed: 8 tipos de post, criar/editar/excluir, curtir, comentar, salvar, repostar, mandar no chat, denunciar, filtrar | `/feed`, `/feed/:id` | ✅ |
| Reputação: avaliar depois de jogar, médias, selos, comentários negativos escondidos, denunciar avaliação | perfis e partidas | ✅ |

## Conversas e notificações

| Funcionalidade | Onde | Estado |
|---|---|---|
| Curtiram você (grátis), novos matches, conversas | `/matches` | ✅ |
| Estados (enviando, enviada, entregue, lida), digitando, não lidas | `/matches/:id` | ✅ simulado |
| Imagem (IndexedDB), link, perfil, partida, grupo e post na conversa | `/matches/:id` | ✅ |
| Conversa direta a partir de Agora/perfil (respeita "só matches") | `/matches/dm-*` | ✅ |
| Bloquear, denunciar perfil e mensagem, desligar respostas simuladas | menu do chat | ✅ |
| Central: categorias, lida/todas, excluir, limpar, preferências, contador | `/notificacoes` | ✅ |

## Perfil, privacidade e Plus

| Funcionalidade | Onde | Estado |
|---|---|---|
| IDs (Riot, Steam, Epic, BattleTag, Discord), estilos, objetivos, horas, cor (Plus) | `/perfil/editar` | ✅ |
| Estatísticas, conquistas reais, histórico de partidas, reputação, comunidades, times | `/perfil` | ✅ |
| Perfil público de jogador com agenda em comum | `/jogador/:id` | ✅ |
| Integrações Discord, Steam, Riot | `/perfil/integracoes` | 🟡 só interface (integração futura) |
| Privacidade: convites, mensagens, visibilidade, status, simulações, bloqueados, denúncias, exportar, restaurar demo, apagar, excluir conta | `/perfil/privacidade` | ✅ (proteção real depende do back) |
| Plus R$ 14,90 (preço demonstrativo), alternar plano em modo demo | `/plus` | ✅ sem pagamento |

## Parcial ou pendente

- Push real, OAuth, pagamentos, upload de vídeo: dependem do back (fora do escopo desta etapa).
- "Visibilidade do perfil" e "quem pode convidar" só têm efeito local: não existem outros usuários reais.
- Jogadores de demonstração têm status fixo (não mudam com o horário).
- Datas da demonstração são relativas ao momento em que os dados foram criados; com o tempo, partidas de "hoje" viram histórico. "Restaurar dados de demonstração" recria tudo.
