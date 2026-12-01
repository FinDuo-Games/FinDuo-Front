# Revisão "Unslop Anything" · 01/12/2026

Regras de [unslop-anything](https://github.com/erkamyaman/unslop-anything) aplicadas à mão (o detector `detect.js`
do repositório não foi executado). Caso: **leve**. O app já tem marca (roxo FinDuo), então nada de paleta, fonte
ou navegação novas.

## Corrigido

| Achado | Regra | O que mudou |
|---|---|---|
| Degradê roxo em botões, bolhas do chat, toggles, barras e pontos de não lido | gradiente decorativo | `--gradient-brand` agora é o roxo da marca, chapado |
| Títulos de seção em caixa alta espaçada, cinza, em todas as telas | rótulo em caixa alta | `.section-title` em caixa normal, maior e na cor do texto |
| Rótulos "Procura" do card do deck em caixa alta | idem | caixa normal |
| Perfil sem foto: bloco roxo enorme com as iniciais | gradiente decorativo / espaço perdido | fundo neutro, iniciais discretas; "Adicionar foto" continua em destaque |
| Card sem foto no deck com o mesmo bloco roxo | idem | fundo neutro |
| Busca de times sem rótulo pra leitor de tela | campo sem rótulo | `aria-label="Buscar times"` |
| Classe `.brand-text` (texto em degradê) sem uso | texto em degradê | removida |

## Mantido de propósito

- **Selos "demo", "simulação", "prévia de demonstração"**: exigência do projeto (só front, nada fingindo ser real).
- **Emoji como logo de comunidade e time**: é escolha de quem cria, como o ícone de um servidor no Discord.
- **Ponto pulsando em "Procurando jogadores"**: é um status de verdade, sempre com o texto do lado.
- **Mosaico que desliza no login**: só na tela de entrada e para com "reduzir movimento".
- **Capa escolhida pelo usuário** (cores de perfil, capas de comunidade): conteúdo da pessoa, não enfeite.

## Não verificado

- Detector do repositório (não executei código baixado).
- Desempenho (não perfilado), contraste medido, zoom de 200 %, larguras de 768/1280/1920 e leitor de tela.
