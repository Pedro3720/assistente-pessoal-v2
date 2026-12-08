# Seletores de vidro e pequenos detalhes (Onda 27): design

Data: 08/12/2026. Pedido do dono: "ajustar esses seletores de horas e datas, que não seguem o padrão de design do site, quero otimizar isso, e outros pequenos detalhes assim que você encontrar no site". Os prints mostram o calendário nativo cinza e a lista nativa branca dentro da janela "Nova tarefa".

## 1. Decisões (com o porquê)

1. **Seletores próprios de data e hora, sem biblioteca.**
   - Ficam no padrão de vidro, em português, e com o mesmo painel em todo o site.
   - Descartado "react-day-picker estilizado": uma dependência a mais para uma grade de 42 dias.
   - Descartado "só estilizar o campo": o calendário que abre continuaria o do navegador, que é justamente o problema do print.
2. **A hora se escolhe digitando ou pela lista de 15 em 15 minutos.**
   - É rápido no PC e no celular, e a lista já abre perto do horário que interessa.
   - Descartado "duas colunas roláveis": exige mais toques.
   - Descartado "só digitar": não ajuda quem prefere tocar.
3. **No celular, o painel também flutua colado no campo**, igual ao PC e igual ao seletor de categorias atual.
   - Descartado "gaveta de baixo": seria uma janela dentro de outra janela.
   - Descartado "nativo no celular": deixaria dois visuais diferentes.
4. **Os detalhes que entram na onda:** barra de rolagem, Perfil, calendário, áreas de texto, caixas de marcar, topo no celular e o aviso de hidratação de Tarefas.
   - **Fica de fora "atrasada pela hora"**, por escolha do dono. Continua contando só pelo dia.
   - **Fica de fora o erro do Lottie** (WASM bloqueado pelo CSP), que já era conhecido.
5. **`SelectMenu` e `IconPicker` passam a usar o mesmo `FloatingPanel`.**
   - Mudou depois da aprovação, por causa de um bug achado ao montar o plano. Na gaveta do celular (vaul, base Radix Dialog), o `body` fica com `pointer-events: none`, e um painel em portal no `body` herda isso.
     - Conferido em 375px: em "Novo lançamento", tocar numa categoria não faz nada.
     - O Esc também fecha o seletor e a janela juntos.
   - A correção vale para os três painéis. Os seletores novos não funcionariam no celular sem ela, e o `SelectMenu` e o `IconPicker` têm o mesmo bug hoje.

## 2. Componentes novos (`src/components/ui/`)

### 2.1 `floating-panel.tsx`

```ts
export function FloatingPanel(props: {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;      // Esc ou clique fora
  width?: number;           // padrão: largura do campo, mínimo 220
  height: number;           // altura estimada, para decidir abrir para cima
  children: React.ReactNode;
  role?: string;            // "dialog" (data) ou "listbox" (hora)
  label?: string;           // aria-label
}): React.ReactPortal | null;
```

- **Portal e camada:**
  - **Fora da gaveta do celular:** abre em portal no `document.body`, com `fixed z-[110]`.
  - **Dentro da gaveta do celular:** o `GlassSheet` do celular oferece uma camada, por contexto e `useSheetLayer()`, que é um `div absolute inset-0 pointer-events-none` dentro do `Drawer.Content`. O painel abre em portal nessa camada, com `absolute pointer-events-auto` e a posição descontada do retângulo da camada. Assim ele fica dentro do foco, do bloqueio de rolagem e do "clique fora" da gaveta.
  - Nos dois casos leva `data-portal-root` (para o `useOutsideClick` e o `GlassSheet` não tratarem um clique no painel como clique fora) e `data-vaul-no-drag` (rolar a lista não arrasta a gaveta).
  - Abrindo para cima, o painel é posicionado por `bottom`, então fica colado no campo mesmo quando é mais baixo do que a altura estimada.
