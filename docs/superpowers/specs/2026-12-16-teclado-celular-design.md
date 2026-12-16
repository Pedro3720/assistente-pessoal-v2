# Teclado no celular: gavetas que não fogem da tela (design)

Data: 16/12/2026. Onda 39 (número provisório: se outra sessão usar o 39 antes, vira o próximo livre).

## Problema

No iPhone, com o app instalado na tela de início, abrir "Novo evento" na Agenda faz a gaveta sumir por cima
da tela: sobra só o fundo escurecido e o teclado (print do dono, 16/12). O dono também já viu o problema no
Android. Na análise de 16/12, com um teclado simulado por cima, os campos de baixo de "Novo lançamento"
(Valor, Data, Conta, Categoria, Salvar) ficaram escondidos.

### Causa

- A gaveta do celular (`MobileSheet` em `src/components/immersive/glass-sheet.tsx`) usa a biblioteca Vaul
  1.1.2, que tem `repositionInputs` ligado por padrão. Quando a área visível encolhe, ela muda o `bottom` e a
  `height` da gaveta. No iPhone, o próprio Safari também desloca a tela para mostrar o campo. Os dois
  empurrões se somam, e a gaveta sobe demais ou sai da tela.
- A janela de evento abre o teclado sozinha (`autoFocus` no Título). Com isso o teclado sobe durante a
  animação de entrada da gaveta, e a Vaul mede a altura no meio do movimento.
- O viewport (`src/app/layout.tsx`) não tem `interactiveWidget`. No Android, o Chrome mantém a tela do
  tamanho cheio e o teclado cobre a parte de baixo.
- A barra de baixo, a faixa verde do treino e a barra de ações do treino são `fixed` no rodapé. Com a tela
  encolhida, elas subem junto e ficam por cima do conteúdo.

## Decisões (com o porquê)

1. **O sintoma a corrigir é o B: a gaveta pula, sobe demais ou sai da tela.** Foi o que o dono marcou, e o
   print confirma. A correção precisa tirar a soma dos dois empurrões, e não só abrir espaço.
2. **O alvo principal é o app instalado no iPhone** (sem barra de endereço). O dono respondeu com o print
   desse modo. Navegador comum e Android também são cobertos, mas a conferência final é no app instalado.
3. **No celular, o teclado só abre quando o usuário toca no campo** (opção A).
   - Descartada a B (abrir depois da animação): continua dependendo do tempo da animação, que é frágil.
   - Descartada a C (só nas janelas rápidas): exige uma regra por janela, sem ganho claro.
   - No computador o foco automático continua.
4. **O Zênite mede o teclado sozinho e desliga a subida automática da Vaul** (opção 2).
   - Descartada a 1 (só tirar o foco automático): os dois empurrões continuam quando o usuário toca no
     campo, então o vão e o pulo voltariam menores.
   - Descartada a 3 (gaveta feita do zero): refaz arrastar para fechar, animação e foco num componente
     usado em mais de 30 janelas. Risco grande demais para o problema.

## Desenho

### 1. Medidor do teclado

- **Função pura** em `src/lib/keyboard.ts`, sem React nem DOM, para ser testada com `node --test`:
  - `keyboardInset({ innerHeight, vvHeight, vvOffsetTop })` devolve quantos px da parte de baixo da janela de
    layout o teclado cobre: `max(0, innerHeight - vvHeight - vvOffsetTop)`, arredondado.
    - No iPhone a janela de layout não encolhe: o valor é a altura do teclado, já descontando o deslocamento
      que o Safari faz (`vvOffsetTop`).
    - No Android com `resizes-content` a janela encolhe junto: o valor fica perto de 0.
  - `isKeyboardOpen({ baselineHeight, vvHeight, editableFocused })` diz se o teclado está aberto. A regra é
    `editableFocused && baselineHeight - vvHeight > 150`.
    - `baselineHeight` é a maior altura visível já vista para a largura atual. Quando a largura muda (girar o
      aparelho), a referência recomeça.
    - O limite de 150 px separa o teclado da variação normal da barra do navegador (até cerca de 100 px).
- **Vigia único** em `src/components/layout/keyboard-watcher.tsx` (client component, sem visual), montado uma
  vez no layout raiz (`src/app/layout.tsx`), para valer também nas telas de login e cadastro.
  - Ouve `visualViewport` (`resize` e `scroll`), mais `focusin` e `focusout` no documento.
  - Grava no `<html>`:
    - `--kb`: a cobertura em px;
    - `--vvh`: a altura visível em px;
    - `data-keyboard="open"` enquanto o teclado estiver aberto (o atributo sai quando fecha).
  - Agrupa as atualizações num `requestAnimationFrame`, para não recalcular várias vezes no mesmo quadro.
  - Conta como campo editável: `input` de texto (não checkbox, radio, range, button, color ou file),
    `textarea`, `select` e `[contenteditable]`.
  - Sem `visualViewport` (navegador antigo) não faz nada, e tudo fica como hoje.

### 2. Gaveta do celular (`MobileSheet`)

- `Drawer.Root` recebe `repositionInputs={false}`: é o fim do segundo empurrão.
- `Drawer.Content`:
  - `bottom: var(--kb, 0px)`: a gaveta senta em cima do teclado. Sem transição no `bottom`: um `transition`
    inline apagaria o da Vaul (a animação de entrada). O teclado do sistema já anima sozinho.
  - `max-height`: `min(92dvh, calc(var(--vvh, 100dvh) - env(safe-area-inset-top) - 0.5rem))`. Com o teclado
    aberto, cabe no espaço que sobra, e o conteúdo rola por dentro.
