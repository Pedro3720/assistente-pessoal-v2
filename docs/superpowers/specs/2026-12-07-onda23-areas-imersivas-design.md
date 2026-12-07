# Onda 23: áreas no padrão imersivo do Dashboard (design)

Data: 2026-12-07. Base: Onda 22 (`2026-12-07-onda22-fundo-imersivo-design.md`), já na `main`.

## 1. Objetivo

Levar o padrão visual do Dashboard da Onda 22 (título grande, cards de vidro `imm-glass` sobre a foto,
indicadores só com valores, pílulas de vidro) para Calendário, Tarefas, Senhas, Sugestões (e a tela do
admin), Perfil e as 4 telas de entrada (login, cadastro, recuperar e redefinir senha). **Finanças fica de
fora**: será um projeto próprio, com pesquisa de lógica antes do design (ver HANDOFF seção 4).

Nenhuma funcionalidade muda: criar, editar, excluir, filtrar, arrastar, cofre e importação do Google
continuam como estão.

## 2. Decisões do dono (brainstorming de 07/12/2026)

| Decisão | Por quê | Descartado |
|---|---|---|
| **Base comum primeiro, depois as áreas, num spec só** (um commit por área) | As seis áreas ficam iguais entre si e o dono aprova o visual de todas de uma vez | Uma área por vez com ciclo completo cada (peças nasceriam aos poucos e divergiriam) |
| **Visual novo + faixa de resumo** com 3 ou 4 números no topo de cada área | Dá a cada área a cara de painel que o dono gostou no Dashboard, sem mudar funções | Só visual (pareceria o app antigo com outra pintura); repensar cada área (vira um projeto por área) |
| **Telas de entrada com a foto Lago padrão** (escurecer 60%, desfoque 3px) | É o que um usuário novo vê ao entrar, a passagem do login para o app fica contínua | Foto pela hora (é a lógica do automático que o dono mandou tirar); cor sólida (perde a cara imersiva) |
| **Título grande** no topo de cada área, com linha de estado e ações em pílula | Mesma "cara de tela de bloqueio" do Dashboard em todas as áreas | Título atual só restilizado (salto visual grande em relação ao Dashboard) |
| **Abordagem 1: peças próprias em `src/components/immersive/`**, tiradas do Dashboard | Um lugar só para ajustar; Finanças não é tocada | Só classes CSS (código repetido em seis telas); restilizar as peças de `ui/` (só Finanças as usa, mexeria em Finanças agora) |
| Janelas de criar e editar (`ui/modal.tsx`) ficam como estão | O `Modal` também é usado em Finanças; já é escuro e combina | Restilizar o `Modal` agora |

## 3. Estado atual

- Desde a Onda 22, as áreas já ficam sobre a foto (fundo e menu de vidro valem para o app inteiro), mas
  usam cards antigos (mais opacos, cantos menores), cabeçalho simples e filtros em chip.
- As peças de `src/components/ui/` `panel-header`, `segmented`, `data-table` e `meter` só são usadas por
  Finanças. Não serão alteradas.
- O Dashboard (`src/app/(app)/page.tsx`) monta tudo inline: topo com data, relógio e saudação; pílulas
  "Evento", "Nova tarefa" e `BackgroundButton`; semana; 4 indicadores com `AnimatedNumber`; cards
  `imm-glass rounded-3xl` com título e "Ver todos"; linhas com bloco de data; `EmptyState` com Lottie.
- `.imm-glass` em `globals.css`: `rgb(12 16 26 / 0.5)`, `blur(24px) saturate(150%)`, borda `white/14`.
- Erro de carregamento em Tarefas (e similares) usa caixa amarela clara (`bg-amber-50`), sobra do tema
  claro.

## 4. As peças da base (`src/components/immersive/`)

Todas saem do código do Dashboard, com os mesmos tamanhos, cores e vidro.