- **Visual:** `rounded-2xl border border-white/15 bg-[rgb(12_16_26/0.97)] p-1 text-white shadow-2xl backdrop-blur-xl`, a mesma classe do painel do `SelectMenu`.
- **Posição:**
  - abre sob o campo, a 6px;
  - se não couber embaixo, abre para cima;
  - fica a pelo menos 8px das bordas da tela;
  - recalcula ao rolar (inclusive dentro da janela) e ao redimensionar.
- **Fechar:** clique fora do painel e do campo chama `onClose`. Esc também chama, mas é ouvido na **captura da `window`** com `stopPropagation`, para fechar só o painel e não a janela por baixo.

### 2.2 `date-field.tsx`

```ts
export function DateField(props: {
  value: string;                 // "YYYY-MM-DD" ou ""
  onChange: (v: string) => void;
  placeholder?: string;          // padrão "Escolher data"
  clearable?: boolean;           // mostra "Limpar" no painel (padrão false)
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}): JSX.Element;
```

- **Campo:**
  - um `button` com `GLASS_FIELD` e `flex items-center justify-between`;
  - mostra o texto `formatDateBR(value)`, ou o placeholder em `text-white/50`;
  - à direita, o ícone `CalendarDays` (h-4, `text-white/60`).
- **Painel (288px de largura):**
  - **Cabeçalho:** o mês por extenso com inicial maiúscula ("Dezembro 2026", vindo de `monthLabel` sem o "de") e dois botões redondos de vidro, `ChevronLeft` e `ChevronRight`.
  - **Dias da semana:** a linha `D S T Q Q S S` em `text-[11px] text-white/50`.
  - **Grade:**
    - 6 semanas × 7 dias, começando no domingo;
    - cada dia é um botão de 36px, com `rounded-full` e `text-sm`;
    - os dias de outros meses ficam em `text-white/30` (clicáveis: escolhem o dia e trocam o mês);
    - hoje (`todayISO()`) tem um anel `ring-1 ring-white/40`;
    - o dia escolhido fica em `bg-white text-[#0B1220] font-semibold`;
    - no hover, `bg-white/10`.
  - **Rodapé:**
    - à esquerda, "Limpar" (só com `clearable`), que chama `onChange("")` e fecha;
    - à direita, "Hoje", que escolhe `todayISO()` e fecha;
    - os dois são botões de texto `text-xs font-medium text-white/80 hover:text-white`.
- **Abrir:** mostra o mês do valor; se não houver valor, o mês de hoje.
- **Teclado com o painel aberto:**
  - as setas movem o foco entre os dias (←/→ ±1, ↑/↓ ±7, trocando de mês quando passa);
  - PageUp/PageDown trocam de mês;
  - Enter/Espaço escolhem;
  - Esc fecha e devolve o foco ao campo.
- **Ao escolher:** chama `onChange`, fecha e devolve o foco ao campo.
- **Datas:** só strings `YYYY-MM-DD` montadas com `Date.UTC` e `getUTC*`, como em `src/lib/dates.ts`. Nunca `toISOString` sobre data local.
- **Funções puras em `src/lib/dates.ts`:**
  - `monthGrid(year, month): string[]` devolve 42 datas ISO;
  - `addDaysISO(iso, n): string`.

### 2.3 `time-field.tsx`

```ts
export function TimeField(props: {
  value: string;                 // "HH:MM" ou ""
  onChange: (v: string) => void;
  placeholder?: string;          // padrão "--:--"
  disabled?: boolean;
  title?: string;
  className?: string;
  "aria-label"?: string;
}): JSX.Element;
```

- **Campo:**
  - um `input type="text"` com `GLASS_FIELD`, `inputMode="numeric"`, `maxLength={5}` e `pr-9`;
  - o ícone `Clock` (h-4, `text-white/60`) fica posicionado à direita.
