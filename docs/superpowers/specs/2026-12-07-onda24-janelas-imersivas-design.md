# Onda 24: janelas no padrão imersivo (design)

Data: 2026-12-07. Base: Onda 23 (`2026-12-07-onda23-areas-imersivas-design.md`), já na `main`.

## 1. Objetivo

As áreas já estão no padrão imersivo, mas as janelas que abrem por cima delas (criar e editar, detalhes,
categorias, confirmações) ainda usam o visual antigo: fundo azul-marinho sólido (`bg-popover`), campos
`bg-muted`, botão azul (`bg-primary`) e a caixa de confirmação branca do navegador. Esta onda leva essas
janelas para o mesmo vidro das áreas. **Finanças fica de fora.**

Nenhuma função muda: os mesmos campos, validações, ações e atalhos (Esc, clique fora).

## 2. Decisões do dono (07/12/2026)

| Decisão | Por quê | Descartado |
|---|---|---|
| **Finanças fica como está**: janela de vidro nova só para as áreas já redesenhadas | Finanças vai ser refeita inteira na sua onda; trocar só a moldura deixaria janelas meio novas, meio antigas | Trocar o `ui/modal.tsx` e mudar só a moldura das janelas de Finanças |
| **No celular, folha de baixo** (sobe de baixo, largura toda, fecha arrastando); no PC, centralizada | Botões perto do polegar, igual às gavetas Criar e Mais que o app já tem | Cartão centralizado também no celular |
| **Salvar num rodapé fixo**: Cancelar em vidro e Salvar em pílula branca, sempre visível | Mesmo lugar em todas as janelas (hoje o evento salva no topo e a tarefa embaixo) e mesmo padrão das ações das áreas | Salvar pequeno no topo, estilo iPhone |
| **Confirmação de excluir em janela de vidro** no lugar do `confirm()` do navegador | Fica igual em todo aparelho e combina com o resto | Manter a caixa do navegador |
| **Abordagem 1: peças novas em `src/components/immersive/`** (`GlassSheet`, `ConfirmDialog`) | Um lugar só para ajustar, como as peças da Onda 23 | Restilizar janela por janela (repetição e divergência); variante no `ui/modal.tsx` (mexe no que Finanças usa) |

## 3. Estado atual

- `ui/modal.tsx` (portal, `motion`, Esc, trava a rolagem) é usado por Finanças, `task-detail-modal`,
  `task-category-manager` e `appearance-sheet`.
- Janelas próprias, cada uma com seu `fixed inset-0`: `tasks/task-modal.tsx`, `calendar/event-modal.tsx`,
  `passwords/password-modal.tsx`, e dois popups dentro de `calendar/calendar-view.tsx` (eventos do dia e
  detalhe do evento).
- Gavetas do celular com `vaul` (`Drawer`): `layout/quick-actions.tsx` (Criar) e `layout/more-sheet.tsx`
  (Mais), com `bg-popover` e `border-border`.
- `confirm()` do navegador em 7 lugares fora de Finanças: excluir evento (`calendar-view`), senha e desativar
  Face ID (`passwords-view`), sugestão (`suggestions-view` e `admin-suggestions-view`), tarefa
  (`tasks-view`) e categoria de tarefa (`task-category-manager`).
- Campos de data, hora e `<select>` nativos não têm `color-scheme: dark` e podem abrir o seletor claro.

## 4. As peças novas (`src/components/immersive/`)

### 4.1 `GlassSheet`
- Props: `title`, `onClose`, `children` (corpo), `footer?` (rodapé fixo), `size?: "md" | "lg"`
  (`max-w-md` ou `max-w-lg`), `backdrop?: "default" | "light"` (o `light` é para o painel Fundo, que mostra a
  prévia ao vivo atrás).
- **PC (`md` em diante):** cartão centralizado, `rounded-3xl`, borda `white/14`, fundo de vidro mais opaco que
  os cards para leitura de formulário: `rgb(12 16 26 / 0.78)` com `blur(28px) saturate(150%)` (classe nova
  `.imm-glass-strong` em `globals.css`). Fundo da página: `bg-black/50 backdrop-blur-sm` (ou `bg-black/20` sem
  desfoque no `light`). Abre e fecha com fade + escala, como hoje.