| Peça | O que faz | Detalhes |
|---|---|---|
| `PageHero` | Topo de cada área | `title` (h1 visível, `text-6xl md:text-7xl font-bold leading-none tracking-tighter`, sombra de texto do Dashboard), `status` (linha curta, `text-lg md:text-xl text-white/90`), `actions` (slot à direita). `flex-wrap items-end justify-between` |
| `HeroAction` | Botão ou link em pílula | `variant="glass"` (`border-white/20 bg-white/10 backdrop-blur-md`) ou `"solid"` (`bg-white text-[#0B1220]`), `h-10 rounded-full px-4 text-sm`. Aceita `href` (Link) ou `onClick` (button). O `BackgroundButton` já existente entra junto no slot |
| `StatStrip` + `StatCard` | Faixa de resumo | Grade `grid-cols-2 lg:grid-cols-4` (ou 3 colunas quando houver 3). Bloco igual ao do Dashboard: ícone em quadrado `bg-white/12`, `AnimatedNumber` ou texto, legenda `text-xs text-white/65`. Pode ser link, botão de filtro (`aria-pressed`) ou estático. Variante de texto para "Próximo evento" |
| `GlassCard` | Card de vidro | `imm-glass rounded-3xl`, cabeçalho opcional com `title` (fonte display, mesmo estilo do Dashboard) e link "Ver todos" |
| `PillTabs` | Filtros | Pílulas de vidro; a ativa fica `bg-white text-[#0B1220]`; contagem entre parênteses; rolagem lateral no celular; `aria-pressed` |
| `ListRow` | Linha de lista | `leading` (bloco de data, caixa de concluir, ícone ou miniatura), `title`, `meta`, `trailing` (ações). `rounded-2xl px-2 py-2.5 hover:bg-white/10`. Sem vidro próprio |
| `DateTile` | Bloco de data | O quadrado `h-11 w-11 bg-white/12` com dia da semana e número, do Dashboard |
| `GlassEmpty` | Estado vazio | `EmptyState` com Lottie já existente, frase e botão opcional para criar o primeiro item |
| `GlassError` | Erro de carregamento | Card de vidro escuro com mensagem em âmbar (`text-amber-300`), no lugar da caixa amarela clara |

**Desempenho:** só o card externo tem `backdrop-filter`; linhas e blocos internos não. É o que o
Dashboard já faz.

**Prova da base:** o Dashboard passa a usar `GlassCard`, `StatCard`, `HeroAction`, `ListRow`, `DateTile` e
`GlassEmpty` e fica idêntico na tela (prints antes e depois).

## 5. Área por área

Os números vêm dos dados que cada página já carrega; nenhuma consulta nova. Exceção no Calendário: a página só
carrega o mês aberto, então o resumo (que vale sempre para agora) reaproveita a mesma `getEventsForMonth` para o
mês atual quando outro mês está aberto, e para o mês seguinte quando a semana vira o mês ou não há próximo
evento no mês atual. Em todas, o botão branco é a
ação principal e o atalho Fundo aparece junto das ações.

### 5.1 Calendário (`/calendario`, `calendar-view.tsx`)
- Topo: "Calendário"; estado "N eventos esta semana" (singular quando 1, "Nenhum evento esta semana"
  quando 0). Ações: Importar do Google (vidro, mostra a conta conectada) e Novo evento (branca).
- Resumo (4): Hoje, Esta semana, Este mês (contando as ocorrências, inclusive repetições) e Próximo
  evento (título e dia em texto; "Nada marcado" se não houver).
- Corpo: grade do mês num `GlassCard` grande (`lg:col-span-3`), "Agenda do mês" num `GlassCard`
  (`lg:col-span-2`) com `ListRow` + `DateTile`; busca num campo de vidro; categorias em `PillTabs`.