- **Digitar:** o texto é livre enquanto se digita, e a normalização acontece no blur e no Enter, por `parseTime(text): string | null` em `src/lib/dates.ts`:

  | Digitado | Resultado |
  |---|---|
  | `"9"` | `"09:00"` |
  | `"930"` | `"09:30"` |
  | `"1430"` | `"14:30"` |
  | `"14:3"` | `"14:30"` |
  | `"14h"` | `"14:00"` |
  | `""` | `""` (sem hora) |
  | hora > 23, minuto > 59 ou lixo | `null` |

  Com `null`, o texto volta ao valor anterior.
- **Lista (painel com `role="listbox"`, mesma largura do campo e no máximo 240px de altura):**
  - os 96 horários de `00:00` a `23:45`, de 15 em 15 minutos, cada um um botão `text-sm` com `px-3 py-2`;
  - o escolhido fica em `bg-white/15` com `Check` à direita.
- **Abrir:** a lista abre no foco ou no clique do campo, rolada até o valor ou, sem valor, até o horário de 15 minutos mais próximo da hora atual em São Paulo.
- **Teclado:**
  - ↑/↓ andam pela lista;
  - Enter escolhe o item destacado, ou aplica o texto digitado se ele foi editado;
  - Esc fecha;
  - Tab normaliza e fecha.
- **Clicar num horário:** chama `onChange`, fecha e mantém o foco no campo.

### 2.4 `glass-checkbox.tsx`

```ts
export function GlassCheckbox(props: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}): JSX.Element;
```

- **Estrutura:** um `input type="checkbox"` real, invisível (`opacity-0`) e por cima da caixa, que guarda o clique, o foco, o teclado e o leitor de tela. Por baixo vai um `span` de 18px `rounded-md border border-white/30 bg-white/10`.
- **Estados:**
  - marcado: `bg-white border-white`, com `Check` de 12px na cor `#0B1220`;
  - foco: `peer-focus-visible:ring-2 ring-white/40`;
  - desabilitado: `opacity-50`.
- **Uso:** pode ficar dentro de um `<label>` com texto, como hoje.

## 3. Onde entra

### 3.1 Datas e horas

| Arquivo | Hoje | Passa a ser |
|---|---|---|
| `tasks/task-modal.tsx` | `date` + `time` (prazo opcional) | `DateField clearable` + `TimeField` |
| `calendar/event-modal.tsx` | 2× `date` + 2× `time` | 2× `DateField` + 2× `TimeField` |
| `finance/transaction-form-sheet.tsx` | `date` | `DateField` |
| `finance/transaction-sheet.tsx` | `date` | `DateField` |
| `finance/bill-form-sheet.tsx` | `date` | `DateField` |
| `finance/pay-invoice-sheet.tsx` | `date` | `DateField` |

- **Tarefa:** a regra atual continua igual.
  - Ao limpar a data, a hora e o lembrete são zerados.
  - O campo de hora fica desabilitado sem data, com o `title` "Escolha uma data primeiro".
  - Ao ganhar hora, o lembrete sugerido é de 15 minutos.

### 3.2 Selects nativos que sobraram, trocados por `SelectMenu`

- **Categoria** da tarefa (`task-modal.tsx`): a primeira opção é "Sem categoria" (valor `""`), e as outras levam a `color` da categoria.
- **Lembrete** da tarefa (`TASK_REMINDER_OPTIONS`) e do evento (`REMINDER_OPTIONS`): o valor `null` vira `""`, e a conversão de volta é a mesma de hoje.

### 3.3 Caixas de marcar trocadas por `GlassCheckbox`

- `bill-form-sheet.tsx`: "Pausada".
- `transaction-sheet.tsx`: "Sempre usar esta categoria".
- `import-modal.tsx`: "Selecionar todas" e uma caixa por linha.

### 3.4 `SelectMenu` e `IconPicker` sobre o `FloatingPanel`