- **Celular (abaixo de `md`):** `Drawer` do `vaul` vindo de baixo, largura toda, `rounded-t-3xl`, alça no
  topo, altura máxima `92dvh`, fecha arrastando, respeita `env(safe-area-inset-bottom)`.
- **Estrutura igual nos dois:** cabeçalho (título `font-display` e botão fechar redondo de vidro), corpo com
  rolagem própria, rodapé fixo com borda `white/10` em cima (só quando `footer` é passado).
- Esc, clique fora e foco inicial continuam; trava a rolagem da página enquanto aberta; portal no `body`.
- Detecção de celular com um hook `useIsMobile()` (`matchMedia("(max-width: 767px)")`), escolhido na montagem.

### 4.2 `SheetFooter` (dentro de `glass-sheet.tsx`)
- Atalho para o rodapé padrão: `Cancelar` (`HERO_GLASS`, `type="button"`, fecha) e a ação principal
  (`HERO_SOLID`, texto e `disabled` vindos de props, pode ser `type="submit"` com `form="id"`). Opcional: uma
  ação de perigo à esquerda (ex.: Excluir no detalhe da tarefa), em `text-red-300`.

### 4.3 `ConfirmDialog` + `useConfirm()`
- `useConfirm()` devolve `confirm({ title, message?, confirmLabel?, tone?: "danger" | "default" })`, uma
  `Promise<boolean>`; um `ConfirmProvider` no layout do app renderiza a janela.
- Visual: janelinha de vidro centralizada (também no celular, porque é curta), `max-w-sm`, título, mensagem
  opcional, Cancelar (vidro) e a confirmação (vermelha `bg-red-500/90 text-white` quando `danger`).
- Esc ou clique fora = Cancelar. O foco começa no Cancelar.
- Troca os 7 `confirm()` listados na seção 3 pelo `await confirm(...)` com o mesmo texto de hoje.

### 4.4 Campos
- `GLASS_FIELD` ganha `[color-scheme:dark]` (data, hora e `<select>` nativos abrem escuros). As janelas usam
  `GLASS_FIELD` e rótulo `text-sm font-medium text-white/85`, igual às áreas.

## 5. Janela por janela

| Janela | Arquivo | Mudança |
|---|---|---|
| Nova e editar tarefa | `tasks/task-modal.tsx` | Moldura vira `GlassSheet`; campos `GLASS_FIELD`; Salvar no rodapé |
| Detalhes da tarefa | `tasks/task-detail-modal.tsx` | `Modal` vira `GlassSheet`; as três ações vão para o rodapé (Excluir à esquerda) |
| Categorias de tarefas | `tasks/task-category-manager.tsx` | `Modal` vira `GlassSheet`; linhas e campo no vidro; excluir pede `useConfirm` |
| Novo e editar evento | `calendar/event-modal.tsx` | `GlassSheet size="lg"`; Salvar sai do topo e vai para o rodapé |
| Eventos do dia e detalhe do evento | `calendar/calendar-view.tsx` | Os dois popups viram `GlassSheet` (sem rodapé no dia; detalhe com Editar e Excluir no rodapé) |
| Nova e editar senha | `passwords/password-modal.tsx` | `GlassSheet`; botão Gerar em pílula de vidro; Salvar no rodapé |
| Fundo | `appearance/appearance-sheet.tsx` | `Modal` vira `GlassSheet backdrop="light"` |
| Gavetas Criar e Mais (celular) | `layout/quick-actions.tsx`, `layout/more-sheet.tsx` | Só o visual: `.imm-glass-strong`, alça e botão fechar no mesmo estilo |

## 6. Fora desta onda
Finanças (todas as janelas e o `ui/modal.tsx`, que continua igual e passa a ser usado só por Finanças);
`ui/select-menu.tsx` e `ui/icon-picker.tsx` (só Finanças usa); qualquer mudança de função; migrações.

## 7. Conferência
Cada etapa: `npm run build`, varredura de travessões em `src`, janelas abertas no navegador no PC e em
375px (abrir, preencher, salvar, Esc, clique fora, arrastar para fechar no celular), console sem erro.

## 8. Visualização antes do código
Protótipo em `D:\Projetos\Zenite\testes-design\imersivo\janelas.html`, sobre a tela de Tarefas do protótipo
da Onda 23, com dados reais: Nova tarefa, Novo evento, Nova senha, Detalhes da tarefa e a confirmação de
excluir, no PC e no celular (folha de baixo). A implementação só começa com o visual aprovado.