- Com `data-keyboard="open"`, o rodapé e a área sem rodapé trocam a folga da barrinha do iPhone
  (`env(safe-area-inset-bottom)`) por uma folga fixa pequena, porque o teclado já cobre essa área.
- **Campo tocado visível:** ao focar um campo dentro da gaveta, depois da próxima mudança da área visível (ou
  em até 300 ms, se ela não mudar), o campo rola para a vista com `scrollIntoView({ block: "nearest" })`
  dentro da área rolável da gaveta.
- O `DesktopSheet` não muda.

### 3. Barras fixas somem com o teclado

- Uma regra em `src/app/globals.css`: `html[data-keyboard="open"] [data-hide-on-keyboard] { display: none; }`.
- Recebem o atributo `data-hide-on-keyboard`:
  - o `nav` de `src/components/layout/bottom-nav.tsx`;
  - a faixa de `src/components/gym/workout/workout-banner.tsx`;
  - a barra de ações fixa de `src/components/gym/workout/workout-screen.tsx`, só quando o teclado numérico
    próprio está fechado. Esse teclado numérico não é o teclado do sistema e continua como está.

### 4. Foco automático só no computador

- Novo hook `src/hooks/use-desktop-autofocus.ts`: devolve `true` só quando `useIsMobile() === false`.
- Os `autoFocus` que abrem teclado passam a usar esse valor:
  - `src/components/calendar/event-modal.tsx`
  - `src/components/finance/account-sheet.tsx`
  - `src/components/finance/bill-form-sheet.tsx`
  - `src/components/finance/card-installments.tsx`
  - `src/components/finance/card-manager.tsx`
  - `src/components/finance/categories-rules-sheet.tsx`
  - `src/components/finance/category-select.tsx`
  - `src/components/finance/transaction-form-sheet.tsx`
  - `src/components/gym/exercise-form.tsx`
  - `src/components/gym/folder-sheet.tsx`
  - `src/components/gym/routine-screen.tsx`
  - `src/components/passwords/password-modal.tsx`
  - `src/components/tasks/task-modal.tsx`
  - `src/components/ui/select-menu.tsx`
- Ficam como estão (ajuste na implementação): os campos que só aparecem depois de um toque, com a gaveta já
  aberta e parada (`card-installments.tsx`, `categories-rules-sheet.tsx`, `category-select.tsx`). Ali o teclado
  responde ao toque do usuário.
- Fica como está: o `autoFocus` do botão "Cancelar" em `src/components/immersive/confirm-dialog.tsx`, porque
  um botão não abre teclado.
- As janelas do celular só montam depois que `useIsMobile()` sai de `null` (a `GlassSheet` não renderiza
  antes disso), então o valor já está certo na montagem, quando o `autoFocus` age.

### 5. Android e altura da tela

- `viewport` em `src/app/layout.tsx` ganha `interactiveWidget: "resizes-content"`. O Safari ignora essa
  configuração, e o iPhone fica a cargo do medidor.
- `min-h-screen` (100vh) vira `min-h-dvh`:
  - em `src/app/(app)/layout.tsx`;
  - nas telas `login`, `cadastro`, `recuperar-senha` e `redefinir-senha`.
- `md:h-screen`, `md:h-[calc(100vh-1.5rem)]` e o `max-h-[90vh]` do `DesktopSheet` ficam: são só do
  computador.

## Fora do escopo

- As otimizações de servidor e de banco da análise de 16/12 ficam para outra onda.
- Trocar a Vaul por outra biblioteca.
- Telas de página inteira com campos (rotina da Academia, buscas). Elas rolam normalmente, e o navegador já
  leva o campo à vista. Nelas só as barras fixas mudam (item 3).

## Testes

- `scripts/teclado.test.mjs` (`node --test`, mesmo padrão dos outros testes):
  - `keyboardInset`:
    - iPhone com teclado de 336 px e deslocamento 0;
    - iPhone com deslocamento de 120 px;
    - Android encolhido, com resultado 0;
    - valores que dariam negativo viram 0.
  - `isKeyboardOpen`:
    - abre com queda de 300 px e campo focado;
    - não abre com queda de 90 px (barra do navegador);
    - não abre sem campo focado.
- `npm test` e `npm run build` passando.
- `rg "—|–" src` sem resultado nos textos novos.
- **No navegador do app, em 390x844, sem salvar nada:**
  - Android: reduzir a janela para 390x480 com um campo focado. A barra de baixo some, a gaveta cabe e
    rola, e o Salvar continua alcançável.
  - iPhone: forjar `visualViewport.height` e `offsetTop` por script e disparar `resize`. A gaveta senta em
    `bottom = --kb`, sem vão e sem sair da tela.
  - Conferir nas janelas Novo evento, Nova tarefa e Novo lançamento, e conferir que o teclado não abre
    sozinho no celular.
- **Conferência final no iPhone do dono, no app instalado,** com uma versão de teste publicada. Também num
  Android, se houver um à mão.

## Riscos

- **A Vaul com `repositionInputs={false}` pode ainda mexer no `height` em algum caminho.** Mitigação: o
  teste com `visualViewport` forjado confere o `style` do `Drawer.Content` depois do `resize`.
- **O iPhone pode deslocar a tela de layout (`offsetTop`) sem disparar `resize`.** Mitigação: o vigia também
  ouve `scroll` do `visualViewport`.
- **O PC não reproduz o teclado de verdade.** A validação final depende do aparelho do dono.