### 5.2 Tarefas (`/tarefas`, `tasks-view.tsx`)
- Topo: "Tarefas"; estado "N pendentes, M atrasadas" (sem a parte das atrasadas quando M = 0; "Tudo em
  dia" quando não há pendentes). Ações: Categorias (vidro) e Nova tarefa (branca).
- Resumo (4, todos filtram): Pendentes, Em andamento, Atrasadas (pendente ou em andamento com `due_on`
  antes de hoje em Brasília) e Concluídas.
- Corpo: status e categorias em `PillTabs`; lista num `GlassCard` com `ListRow` por tarefa, mantendo alça
  de arrastar, círculo de concluir, etiquetas (situação, prioridade, categoria), data, lembrete, editar e
  excluir.

### 5.3 Senhas (`/senhas`, `passwords-view.tsx`, `vault-lock.tsx`)
- Topo: "Senhas"; estado "N senhas salvas". Ações: Proteger/Protegido com Face ID (vidro, só aparece quando o
  aparelho tem biometria, como hoje) e Nova senha (branca).
- Resumo (3): Senhas salvas, Com site (`url` preenchida), Sem senha guardada (`has_secret = false`). Nada
  que exija abrir as senhas.
- Corpo: busca de vidro; `ListRow` com o ícone de chave em quadrado `bg-white/12`, título, usuário ou site e as
  ações de hoje (copiar usuário, mostrar senha, copiar senha, editar, excluir).
- Cofre bloqueado (`VaultLock`): só o topo e o desbloqueio dentro de um `GlassCard` (sem resumo e sem lista).

### 5.4 Sugestões (`/sugestoes` e `/admin/sugestoes`)
- Topo: "Sugestões"; estado "N em aberto". Ação: Nova sugestão (branca). Admin: mesmo topo, sem a ação.
- Resumo (3): Em aberto, Feitas, Total.
- Corpo: `ListRow` com miniatura quando houver imagem, título, data e situação.

### 5.5 Perfil (`/perfil`)
- Topo: "Perfil"; estado com o nome e o e-mail. Sem resumo.
- Corpo: um `GlassCard` por seção que já existe: Dados (nome, telefone e foto), Aparência (o `AppearancePicker`
  não muda), Trocar senha, Conta Google (só com o login Google ligado) e Notificações.

### 5.6 Telas de entrada (login, cadastro, recuperar senha, redefinir senha)
- Fundo: foto Lago com escurecer 60% e desfoque 3px, usando o mesmo `resolveBackground`/visual do
  `BackgroundLayer` com `DEFAULT_APPEARANCE` (sem provider de usuário).
- Formulário centralizado num `GlassCard` com o logo em cima; campos com o mesmo vidro. Sem `PageHero` e
  sem resumo.
- Sai a sobra do tema claro nos logos (`invert dark:invert-0`).

### 5.7 Celular
- Título `text-5xl`, resumo com 2 blocos por linha, pílulas com rolagem lateral, `GlassCard` em coluna
  única. Mesmo comportamento do Dashboard.

## 6. Erros e casos vazios

- Erro ao carregar: `GlassError` no lugar da caixa amarela clara (Tarefas e as demais que tiverem).
- Lista vazia: `GlassEmpty` com botão para criar o primeiro item. Os arquivos `.lottie` não existem em
  `public/lottie`, então aparece só a frase e o botão (o `EmptyState` já faz isso sozinho).
- Resumo sem dados: mostra 0, nunca some.

## 7. Ordem de implementação e conferência

1. Peças da base + Dashboard usando-as (prints antes e depois idênticos).
2. Tarefas. 3. Calendário. 4. Senhas. 5. Sugestões e admin. 6. Perfil. 7. Telas de entrada.
8. Documentação (HANDOFF seção 3.26, `docs/design/README.md`).

Cada etapa: `npm run build`, a área aberta no navegador no PC e em 375px, varredura de travessões em `src`
sem ocorrência em texto de UI (regra do CLAUDE.md), console sem erro.

## 8. Visualização antes do código

Protótipo em `D:\Projetos\Zenite\testes-design\imersivo\` no mesmo esquema do `dashboard.html` aprovado,
com tokens reais, foto Lago 60/3 e dados reais da conta do dono: Tarefas, Calendário, Senhas, Sugestões,
Perfil e Login, navegáveis pelo menu, no PC e no celular. A implementação só começa com o visual aprovado.

## 9. Fora desta onda

Finanças; `ui/modal.tsx` e as janelas de criar e editar; qualquer mudança de funcionalidade; consultas
novas ao banco; migrações.