- **O que muda:** os dois trocam o portal, a posição, o Esc e o clique fora que tinham por conta própria pelo `FloatingPanel`.
- **O que fica igual:** o conteúdo dos painéis (busca, opções, rodapé, abas de bancos e ícones) e as props públicas.
- **Resultado:**
  - tocar numa opção funciona na gaveta do celular;
  - o Esc fecha só o painel.

## 4. Detalhes

1. **Barra de rolagem** (`globals.css`):
   - a regra sai de `.dark` e passa a valer em `*`, mantendo `::-webkit-scrollbar` com 6px e o polegar `rgba(233,237,245,0.14)` (e `0.22` no hover);
   - entram também `scrollbar-width: thin` e `scrollbar-color: rgba(233,237,245,0.14) transparent` no `html` e em `*`.
2. **Perfil** (`profile/profile-form.tsx`):
   - o formulário perde o `max-w-md`, e os campos ocupam a largura toda do cartão, como em "Trocar senha";
   - o "Salvar" ganha `w-full justify-center`, igual a "Alterar senha".
3. **Áreas de texto:** todas as `<textarea>` levam `resize-none`. São as de Sugestões, Senhas, Tarefa e Evento (as que já têm ficam como estão).
4. **Calendário** (`calendar/calendar-view.tsx`):
   - cada célula do mês vira `@container`;
   - os rótulos "12:00 Título" aparecem só com a célula de pelo menos 88px (`hidden @[88px]:block`);
   - abaixo disso aparecem as bolinhas coloridas, que hoje só existem no celular (`@[88px]:hidden` no lugar do `md:hidden`);
   - a regra passa a depender da largura da célula, não da tela.
5. **Topo no celular:**
   - abaixo de 640px, as ações de vidro do topo mostram só o ícone, num botão redondo de 40px; o texto fica no `aria-label` e no `title`;
   - o botão branco principal mantém o texto.
   - Onde se aplica:
     - `HeroAction` com `variant="glass"` e `icon`: o texto vai num `<span className="hidden sm:inline">`, com `px-0 w-10 justify-center sm:w-auto sm:px-4`;
     - `BackgroundButton`, `GoogleImportButton` e `GoogleConnectButton` seguem a mesma regra;
     - no Google conectado, o celular mostra só o ícone verde de agenda e o botão de sair, e o e-mail aparece a partir de `sm`.
   - **Exceção:** o `HeroAction` ganha a prop `keepLabel`, usada no "+ Evento" do Dashboard. Só com o "+", ele se confundiria com "+ Nova tarefa".
   - Resultado: Tarefas, Calendário, Senhas e Sugestões cabem numa linha em 375px.
6. **Aviso de hidratação** (`tasks/tasks-view.tsx`): o `DndContext` ganha `id="tasks-dnd"`, e o `aria-describedby` passa a ser igual no servidor e no navegador.

## 5. Fora do escopo

- "Atrasada pela hora" em Tarefas.
- O Lottie bloqueado pelo CSP.
- Intervalo de datas (escolher início e fim no mesmo calendário).

## 6. Validação

- `npm run build` e a varredura `rg "—|–" src`.
- No navegador, no PC e em 375px:
  - nas 6 janelas, o calendário abre, troca de mês, marca hoje, escolhe, limpa (só na tarefa) e responde ao teclado;
  - a hora aceita `1430`, `9` e `14h`, recusa `25:00` e a lista abre perto da hora atual;
  - Esc com o seletor aberto fecha só o seletor;
  - na gaveta do celular, tocar numa opção do `SelectMenu`, num dia, num horário e num ícone funciona, e rolar a lista de horários não arrasta a gaveta;
  - o painel abre para cima perto do rodapé da janela;
  - ao salvar uma tarefa e um evento, data e hora ficam certas (conferir na lista);
  - as caixas de marcar de vidro funcionam com clique e com espaço;
  - não sobra barra cinza nas páginas nem nas janelas;
  - o topo de Tarefas, Calendário, Senhas e Sugestões fica numa linha em 375px;
  - nenhum aviso de hidratação em Tarefas.
- Nenhuma migração.
