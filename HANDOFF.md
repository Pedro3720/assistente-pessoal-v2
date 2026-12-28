# ROTEIRO DE CONTINUIDADE — Zênite Assistente Pessoal (v2)

> **Para o próximo chat:** leia este arquivo inteiro antes de agir. Ele diz onde o projeto está, o que já
> foi feito, o que falta, e como continuar. **Atualizado: 27/12/2026.**

---

## 0. Como trabalhar aqui
- Fluxo padrão: **brainstorming → spec → plano → execução (subagentes SDD) → merge → push**.
  Specs em `docs/superpowers/specs/`, planos em `docs/superpowers/plans/`.
- Antes de codar no Next.js, o `AGENTS.md` avisa: **esta versão foge do treino** — leia os guias em
  `node_modules/next/dist/docs/` antes de rotas/Server Actions/config.
- Cada mudança é validada por **`npm run build`** (não há framework de testes) + verificação manual no app.

## 1. Identidade e caminhos (ATENÇÃO — pegadinha)
- **Projeto REAL e ativo:** `C:\Projetos\assistente-pessoal-v2` (`npm run dev` aqui).
- **NÃO confundir** com `C:\Pedro\Arquivos Pedro\Assistente-pessoal-main` — versão antiga/referência (o
  Claude Code às vezes abre o shell nela). Sempre usar caminhos absolutos para o projeto real.
- **GitHub:** `https://github.com/Pedro3720/assistente-pessoal-v2.git`, branch `main`.
- **Deploy (Vercel):** `git push origin main` → a Vercel builda e publica sozinha.
- **Supabase:** projeto `qlqewlrzjlbwrybwrimt` (mesmo banco dev e prod). Chaves no `.env.local` (NÃO commitado;
  a `SUPABASE_SECRET_KEY` foi **rotacionada em 2026-07-07** — o valor atual está no `.env.local`).
- **CLI do Supabase funciona desde 15/12/2026** (3.6.0 em `C:/Users/pedro/.local/bin/supabase.exe`, logada e com a pasta ligada
  ao projeto; o bloqueio do Windows não vale mais). Comandos remotos levam `--remote` (não há Docker local). O histórico de
  migrações foi reparado (as 27 de `supabase/migrations/` constam como aplicadas). Migração nova: criar o arquivo e rodar
  `supabase db push --remote` **com o OK do dono** (antes, conferir com `supabase migration list --remote`). Colar no
  **SQL Editor** continua valendo como alternativa. **Vercel CLI** também logada (`.vercel/` na pasta principal).
- Stack: Next 16.2.9 (App Router) · React 19 · TS strict · Tailwind v4 · @supabase/ssr + supabase-js · Zod ·
  lucide-react · sonner · @dnd-kit · sharp (gerar assets) · IBM Plex Mono (números).

## 2. Estado atual (2026-12-27)
- **Revisão pela lista do cofre publicada em 27/12/2026.** Migração `0033` aplicada antes do código. Ver 3.52.
- **Painel do celular (branch `painel-celular`) mesclado na main e enviado em 22/12/2026.** Migração `0032` rodada no banco. Testes 176/176 e build ok. Ver 3.51.
- **Ajustes da tela de treino (branch `academia-treino-ajustes`) mesclados na main e enviados em 16/12/2026**, depois de o dono testar no iPhone numa versão de teste. Sem migração. Testes 166/166 e build ok. Ver 3.50.
- **Onda 39 (teclado no celular) mesclada na main em 16/12/2026** (merge 7c5d042), depois de o dono testar no iPhone numa versão de teste (preview da Vercel). Sem migração. Testes 165/165 e build ok. Ver 3.49.
- **Melhorias da Academia (branch `academia-melhorias`) mescladas na main e enviadas em 16/12/2026** (merge b569561, publicado na Vercel). Migração `0031` rodada no banco. Testes 139/139 e build ok. Ver 3.46.
- **Ondas 35 a 37 (Academia, inspirada no Hevy, sem limite de fichas) mescladas na main e enviadas em 16/12/2026** (merge 5b45e02, publicado na Vercel). Migrações `0027`, `0028` e `0029` rodadas em 15/12/2026. Testes 125/125 e build ok. Ver 3.45.
- **Onda 34 (desempenho: funções em `gru1`, sessão uma vez por requisição, sem refresh repetido) mesclada na `main` e enviada ao GitHub em 15/12/2026**, sem migração, testes 93/93 e build ok (ver 3.41).
- **Onda 30 (rosca dos maiores gastos no Dashboard) mesclada na `main` e enviada ao GitHub em 08/12/2026**, sem migração, testes 52/52 e build ok (ver 3.35).
- **Onda 29 (Resumo de Finanças mais visual) mesclada na `main` e enviada ao GitHub em 08/12/2026**, sem migração, testes 49/49 e build ok (ver 3.34).
- **Onda 28 (importação de extrato e fatura em PDF) e Onda 28b (estorno no cartão) mescladas na `main` e enviadas ao GitHub em 08/12/2026**, sem migração, testes 45/45 e build ok (ver 3.32 e 3.33).
- **Onda 27 (seletores de vidro e detalhes) mesclada na `main` (fast-forward) e enviada ao GitHub em 08/12/2026**, build ok, sem migração (ver 3.31).
- **Onda 26 (Zerar Finanças) mesclada na `main` (fast-forward até `b5a6334`) e enviada ao GitHub em 08/12/2026**, build ok,
  migração `0026` já rodada (ver 3.30).
- **Onda 25 (Finanças repensada) mesclada na `main` (fast-forward até `bea0f16`) e enviada ao GitHub em 08/12/2026**,
  build ok (ver 3.29). Migrações `0023`, `0024` e `0025` já rodadas no banco em 08/12/2026.
- **`main` = `origin/main`** (publicado na Vercel; Ondas 8 e 9 no ar, incluindo o fix #31 do modal de
  importar). Base anterior: `ccbef74`.
- App renomeado para **"Zênite Assistente Pessoal"** com logo (`public/logo.png`) e favicon (`src/app/icon.png`).
- **Config de produção OK (feito pelo usuário):** #9 Google (env `GOOGLE_REDIRECT_URI` na Vercel + redirect no
  Google Cloud) e as env do Admin (`ADMIN_EMAIL`, `SUPABASE_SECRET_KEY`) — **tudo configurado**. Secret rotacionada.
- **Migrações aplicadas no Supabase:** `0000`–`0011` rodadas. ⚠️ **FALTAM: `0012_suggestion_images.sql`**
  (imagens da sugestão) e **`0013_push.sql`** (push), + config do #14 (Redirect URLs) e o operacional do #10
  (VAPID/env + pg_cron) — ver seção 4.
- **Onda 13 (2026-07-27): COMPLETA e no ar** — modernização visual e interatividade em 5 fases
  (ver 3.13), commit `fb652bd`.
- **Onda 14 (2026-07-28): COMPLETA** — calendário, card de contas e revisão do extrato (ver
  3.15). Correção da sugestão #32 (overflow no celular) no commit `7592c66`, ver 3.14.
- **Onda 17 (2026-07-29): COMPLETA** — login com Google, reordenar tarefas com filtro ativo e
  centralização das abas (ver 3.18). O `npm run build` que ficou pendente na sessão original
  (o harness perdeu o Bash) foi rodado em 2026-08-03 e passou; o código foi commitado direto na
  `main`, não na branch citada na 3.18. **Pendente do dono:** medição no navegador e a
  configuração do provider Google no Supabase para o login funcionar de verdade.
- **Onda 18 (2026-08-03): COMPLETA na branch `feat/onda18-redesign`** — redesign visual em 16
  tasks, das quais 15 mexem em código/design e a 16ª é o fechamento (ver 3.19). Escala de
  superfícies nova nos dois temas (`--panel` novo, `--radius` 0.75rem, `--primary` claro mais
  contrastado), duas famílias de fonte (Inter + Space Grotesk, saiu Plus Jakarta Sans), grão/
  gradiente/halo restritos às telas de auth, `AppFrame` com painel de scroll interno no desktop,
  nove primitivos novos em `src/components/ui/`, e Finanças reorganizada em abas por URL com o
  sistema novo (tabela, legenda com `Meter`, gráfico de saídas por mês). Única funcionalidade
  nova (não só visual): limite mensal por categoria, migração `20260701000018_category_monthly_
  limit.sql` **já rodada pelo dono**. Build final limpo, varreduras de travessão e de tokens
  antigos sem ocorrência. **Ainda não mesclada na `main`, sem push. Pendência grande do dono:**
  nenhuma tela foi vista por olho humano depois da troca de cor/raio/fonte, em nenhum tema,
  largura ou no app instalado (ver seção 4).
- **Revisão final da branch inteira (2026-08-03): 8 blocos corrigidos, mesma branch
  `feat/onda18-redesign`** (ver 3.20) — achados que as revisões por task não pegaram porque
  cruzavam tasks: `Reveal` (GSAP ScrollTrigger) parado no desktop desde que o scroll virou do
  `AppFrame`, `PanelHeader` sem fixar ao rolar (slot `header` do `AppFrame` nunca teve
  consumidor, removido), `AccountsCard`/`CardsCard` com `BrandAvatar` cinza em vez do
  `EntityIcon`/cor real que o resto do app já usa, `MonthNav` torto e sem hover visível dentro
  do `PanelContext`, contraste das barras do gráfico de saídas, separação de superfícies do
  tema claro no mobile (`--muted`/`--accent` escurecidos), card duplicado na aba Transações, e
  `Money`/limites de dinheiro. `npm run build` limpo depois de cada bloco. Relatório completo
  (decisões, valores de cor, contraste calculado) em `.superpowers/sdd/final-fix-report.md`
  (fora do git, `.superpowers/` é ignorado).
- **Onda 19 (2026-08-05): COMPLETA na branch `feat/onda19-carteira-cartoes`** — carteira de
  cartões com identidade visual e ciclo de fatura real, 14 tasks (ver 3.22). Migração
  `20260701000019_card_identity.sql` (colunas `network`/`holder`/`last4`/`tier` em
  `credit_cards`, todas opcionais) **já rodada pelo dono**. `fatura_mes` passou a ser calculada
  pela janela do ciclo de fatura em vez de ser todo o `opening_invoice` acumulado; isso muda os
  números que já apareciam no Dashboard e no rail em qualquer cartão com `closing_day`/`due_day`
  preenchidos (ver pendência na seção 4). **Ainda não mesclada na `main`, sem push.**
- **Onda 19, revisão final da branch (2026-08-05):** a revisão da branch inteira achou 3 Critical
  e 3 Important na costura entre as tasks, todos corrigidos em 4 commits (`d2d33dd`, `eecc364`,
  `fe0e3c0`, `3737476`):
  1. **Fatura e lista discordavam.** A janela do ciclo era decidida em quatro lugares. Nasceu
     `buildCardInvoice` em `src/lib/finance/invoice.ts` (função pura: devolve janela, total,
     linhas e utilizado); `getFinanceData` chama uma vez por cartão e devolve
     `invoiceRowsByCardId`, que `financas/page.tsx` só repassa. `getFinanceData` ganhou uma
     consulta de transações de cartão com folga de três meses (a janela do ciclo pode começar
     dois meses antes do vencimento). Pagamento de fatura saiu do total e das linhas do ciclo;
     continua abatendo `utilizado_total`.
  2. **Portais e clique fora.** `useOutsideClick` agora respeita `data-portal-root` (marcador
     genérico, antes era `data-modal-root` e só o `Modal` tinha). Os quatro portais do projeto
     (`modal`, `select-menu`, `icon-picker`, `import-modal`) estão marcados. Portal novo precisa
     do marcador.
  3. **Detalhes:** linha da fatura esconde a categoria abaixo de `sm` (mesma regra da aba
     Transações); `Esc` dentro de portal não fecha mais a carteira; fatura zerada mostra o selo
     neutro "Sem fatura" no lugar de "Fechada".
  4. **Renomear parcelamento** reaplica o sufixo `(k/n)` linha a linha em vez de gravar o mesmo
     texto no grupo inteiro (antes, renomear apagava a identificação da parcela).

  `npm run build` limpo. Relatório completo em `.superpowers/sdd/final-fix-report.md` (fora do
  git, `.superpowers/` é ignorado).
- **Onda 20 (2026-08-06): COMPLETA, mesma branch `feat/onda19-carteira-cartoes`** — o pagamento
  de fatura ganhou categoria e passou a contar como despesa no donut, em `totals.expense` e na
  série de saídas por mês (ver 3.23). **Decisão consciente do dono: a partir de agora o mesmo
  gasto é contado duas vezes** (na compra do cartão e no pagamento da fatura); ver 3.23 para o
  porquê e o exemplo numérico. `invoice.ts` ficou de fora de propósito, continua tratando
  pagamento como abatimento de `utilizado_total`. `npm run build` limpo.
- **Ondas 19 e 20 NO AR (2026-08-06):** a branch `feat/onda19-carteira-cartoes` (39 commits) foi
  mesclada na `main` com `--no-ff` (merge `1ababba`) e empurrada para `origin/main`; a Vercel
  publicou. A branch de trabalho foi apagada. `main` = `origin/main` de novo.
  **Ainda pendente do dono:** nada das duas ondas foi visto rodando por uma pessoa. Conferir na
  tela (a) que as faturas batem com o app do banco, lembrando que os valores mudam para cima
  porque a Onda 19 corrigiu o pagamento sendo descontado da fatura seguinte, e (b) que o
  "Saldo do mês" caiu pelo total dos pagamentos de fatura, efeito esperado da Onda 20.
  Recomendação: não classificar pagamento de fatura numa categoria com limite mensal, senão o
  limite estoura sozinho pela dupla contagem. A animação do leque de cartões segue sem resolver
  (ver 3.22).
- **Onda 21 (2026-08-18): COMPLETA na `main`, enviada ao GitHub em 2026-12-07** — horário opcional e lembrete na
  tarefa, e modal de detalhe ao clicar (ver 3.24). Seis commits, de `be493a2` a `ab93b38`,
  `npm run build` limpo em cada um. **Duas pendências suas:** (a) rodar a migração
  `20260701000020_task_time_reminder.sql` no SQL Editor, sem a qual hora e lembrete não são
  gravados (o app não quebra: `writeTolerant` descarta as colunas e a tarefa salva sem elas),
  e (b) conferir as telas logado, que aqui não dá (o app exige login do Supabase). Efeito
  esperado e combinado: **as tarefas antigas pararam de receber o push das 08:00**, porque
  lembrete agora só existe com horário definido.
- **Onda 22 (2026-12-07): COMPLETA na `main` (merge e push em 2026-12-07)**: fundo imersivo (foto ou cor) no app inteiro,
  menu e tab bar de vidro, Dashboard novo, seção "Aparência" no Perfil. Migração `20260701000021_appearance.sql`
  **já aplicada** no Supabase (pelo conector). Tema claro removido.
- **Dependências de segurança (2026-12-07): mesclado na `main` e enviado ao GitHub em 2026-12-07**
  (ver 3.26). `npm audit` caiu de 22 para 4 itens; os críticos sumiram. Decisão sua pendente: Zod 4.
- **Onda 23 (07/12/2026): COMPLETA na `main` (merge fast-forward até `d7dc382` em 07/12/2026, build ok), enviada ao GitHub em 07/12/2026.**
  Calendário, Tarefas, Senhas, Sugestões, Perfil e telas de entrada no padrão imersivo do Dashboard (ver 3.27). Sem
  migração. Revisão final feita e corrigida (`12615ed`). Branch apagado.
- **Onda 24 (07/12/2026): mesclada na `main` (merge `4f3f285`) e enviada ao GitHub em 07/12/2026.** Janelas de Tarefas, Calendário, Senhas, painel Fundo e gavetas Criar/Mais no padrão imersivo, com `GlassSheet`; `useConfirm` no lugar de `confirm()` (inclusive em Sugestões) (ver 3.28). Sem migração.

## 3. Histórico do que já foi entregue
### 3.1 Base + Melhorias v2/v3 (specs/planos `2026-07-02-melhorias-v2*` e `2026-07-03-melhorias-v3*`)
6 fases + Google Calendar + redesign; depois: saudação com nome, sidebar, reordenar tarefas, cartões
(fatura/utilizado/limite), máscara de R$, **cadastro** (tabela `profiles` + bucket `avatars`, migr. 0005/0006),
tarefas otimistas, foto redimensionada, editar cartão, **parcelamento** (colunas `purchase_group/installments/
installment_no`, migr. 0007), modal via **portal**, aba **/sugestoes** (tabela `suggestions` + bucket, migr. 0008),
CRUD de categorias. Correção do 500 (tabela `profiles` faltava).

### 3.2 Painel Admin de Sugestões — FEITO e no ar
Só o dono (`ADMIN_EMAIL`) vê todas as sugestões de todos com e-mail, marca feito/exclui. Rota `/admin/sugestoes`
(guardada), link "Admin" na sidebar só p/ o dono. Cliente **service role** em `lib/supabase/admin.ts`
(`import "server-only"`), sempre atrás de `assertAdmin()` (`lib/auth/admin.ts`). `getAllSuggestions()`,
`adminSetSuggestionStatus`, `adminDeleteSuggestion`. Sem migração. Specs/planos `2026-07-03-admin-sugestoes*`.

### 3.3 Implementação das SUGESTÕES dos usuários (em ondas — 2026-07-07)
A aba /sugestoes tinha 10 sugestões; estão sendo implementadas em ondas (specs/planos `2026-07-07-*`):
- **Onda 1 (FEITA, no ar):** rebrand **Zênite** + **logo** + favicon (sug. #9/#15) e **números em IBM Plex Mono**
  (#3). Fechada a #13 (pergunta "onde ficam as sugestões" → tabela `suggestions` + bucket). Script de logo:
  `scripts/gen-logo.mjs` (sharp: fundo transparente + favicon em ladrilho escuro).
- **Onda 2.1 (FEITA, no ar):** transações — a nova transação nasce com a **data do mês visualizado** (corrige
  o falso "não registra mais que 4" #6a: as transações sempre salvaram; só não apareciam se o mês aberto era
  outro) + botão **"Ver todas"** abre a lista completa editável em **tela cheia** (`Modal size="full"`) (#6b).
- **Onda 2.2 (FEITA, no ar):** **transferência entre contas** (#8). Colunas
  `is_transfer`/`transfer_group` em `transactions`; `createTransfer` cria 2 lançamentos (saída da origem +
  entrada no destino, `is_transfer=true`); `deleteTransferGroup`. Transferência **não** conta em Receitas/
  Despesas nem na quebra por categoria (só move os saldos). UI: checkbox "É transferência" + "Conta destino".
- **Onda 3 (FEITA, no ar):** **assinaturas recorrentes** (#7). Tabela `subscriptions`
  (migr. 0010); rastreador **híbrido** (cadastro manual + detector de candidatos no histórico) e **só de
  referência** (não lança transações). Seção nova em /financas: total mensal, lista de ativas/pausadas,
  "próxima cobrança", chips de candidatos com "+Adicionar" pré-preenchido. Detecção: despesas dos últimos
  6 meses, ≥3 meses/±15%, exclui parcelados (`installments=1`), oculta já cadastradas; a query cai em
  fallback vazio se a tabela não existir (não quebra a página). `getSubscriptions` (data),
  `create/update/deleteSubscription` (actions). Só mensal. Specs/planos `2026-07-10-assinaturas*`.
- **Onda 4 (FEITA, no ar — falta config Redirect URLs):** **recuperação + troca de senha** (#14), sobre o
  Supabase Auth nativo (sem migração). Fluxo A (deslogado): link "Esqueceu a senha?" no login →
  `/recuperar-senha` (mensagem neutra anti-enumeração) → e-mail → `/api/auth/callback`
  (`exchangeCodeForSession`, `next` validado contra open redirect) → `/redefinir-senha` → cai logado em `/`.
  Fluxo B (logado): seção "Trocar senha" em /perfil. Compartilham a action `updatePassword` (retorna
  `{error?}`) e o componente `NewPasswordForm` (`mode: reset|change`). Middleware refinado: `/recuperar-senha`
  e `/api/auth/*` públicos, `/redefinir-senha` protegido. **Escolha: mesmo-dispositivo** (fluxo PKCE; há aviso
  na tela). Specs/planos `2026-07-10-recuperacao-senha*`.

- **Onda 5 (FEITA, no ar — falta migração 0011):** **planejamento mensal** (#11). Tabela `planned_items`
  (migr. 0011); **seção dentro de /financas** (não é aba própria), abaixo de Assinaturas. Lista **contas
  previstas** (a pagar/receber) do mês (mês deriva de `due_date`); **Realizar** lança a transação real e
  vincula via `transaction_id` (FK `on delete set null` = status: null=pendente, preenchido=realizado);
  **Desfazer** apaga a transação. Assinaturas ativas (#7) viram **sugestões** ("+adicionar"). MonthNav do
  /financas passou a permitir **meses futuros**. `getMonthlyPlan` (data, com fallback vazio se a tabela não
  existir), `create/update/delete/realize/unrealizePlannedItem` (actions). **Obs:** implementada por uma
  sessão paralela (empurrada ao GitHub) e **adotada**; review da branch corrigiu duplo-clique no Realizar
  (update atômico) e dedup de sugestões. Specs/planos `2026-07-10-planejamento-mensal*`.
- **Onda 6 (FEITA, no ar — falta migração 0012):** lote de melhorias de UX (branch `feat/melhorias-ux`).
  **#3** fonte dos números → Overpass Mono (zero liso, sem ponto/corte) em `layout.tsx`. **#16** remoção dos
  travessões (—) dos textos visíveis. **#23** cartões de resumo do Dashboard alinhados em qualquer largura
  (rótulo com altura reservada). **#20** sidebar minimizável no desktop (botão "Recolher", `md:w-16`, só
  ícones + tooltip, preferência em localStorage). **#18** agenda lateral do calendário mostra só eventos de
  hoje em diante (grid mantém todos). **#17** sugestões com **várias imagens** + prévia antes de enviar
  (migr. 0012 add `image_urls text[]`). *Obs: mudanças visuais não puderam ser conferidas por screenshot
  (ferramenta travando) — o usuário valida no ar; a fonte do #3 é troca de 1 linha se não agradar.*
- **Onda 7 (FEITA, no ar — falta operacional):** **notificações push de lembretes** (#10), Web Push (**sem
  e-mail**), funciona com o app fechado. Fontes: eventos (`starts_at − reminder_minutes`, recorrentes) e
  tarefas pendentes com `due_on` (08:00 SP). Peças: `public/sw.js`; `NotificationsSetup` + banner automático
  + seção em /perfil; tabelas `push_subscriptions`/`notified_reminders` (migr. **0013**); `getDueReminders`
  (`src/lib/push/reminders.ts`); endpoint `/api/cron/reminders` (service role, `CRON_SECRET`, envia via
  `web-push`, dedup em `notified_reminders`, limpa inscrições 404/410); `supabase/pgcron_reminders.sql`
  (agendador pg_cron/pg_net). Specs/planos `2026-07-10-notificacoes-push*`.
- **Onda 8 (FEITA, no ar em 2026-07-23):** segunda leva de sugestões da aba (#25 a #30). Branch
  `feat/sugestoes-fonte-travessoes`, mergeada na `main` (commits `98ce31f`..`7d062c5`). Spec do #29 em
  `docs/superpowers/specs/2026-07-23-categorias-tarefas-design.md`.
  - **#28** removidos os travessões dos textos visíveis (banner de push, legenda de imagens em /sugestoes) e
    criada a regra no `CLAUDE.md` (nunca usar travessão em texto de UI).
  - **#30** fonte dos números: Overpass Mono trocada por **Plus Jakarta Sans** (sans proporcional, referência
    do app Pierre). `.num` mantém `tabular-nums`; a variável `--font-mono` virou `--font-num`.
  - **#26** cards do Dashboard desalinhados no mobile. Não era CSS (medição confirmou grid alinhado): era a
    animação de entrada `Reveal stagger` transladando cada card na vertical em cascata. Correção: `y={0}` no
    stagger (fade em cascata sem deslocar).
  - **#27** limite do cartão redesenhado no estilo da referência: Utilizado/Limite total + barra + "Mais
    detalhes" expansível (Próxima fatura, Lançamentos futuros, Disponível). Só UI: a fórmula
    `utilizado_total = fatura atual + parcelas futuras` já existia em `data/finance.ts`.
  - **#29** categorias de tarefas: tabela `task_categories` (migr. **0014**, JÁ RODADA) + coluna
    `tasks.category_id` (FK on delete set null). CRUD via modal (nome + cor), select no modal de tarefa, 2ª
    fileira de chips para filtrar (combina com status), chip colorido na tarefa e no Dashboard. `create/
    updateTask` são resilientes se a coluna não existir (não quebram antes da migração).
  - **#25** login Google: **não era código** (o `prompt=select_account` já existe em `api/google/connect`).
    O erro `deleted_client` é porque o `GOOGLE_CLIENT_ID` do app (`...8kil59il...`, apagado) difere do cliente
    válido no Google Cloud (`...n254m80n...`). Pendência do dono (ver seção 4).

- **Onda 9 (FEITA, no ar em 2026-07-23):** **bug #31** do modal de importar extrato em Finanças. O
  `ImportModal` renderizava um `fixed inset-0` inline dentro do `<Reveal>` do cabeçalho; como o Reveal deixa
  um `transform` no ancestral (mesmo após a animação, um `matrix(1,0,0,1,0,0)`), o `position: fixed` se
  ancorava nele e o modal ficava preso atrás dos cards, sem backdrop. Correção: renderizar via `createPortal`
  no `document.body` (mesmo padrão do `components/ui/modal.tsx`) + `z-[100]`. Verificado por medição no
  navegador (overlay passou a cobrir a viewport, como filho do body). Branch `fix/import-modal-portal`.
  Obs: qualquer modal novo deve usar portal (ver seção 5).

### 3.5 SUGESTÕES — fila zerada
As sugestões abertas da aba foram entregues (ondas 1 a 9). Novas ideias entram pela aba **/sugestoes** e
seguem o mesmo fluxo: brainstorming → spec → plano → SDD → merge → push.

### 3.6 PWA (virar app de iPhone) — Fase 1 FEITA (branch `feat/pwa-iphone`, ainda NÃO na main)
Decisão: transformar o site em app de iPhone via **PWA** (o dono não tem Mac nem conta Apple Developer,
então App Store/nativo fica pro futuro; PWA reusa tudo e pode virar Capacitor depois). Spec e plano em
`docs/superpowers/specs/2026-07-23-pwa-iphone-design.md` e `docs/superpowers/plans/2026-07-23-pwa-fase1.md`.
**Fase 1 (instalável na tela inicial):** `src/app/manifest.ts` (display standalone); meta/ícones Apple no
`layout.tsx` (`apple-mobile-web-app-capable` legado via `other` para o iOS abrir em tela cheia,
`apple-touch-icon`, `theme-color`, `viewport-fit=cover`); `scripts/gen-pwa-icons.mjs` gera
`public/icons/*` (192, 512, 512-maskable, apple-touch 180) a partir do `public/logo.png`; e
`components/pwa/ios-install-hint.tsx` (dica "Adicionar à Tela de Início", só em iOS Safari fora do
standalone, dispensável em localStorage). Verificado no navegador (manifest + head corretos);
**validação real é no iPhone do dono** (instalar e abrir em tela cheia).
**Fase 2 FEITA (branch `feat/pwa-fase2`):** offline + service worker unificado, feito **na mão** (não
Serwist, para não arriscar o push que já funciona). `public/sw.js` reescrito: mantém os handlers de push
e ganha cache de estáticos (stale-while-revalidate em `/_next/static`, `/icons`, `logo`, manifest) e
fallback de navegação para `public/offline.html` sem conexão. `components/pwa/register-sw.tsx` registra o
SW em toda carga (antes só quem ativava push), renderizado no `layout.tsx` raiz. Não cacheia cross-origin
(Supabase/Google) nem `/api/*`. Verificado no navegador (SW ativo, cache `zenite-v1`, offline precached).
**Fase 3 FEITA (branch `feat/pwa-fase3`):**
- **3a safe areas:** `env(safe-area-inset-*)` no hambúrguer, no drawer da sidebar e no padding do
  conteúdo (`(app)/layout.tsx`), para o topo não ficar sob a status bar/notch no standalone. Mais
  `overscroll-behavior-y: none` e tap-highlight transparente no `body`. Auto-neutro no desktop (inset 0).
- **3b splash:** `scripts/gen-pwa-splash.mjs` gera 9 telas de abertura (por resolução de iPhone) em
  `public/splash/`; `components/pwa/apple-splash.tsx` rende os `<link rel="apple-touch-startup-image">`
  (o React 19 iça pro `<head>`). iPhones não casados caem no `background_color` escuro do manifest.
- **3c Face ID no cofre:** `lib/passwords/biometric.ts` (WebAuthn com autenticador de plataforma) +
  `components/passwords/vault-lock.tsx`. Ao abrir /senhas com a proteção ativa, o cofre fica bloqueado
  até o Face ID; sair e voltar tranca de novo. O botão "Proteger" só aparece se o dispositivo tiver
  biometria; a credencial fica só no dispositivo (localStorage). Há um escape discreto para desativar
  (evita lockout). **É trava de INTERFACE**, escolha consciente do dono: não blinda o `revealPassword`
  no servidor (a alternativa robusta seria WebAuthn verificado server-side, com tabela e desafios).

Validação real de todo o PWA (instalar, tela cheia, splash, notch, offline, Face ID) é **no iPhone do dono**.

### 3.7 Layout de celular reproporcionado (2026-07-23, branch `fix/mobile-layout`)
Dono relatou telas "cortadas" no iPhone. **Diagnóstico medido (320px e 390px): o layout NÃO estoura na
horizontal** (`scrollWidth` = viewport, zero offenders), então o corte relatado é compatível com a página
estar **com zoom (pinch)** no PWA, não com bug de CSS. Confirmar com o dono (pinch para fora).
Ainda assim as proporções estavam grandes demais para celular (referência: app Pierre). Ajustes, todos
atrás de `md:` (desktop inalterado):
- padding lateral do app `px-6` → `px-4` no mobile (largura útil 342 → 358px);
- títulos de página `text-4xl` → `text-3xl md:text-4xl` (36 → 30px) em **11 telas**;
- ritmo vertical do dashboard `space-y-8` → `space-y-5 md:space-y-8`;
- cards de resumo (dashboard e finanças) compactados (`p-4`, gap menor, valor `text-xl md:text-2xl`);
  altura do card caiu de ~146 para 126px, mantendo o alinhamento da correção #26.
Ideias maiores não feitas (precisariam de brainstorm próprio): cantos mais arredondados, redesenho visual
dos cards. (A barra de navegação inferior foi feita, ver 3.8.)

### 3.8 Navegação iPhone estilo Pierre (branch `feat/nav-iphone`) — executada por SDD
Spec/plano em `docs/superpowers/plans/2026-07-23-navegacao-iphone.md`. Executada pelo fluxo
subagent-driven (implementador + revisor por tarefa + revisão final opus). Ledger em
`.superpowers/sdd/progress.md`.
- **Barra inferior** (`src/components/layout/bottom-nav.tsx`, `md:hidden`): abas Início, Finanças, [+],
  Tarefas, Agenda. Fixa no rodapé, vidro, respeita `env(safe-area-inset-bottom)`, `aria-current` na aba
  ativa. Desktop mantém a sidebar (nada muda em `md+`).
- **Folha de ações rápidas** (`src/components/layout/quick-actions.tsx`, via `createPortal`): o "+" abre
  uma folha inferior com Nova transação / Nova tarefa / Novo evento, que navegam com `?new=1`.
- **`?new=1`**: `tasks-view`, `calendar-view` e `transactions-section` detectam o parâmetro no mount,
  abrem o modal de criação e limpam a URL (`router.replace`).
- Integração no `(app)/layout.tsx`: `<BottomNav />` fora do `<main>`, e o `pb` do conteúdo subiu para
  `+6rem` (reserva espaço da barra). Verificado no navegador (390px: barra fixa + folha; 1100px: `display:none`).
- Revisão final (opus): READY TO MERGE, 0 Critical/Important. Minors adiados: folha não trava scroll do body.

**Atualização 2026-07-24 (branch `feat/iphone-nav-v2`, no ar):**
- **Viewport travado** (`layout.tsx` raiz): `maximum-scale=1, user-scalable=no`. O PWA instalado memorizava o
  pinch-zoom e reabria cortado/zoomado; travar a escala faz sempre abrir na proporção correta (cara de app nativo).
  Reforço (commit `bb320f6`): `LockZoom` (`components/pwa/lock-zoom.tsx`) bloqueia os eventos `gesture*` do
  Safari (pinch) e `touch-action: manipulation` no body mata o double-tap. **IMPORTANTE:** o iOS guarda o
  estado de zoom do PWA instalado separado do conteúdo; para resetar um zoom já preso, o dono precisa
  **remover e readicionar** o app na tela inicial (uma vez). Depois disso o bloqueio impede recorrência.
  Confirmado no código; não há overflow de CSS (medido a 320/390px: `scrollWidth == viewport`).
- **CAUSA RAIZ do "app cortado" no iPhone (commit `5b9addd`):** NÃO era zoom. Era o **fundo animado**
  (`components/effects/animated-background.tsx`): o canvas Three.js era dimensionado por `window.innerWidth`
  (que no PWA standalone do iOS reporta mais que a viewport de layout) e ficava num `fixed inset-0` **sem
  clip**, tornando a página **arrastável na horizontal** e empurrando o conteúdo pra fora da tela (o Chrome
  não reproduz, reporta innerWidth consistente). Correção: dimensionar pela `documentElement.clientWidth`
  (viewport de layout, confiável no iOS) + `overflow-hidden` no container do canvas + `overflow-x: clip` na
  raiz (globals.css, não quebra sticky). Verificado a 390px: canvas 390, `overflowPx 0`. **Não precisou
  redesenhar o dashboard.** Lição: no iOS, dimensionar canvas/elementos fixos por `clientWidth`, nunca
  `innerWidth`, e clipar overlays fixos.
- **Fundo animado REMOVIDO (commit `210dd10`):** o dono pediu para tirar o canvas e deixar cor sólida escura.
  `AnimatedBackground` saiu do `layout.tsx` e o arquivo `components/effects/animated-background.tsx` foi
  apagado. O fundo agora é a cor sólida do tema (`bg-background`, `#080b12` no dark). Isso elimina de vez a
  única fonte de overflow horizontal no iPhone. `overflow-x: clip` na raiz permanece como rede de segurança.
  Repro fiel do dashboard completo medido a 375 e 390px: `overflowPx 0`. Se quiser o efeito de volta um dia,
  está no histórico do git.

### 3.9 App Android nativo via Capacitor (branch `feat/android-capacitor`, no ar)
O dono desistiu do PWA no iOS (o corte persistia só lá) e pediu **app nativo de Android, sem Play Store**.
Solução: **Capacitor** com WebView que **carrega o site da Vercel** (`assistente-pessoal-v2.vercel.app`),
reusando 100% do app (o app é SSR, então não dá pra empacotar offline; precisa de internet, igual PWA).
Como é WebView do Android (não PWA do iOS), **não tem o bug de proporção**.
- `capacitor.config.ts`: `appId com.zenite.assistente`, `appName Zênite`, `server.url` = produção,
  `webDir capacitor/www` (fallback offline). Deps `@capacitor/core|android|cli` (v8).
- **APK gerado na nuvem** (`.github/workflows/android-apk.yml`, disparo manual `workflow_dispatch`):
  não precisa de Android Studio local. Actions -> "Build Android APK" -> Run -> baixa o artifact
  `zenite-android-apk` -> instala no celular (sideload, "fontes desconhecidas").
- Pasta `android/` é **gerada no CI** a cada build (gitignored); `npx cap add android` local só foi usado
  para validar a config.
- Pendências/limitações: APK é **debug** (não assinado pra release; ok pra uso pessoal via sideload).
  Ícone/splash nativos ainda são os default do Capacitor (customizar depois com `@capacitor/assets`).
  Login Google via OAuth pode ser bloqueado em WebView ("disallowed_useragent"); login por e-mail/senha
  funciona. Se o domínio da Vercel mudar, atualizar `server.url` no `capacitor.config.ts`.
- **Navegação toda no menu inferior (mobile)** + **sidebar virou desktop-only.** Barra:
  Início · Finanças · [+] · Agenda · **Mais**. A aba "Mais" (`components/layout/more-sheet.tsx`, folha via portal)
  leva Tarefas, Senhas, Sugestões, Admin (se admin), Perfil, Tema e Sair. O `Sidebar` agora é `hidden md:flex`
  (sem hambúrguer/drawer no celular); no desktop continua igual. `BottomNav` recebe `isAdmin`. Verificado no
  navegador (390px: barra + folha, sem sidebar; 1100px: sidebar, sem barra).

### 3.10 Segurança — Onda 10 (Nível 1: config e higiene) — 2026-07-27
Primeiro nível de um endurecimento de segurança em 5 níveis (crescente). **Só o Nível 1 foi feito;**
os próximos param para revisão. Build validado (`npm run build` OK) e app conferido no ar (prod local:
CSP não quebra nada, headers presentes, `next/image` OK).
- **Security headers + CSP** (`next.config.ts` via `headers()`): CSP travando `default/object/base/
  frame-ancestors/form-action`; `connect-src`/`img-src` só self + Supabase (as chamadas ao Google são
  server-side). Mais HSTS (2 anos), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`,
  `Permissions-Policy` (desliga câmera/mic/geo/etc., mantém WebAuthn do cofre) e `X-DNS-Prefetch-Control`.
  A CSP afrouxa só no dev (HMR usa eval/websocket). Nota: `script-src` usa `'unsafe-inline'` porque a CSP
  aqui é estática (sem nonce por request); ainda barra scripts externos. Robustez extra futura: CSP com
  nonce no middleware.
- **WebView do Android (Capacitor):** revisado, sem mudança de código. O app carrega o site remoto da
  Vercel (`server.url` + `cleartext: false`), então a CSP do servidor (acima) vale dentro do WebView.
- **HTTPS:** a Vercel já redireciona http->https; o HSTS memoriza isso no navegador. `upgrade-insecure-
  requests` na CSP em produção.
- **Dependabot** (`.github/dependabot.yml`): PRs semanais de atualização (npm + github-actions), patch/
  minor agrupados. **Ação do dono:** ativar Dependabot alerts em GitHub -> Settings -> Security.
- **npm audit no CI** (`.github/workflows/security-audit.yml`): roda em push/PR/semanal; gate falha só em
  **crítico** (highs são reportados no log, não travam o pipeline, porque há highs transitivos sem correção
  segura hoje).
- **Correção de dependências (higiene):** `next` 16.2.9 -> **16.2.12** (fecha CVEs de alto risco do próprio
  Next: bypass de middleware/proxy, SSRF em Server Actions, exposição de endpoints de Server Functions, DoS,
  cache confusion, DoS de SVG no image optimizer). `sharp` 0.34.5 -> **0.35.3** via `overrides` (CVEs do
  libvips). **Residual conhecido e aceito:** `postcss` embutido no Next (build-time, não vai pro runtime;
  o único "fix" do npm é derrubar o Next pra v9) e `brace-expansion` (só no eslint/dev). Ficam pro
  Dependabot quando houver correção limpa. **Ação do dono:** revisar antes do `git push` (o deploy da
  Vercel rebuilda com o Next novo).
- **Arquivos:** `next.config.ts`, `.github/dependabot.yml`, `.github/workflows/security-audit.yml`,
  `package.json`/`package-lock.json` (bump + override), `.claude/launch.json` (config `prod` para conferir
  a CSP de produção). Sem migração SQL neste nível.

**Ação do dono (Nível 1) — painel do Supabase Auth e GitHub:**
1. **GitHub -> Settings -> Code security:** ativar **Dependabot alerts** e **Dependabot security updates**.
2. **Supabase -> Authentication -> proteção de senha:** ativar **"Leaked password protection"** (checa
   HaveIBeenPwned) e definir **política de senha forte** (mínimo 8+, ideal 10-12, exigir letras+números).
3. **Supabase -> Authentication -> Providers -> Email:** exigir **confirmação de e-mail** antes do primeiro
   login (obs: muda o fluxo de /cadastro, o usuário confirma o e-mail antes de entrar).
4. **Supabase -> Authentication -> URL Configuration:** revisar **Site URL** e a lista de **Redirect URLs**,
   deixando só as URLs exatas de callback (produção `…/api/auth/callback` e `…/api/google/callback`, mais o
   `http://localhost:3000/...` para dev). Sem curingas amplos. (Casa com a pendência de recuperação de senha.)
5. **Supabase -> Billing / spend cap:** no **plano Free o spend cap já vem LIGADO e travado** (só dá pra
   desligar no Pro), então NÃO há susto de custo: ao estourar a cota grátis o projeto fica só-leitura em vez
   de cobrar. **Nada a fazer no Free** (é só dar Cancel na tela do spend cap). Acompanhar uso em
   **(organização) -> Usage/Reports**. Rever só se migrar pro Pro. Opcional: **Auth -> Rate Limits**.
6. Opcional (bônus): habilitar **MFA (TOTP)** em Authentication para a conta do dono.
7. Depois de revisar o Nível 1, **`git push`** (a Vercel builda e publica com o Next 16.2.12).

### 3.11 Segurança — Onda 11 (Nível 2: consistência de acesso e validação) — 2026-07-27
Segundo nível do endurecimento. Auditoria + padronização, sem mudança de comportamento. Build OK.
- **Guard de sessão único** (`src/lib/auth/session.ts`, `requireUser()`): substitui os 6 `ctx()` copiados
  em cada action + os guards inline de profile/google. Uma fonte só de verdade para "exige login". Todas
  as actions de mutação passam por ele (50 usos). `auth.ts` fica de fora de propósito (login/cadastro/
  reset são fluxos pré-login; já usam Zod safeParse e o `updateUser` é preso à sessão).
- **Validação Zod completa:** todo payload de dados já era validado; preenchi os buracos de entrada
  ESCALAR (novos schemas em `src/lib/validation/common.ts`): `idParam` (id de linha) nas funções de
  update/delete/status/reveal/realize, `uuidParam` nos grupos (transfer/parcelamento), `pushEndpointParam`
  no unsubscribe, `yearParam`/`monthParam` no import do Google. Coerção tolerante (não quebra chamada
  legítima) que rejeita tipo errado antes de tocar o banco.
- **RLS auditada:** as 15 tabelas já têm RLS + policy `own_rows` (conferido migração por migração;
  `profiles` usa `id`, o resto `user_id`). Entregue `supabase/audit_rls.sql`: Parte 1 = relatório
  (lista toda tabela do `public`, RLS e nº de policies; buraco = rls_ativa false ou 0 policies);
  Parte 2 = reafirmação idempotente com a MESMA definição das migrações (não enfraquece nada).
- **service_role isolado (conferido):** `src/lib/supabase/admin.ts` tem `import "server-only"` e usa
  `SUPABASE_SECRET_KEY`; só é importado por código de servidor (Route Handler do cron atrás de
  `CRON_SECRET`, actions/reader admin atrás de `assertAdmin()`), nunca por client component; nenhuma
  secret em `NEXT_PUBLIC_`. Sem mudança, só verificação.
- **Arquivos:** novos `src/lib/auth/session.ts`, `src/lib/validation/common.ts`, `supabase/audit_rls.sql`;
  refatorados `src/lib/actions/{finance,task,calendar,notifications,password,suggestion,profile,google}.ts`.

**Ação do dono (Nível 2):**
1. **Recomendado (verificação):** rodar a **Parte 1** de `supabase/audit_rls.sql` no SQL Editor e conferir
   que as 15 tabelas têm `rls_ativa = true` e `qtd_policies >= 1`. Se algo faltar, rodar a **Parte 2**
   (idempotente e segura). Como o RLS já vem das migrações, isso é só confirmação/rede de segurança.
2. Depois do push, um teste manual rápido no app logado: criar/editar/excluir uma transação, tarefa e
   evento (confirma que o guard novo não atrapalha o uso legítimo).

### 3.12 Segurança — Onda 12 (Nível 3: custo e abuso) — 2026-07-27
Terceiro nível. Rate limiting + endurecimento do Storage. Build OK.
- **Rate limiting** (`src/lib/ratelimit.ts`, `@upstash/ratelimit` + `@upstash/redis`): wrapper genérico
  sliding-window, **fail-open** (se o Upstash não estiver configurado ou o Redis cair, libera; nunca
  bloqueia o uso legítimo por infra). `rateLimitOk`/`enforceRate` + `clientIp()`. Aplicado:
  login/cadastro e reset por **IP** (`auth.ts`), troca de senha por IP (`auth.ts` `updatePassword`),
  envio de imagem por **usuário** (`storage/upload.ts`) e escritas de finanças por usuário
  (`finance.ts`: createTransaction/InstallmentPurchase/Transfer/bulk). Limites atuais: auth 10/min,
  reset 5/h, troca 10/h, finanças 60/min, upload 20/5min (fáceis de ajustar no `CONFIG`).
- **Upload endurecido** (`src/lib/storage/upload.ts`): agora `server-only`, valida **tipo** (JPG/PNG/
  WEBP/GIF) e **tamanho** (5 MB; o teto real do request é o `bodySizeLimit` 4 MB do next.config) no
  servidor, antes de subir.
- **Storage por bucket** (`supabase/harden_storage.sql`, bloco pra colar): limita tipo+tamanho no
  próprio Storage (`file_size_limit`/`allowed_mime_types`) e reafirma policies `own_*` (escrita/update/
  delete só na pasta `{user_id}/`). Buckets seguem **públicos p/ leitura** (a app serve por URL pública).
- **Signed URLs (decisão do dono):** avatars/suggestions são públicos hoje. Trocar por privado+signed URL
  é **invasivo** (migrar URLs salvas no banco, refatorar ~15 telas que exibem imagem, mexer no next.config
  e na CSP, lidar com expiração) e de **baixo valor** p/ app pessoal (foto de perfil + prints). Recomendação:
  **manter público + hardened**. O caminho pra privado está comentado no fim do `harden_storage.sql`.
- **Arquivos:** novo `src/lib/ratelimit.ts`, `supabase/harden_storage.sql`; alterados `auth.ts`,
  `finance.ts`, `storage/upload.ts`, `package.json` (deps Upstash). Sem mudança na CSP (Upstash é
  server-side, não do browser).

**Ação do dono (Nível 3):**
1. **Upstash (pra ligar o rate limiting):** criar conta em upstash.com, criar um banco **Redis**, e setar
   na **Vercel** e no **`.env.local`**: `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Enquanto
   não setar, o rate limiting fica **desligado (fail-open)** e o app funciona normal. O free tier do Upstash
   cobre uso pessoal de sobra.
2. **Rodar `supabase/harden_storage.sql`** no SQL Editor (limita tipo/tamanho no Storage + policies own_*).
3. **Signed URLs:** decisão sua (ver acima). Se quiser o modo privado, me avisa que faço o refactor à parte.

### 3.13 Modernização visual e interatividade — Onda 13 (EM ANDAMENTO) — 2026-07-27
Modernizar UI/interatividade guiado por 4 imagens de inspiração (fintech dark premium; norte
real = app Pierre). Implementação em 5 fases (0 a 4) com checkpoint entre fases (prompt do dono
tem o detalhamento). Decisão de libs: GSAP (existente) para timeline/scroll/hero; **motion**
(framer) entra na Fase 1 para AnimatePresence/layout/microgestos.
- **Fase 0 (FEITA):** direção de design + fundação de animação. `npm run build` OK; app conferido
  no dev (renderiza, 0 erros de console, regra global de reduced-motion presente no CSS compilado).
  - **Direção de design** em `docs/superpowers/specs/2026-07-27-modernizacao-visual-direcao.md`.
    Síntese: manter base dark (`#080b12`/`#0e131d`) e o trio de fontes; números protagonistas
    (heróis maiores, `.num`); cor vibrante só nos dados; tokens novos `--positive`/`--negative`
    (verde vivo/coral) para dinheiro nas fases 3-4; raio `--radius` 0.5→0.625rem proposto;
    `.card-glow` mais contido; movimento "calmo, físico e discreto" (micro 150-200ms, entradas
    250-350ms, saídas ~65%, stagger 30-60ms).
  - `src/lib/motion.ts`: fonte única de DUR/EASE/SPRING + variantes (fade, fadeScale, slideUp,
    listItem, staggerContainer, pressable) para GSAP e motion.
  - `src/hooks/use-reduced-motion.ts`: `useReducedMotion()` reativo + `prefersReducedMotion()`
    imperativo; `Reveal` e `CountUp` consolidados nele (antes matchMedia duplicado inline).
  - `globals.css`: rede de segurança global `prefers-reduced-motion` (qualquer animação/transição
    CSS vira ~instantânea para quem pediu menos movimento).
  - **DECISÃO PENDENTE DO DONO — cor de destaque:** manter azul `#3b82f6` (recomendado),
    migrar para lime neon estilo Pierre (rebrand de token global), ou híbrido. Sem resposta,
    as fases 1-4 seguem com o azul.
- **Decisão do dono (2026-07-27): manter o azul** `#3b82f6` como primária. O "sabor Pierre" vem
  da linguagem (números grandes, coral/verde no dinheiro, bento, pills), não do lime.
- **Fase 1 (FEITA):** base de animação. `npm run build` OK; dev server sem erros.
  - Libs novas: **motion** (framer) e **@formkit/auto-animate** (`npm install`, 5 pacotes).
  - `components/ui/modal.tsx`: abre/fecha com **AnimatePresence** (fade no backdrop + fade/scale
    no painel), API intacta. Truque: estado interno `open` toca a saída e só chama `onClose` no
    `onExitComplete`; se o pai desmontar direto (ex.: após salvar), fecha sem animar, sem quebrar.
    Com reduced-motion, abre/fecha instantâneo.
  - `src/hooks/use-animated-list.ts`: wrapper do AutoAnimate (duração/curva da direção, desliga
    em reduced-motion). Aplicado nas listas SEM dnd-kit: transações (inline + modal "Ver todas"),
    assinaturas e planejamento. `tasks-view` (dnd-kit) ficou de fora de propósito (brigam pelos
    transforms).
  - `components/effects/pressable.tsx`: microgestos hover/tap (spring `SPRING.press`, sem bounce)
    num wrapper client reutilizável; filhos server continuam server. Aplicado: stat cards do
    dashboard (só tap; hover continua no `.card-glow`), botões da folha de ações rápidas e o "+"
    do bottom-nav (tap 0.92).
  - Tokens da direção aplicados no `globals.css`: `--radius` 0.5→0.625rem (cards ~18-22px) e
    `.card-glow` contido (lift -2px, sombra neutra, menos neon azul). `EASE_CSS` novo em
    `lib/motion.ts`.
  - Sonner conferido: feedback já é 100% sonner (20 componentes, zero `alert()`); nada a trocar.
  - Nota de ambiente: o Turbopack dev no Windows chegou a ficar preso num erro de parse de um
    estado intermediário do `page.tsx` durante a sequência de edits (watcher perdeu a última
    mudança); resolvido reiniciando o dev server. O arquivo sempre esteve válido (build passou).
- **Fase 2 (FEITA):** transições de página. `npm run build` OK; verificado no navegador
  (login -> cadastro disparou 1 `startViewTransition` e navegou; console limpo).
  - Lib nova: **next-view-transitions** (View Transitions API por baixo; navegador sem suporte
    só navega normal). `<ViewTransitions>` envolvendo o `<html>` no `layout.tsx` raiz.
  - `Link` trocado para o da lib nas superfícies de navegação: `bottom-nav`, `sidebar`,
    dashboard (`(app)/page.tsx`), `login`, `recuperar-senha`, `cadastro-form`. `router.push`
    das folhas virou `useTransitionRouter`. Links internos de conteúdo seguem `next/link`
    (transicionam sem animação, sem quebrar).
  - Timing no `globals.css`: crossfade 0.3s na curva padrão; desligado sob reduced-motion
    (pseudo-elementos `::view-transition-*` não são cobertos pela regra global `*`).
  - **AnimatePresence nas folhas** `quick-actions` e `more-sheet`: overlay em fade + painel em
    slide-up, mesmo padrão do modal (estado interno + `onExitComplete`). Dispensa (X/backdrop/
    Esc) anima; tocar numa ação fecha instantâneo e navega com transição de rota (evita
    artefato de snapshot da folha no meio da saída).
- **Fase 3 (FEITA):** dados e conteúdo. `npm run build` OK; conferido no navegador (tokens
  `--positive`/`--negative` compilados no dark, console limpo).
  - Libs novas: **@number-flow/react** e **@lottiefiles/dotlottie-react**.
  - **Números animados:** `components/effects/animated-number.tsx` (NumberFlow: dígitos rolam
    no mount 0->valor e a cada mudança de valor, ex.: trocar mês em /financas). Substituiu o
    `CountUp` (GSAP) no dashboard e nos stats de /financas com a MESMA API; `count-up.tsx`
    APAGADO (sem outros usos). Formato BRL vem de `lib/money.ts` (novos exports `BRL_LOCALE`/
    `BRL_FORMAT`, fonte única com `formatBRL`; cast para o `Format` do NumberFlow, que é
    subconjunto do Intl). Reduced-motion: renderiza valor final estático.
  - **Tokens de dinheiro aplicados:** `--positive`/`--negative` no globals.css (dark verde vivo
    `#4ade80` / coral `#fb7185`; light `#16a34a`/`#e11d48`), mapeados como `text-positive`/
    `text-negative`/`bg-*` no @theme. Trocadas as classes ad hoc green/red em TODOS os contextos
    de dinheiro: dashboard, stats de /financas, TxRow (setas e valor), extrato, planejamento,
    contas e cartões. Ficaram de fora (de propósito): erros/destructive, toggle de tipo no form,
    botão salvar de categoria.
  - **recharts: descoberta importante, está instalado mas NÃO é usado em lugar nenhum** (os
    "gráficos" reais são barras CSS). Nada a refinar; a lib fica dormente (candidata a remoção
    ou a um gráfico novo de categoria, decisão do dono). O alinhamento de cor foi feito nas
    barras de "Despesas por categoria": cada categoria usa `--chart-1..5` cíclico (antes tudo
    `bg-primary`), estilo barra segmentada do Pierre.
  - **Estados vazios com Lottie:** `components/effects/empty-state.tsx` (player dotLottie com
    lazy-load via next/dynamic, ssr false; só entra no bundle se um vazio renderizar). O asset
    só aparece quando carrega; sem arquivo ou com erro, fica o texto de hoje (zero regressão).
    Reduced-motion: primeiro quadro parado. Aplicado: tarefas ("Nenhuma tarefa aqui."),
    dashboard (eventos e tarefas) e transações do mês.
  - **ASSETS PENDENTES DO DONO (Lottie):** colocar em `public/lottie/`:
    `empty-tasks.lottie`, `empty-events.lottie`, `empty-transactions.lottie` (formato .lottie,
    ideal <100KB cada; sugestão: lottiefiles.com, tema minimalista dark). Sem eles o app
    continua como era. Não há fluxo de onboarding no app hoje, então o Lottie de onboarding
    fica para quando existir onboarding.
- **Fase 4 (FEITA) — Onda 13 COMPLETA:** mobile e destaque. `npm run build` OK; console limpo.
  - Lib nova: **vaul** (bottom sheet com gesto, base Radix Dialog). As DUAS folhas da barra
    inferior (`quick-actions` e `more-sheet`) viraram `Drawer` do vaul: sobem animadas,
    **arrastam para baixo para fechar** (gesto nativo, melhor no app Capacitor), Esc/backdrop
    fecham. API dos pais intacta (render condicional + `onClose` no fim da saída via
    `onAnimationEnd`); nascem fechadas e abrem no mount para garantir a entrada animada.
    Tocar numa ação segue fechando instantâneo + navegando com transição de rota. O
    AnimatePresence que elas usavam na Fase 2 foi substituído pelo do vaul (motion segue no
    modal e microgestos).
  - **Destaque do hero (opcional):** `.text-gradient-animated` no título do dashboard,
    gradiente que "respira" em 8s (estilo animated-gradient-text do Magic UI adaptado aos
    tokens, CSS puro, zero dependência). Escolha deliberadamente contida: o dono já pediu
    remoção de fundo animado (three.js) no passado, então NADA de hero 3D/aurora pesado.
  - **Resumo da Onda 13 (libs adicionadas):** motion, @formkit/auto-animate,
    next-view-transitions, @number-flow/react, @lottiefiles/dotlottie-react, vaul.
    Divisão de runtimes: GSAP = Reveal/scroll/hero; motion = modal + microgestos (Pressable);
    vaul = folhas; View Transitions API = rotas; AutoAnimate = listas não-dnd; NumberFlow =
    números. Tudo respeita prefers-reduced-motion (CSS global + hook).
  - **Fase 5 (FEITA, a pedido do dono): gráfico de categorias no recharts.** O recharts saiu
    de dormente e virou o **donut de "Despesas por categoria"** em /financas, com o total do
    mês no miolo (linguagem das imagens de inspiração).
    - **Paleta categórica revalidada** (skill `dataviz`, validador rodado, não "no olho"):
      os `--chart-1..5` viraram `#3b82f6, #d97706, #0891b2, #7c3aed, #059669` (azul da marca,
      âmbar, ciano, violeta, esmeralda). Passa os 6 checks nos DOIS modos: banda de lightness,
      chroma, contraste na superfície, e separação do pior par vizinho ΔE 15.0 em deuteranopia
      e 24.5 em visão normal. A paleta antiga falhava a banda de lightness no escuro (verde/
      ciano/âmbar claros demais) e no CLARO era um degradê de azuis, ou seja, identidade por
      lightness (errado para categoria). Nota honesta: no teste mais duro (`--pairs all`, para
      dispersão/mapa) 5 fatias não passam; para donut o teste correto é o de vizinhos, e a
      identidade nunca fica só na cor (vão de 2px entre fatias + nome, valor e % na legenda).
    - **Arquivos:** `src/lib/finance/category-chart.ts` (monta as fatias no servidor; as 5
      maiores por cor fixa e o resto agregado em "Outras" na cor neutra, a paleta **nunca** é
      ciclada), `components/finance/category-donut-chart.tsx` (recharts: donut, vão da cor do
      card entre fatias, `minAngle` para a menor não desaparecer, tooltip com valor e %,
      `role="img"` com resumo para leitor de tela, animação desligada em reduced-motion),
      `components/finance/category-donut.tsx` (lazy-load com `next/dynamic ssr:false` e
      esqueleto reservando a altura: o recharts só é baixado por quem abre /financas com
      despesa no mês). A lista de barras que já existia virou a **legenda** do donut (mesmo
      marcador de cor, nome, valor e %), e a cor dela agora vem do mesmo `categoryColor()`,
      então da 6ª categoria em diante fica neutra em vez de reciclar azul.
    - **Medido no navegador** (harness temporário, removido depois): 6 fatias renderizadas,
      `fill` resolvendo as CSS vars exatamente na paleta validada, vão de 2px na cor do card,
      altura reservada 192px, zero overflow horizontal a 375px. O miolo foi aberto
      (`innerRadius` 72%, anel de 19px) porque a 375px o total encostava no anel; agora sobram
      18px de cada lado até na casa das dezenas de milhar. **Não pôde ser exercitado aqui:** o
      hover do tooltip (screenshot/hover real indisponíveis nesta sessão), então a função de
      conteúdo ficou defensiva; conferir no app.
  - **Pendências do dono:** (a) validar visualmente no app logado (modal, listas, folhas com
    gesto, transições de rota, números rolando, cores coral/verde, título com gradiente vivo,
    **donut de categorias e o tooltip dele**); (b) assets Lottie da Fase 3 em `public/lottie/`.
- Assets que faltarão do dono: arquivos Lottie escolhidos (onboarding/estados vazios), Fase 3.

### 3.14 Sugestão #32 — CAUSA RAIZ do "app mais largo que a tela" no celular — 2026-07-28
Depuração sistemática (não foi chute; medido no navegador com a estrutura real e o texto real
das sugestões do banco). Build OK.
- **Sintoma:** no celular a página fica mais larga que a tela e precisa arrastar para o lado
  quando há texto longo (relato do dono citando Dashboard e Sugestões).
- **CAUSA RAIZ:** `<main className="flex-1">` no `(app)/layout.tsx` **sem `min-w-0`**. Item flex
  nasce com `min-width: auto`, ou seja, NÃO encolhe abaixo do conteúdo mínimo. Bastava um texto
  longo em QUALQUER lugar para esticar o main inteiro e, com ele, a página toda.
  Medido a 375px: documento com **909px** de largura (534px de overflow) e **71 elementos**
  ultrapassando a tela, incluindo o `<p>Boa tarde, Pedro</p>` com 877px (prova de que não era o
  texto que estourava, era o container esticado).
- **Por que as correções anteriores não pegaram isso:** os filhos já tinham `truncate`/`min-w-0`
  (dashboard, tarefas, calendário, senhas). O elo quebrado estava um nível ACIMA de tudo, no
  `main`. Também explica o histórico de "app cortado": com o `overflow-x: clip` da raiz, o mesmo
  defeito aparece como conteúdo cortado em vez de arrastável.
- **Correção (2 camadas):**
  1. `(app)/layout.tsx`: `<main className="min-w-0 flex-1">` (a raiz do problema).
  2. `suggestions-view.tsx` e `admin-suggestions-view.tsx`: `break-words` na descrição. Sem isso,
     texto sem espaços (link colado) ficava **cortado** (`scrollWidth > clientWidth`), medido.
- **Verificação:** overflow 534px -> **0**, elementos estourando 71 -> **0**, largura do main
  909px -> **375px** (exata), link não mais cortado. Repetido a **320px**: overflow 0.
- **Conferido e NÃO alterado:** os demais `flex-1` do app são botões/inputs ou já têm `min-w-0`;
  a célula do calendário é protegida pelo `truncate` (overflow hidden zera o min-content). Não
  apliquei a "rede de segurança global" de quebra de texto que eu havia proposto antes de
  investigar: com a causa raiz corrigida ela seria mudança ampla de comportamento sem
  necessidade.
- **Sugestão #31** (bug do modal de importar): **já estava corrigida** no commit `4d4682f`
  (Onda 9, modal via portal). Nada a fazer no código; falta só marcar como "feito" em
  `/admin/sugestoes`.

### 3.15 Onda 14: calendário, card de contas e revisão do extrato — 2026-07-28
Três pedidos do dono com referências visuais (calendário nativo do Android e app Pierre).
Fluxo completo: brainstorming -> spec -> plano -> execução em 5 tarefas, cada uma com
`npm run build` e medição no navegador. Spec em
`docs/superpowers/specs/2026-07-28-calendario-contas-import-design.md`, plano em
`docs/superpowers/plans/2026-07-28-onda14-calendario-contas-import.md`. **Sem migração.**

- **Calendário** (`calendar-view.tsx`): cabeçalho com o ano pequeno e o mês em tipo grande;
  grade sem vão entre células, com divisórias, células de 76px (celular) e 116px (desktop),
  número do dia maior, fim de semana apagado e hoje em círculo sólido. **Decisão do dono:**
  eventos continuam nas células; como em 375px sete colunas com texto são ilegíveis, no celular
  viram pontinhos coloridos (igual à referência) e no desktop seguem escritos.
  *Cuidado registrado:* o bloco de eventos do desktop é `block`, não `flex`. Como flex, cada
  evento com `truncate` não encolhia e colapsava a grade para 17px por célula com 42px de
  overflow (mesmo mecanismo do bug #32). Em block: 79px por célula e overflow 0.
- **Finanças** (`accounts-summary.tsx` novo; `bank-manager.tsx` REMOVIDO): saíram os 4 cartões
  de indicador. No topo entra o card de contas: ícone do banco de maior saldo, soma de todas as
  contas e "N contas conectadas"; ao abrir, lista as contas (com criar e excluir, que vieram do
  card "Contas") e mostra Entradas, Despesas e Faturas do mês, destino combinado dos números
  removidos. O `CardManager` passou a ocupar a linha inteira. A 320px os indicadores viram
  coluna única, porque em 3 colunas o valor era cortado.
- **Revisão do extrato** (`select-menu.tsx` e `category-select.tsx` novos; `import-modal.tsx`):
  seletor próprio no lugar do `<select>` nativo, com painel via portal (z-110, acima do modal),
  busca acima de 8 opções, Esc/clique fora e abertura para cima quando não cabe embaixo.
  Categoria pode ser criada (já aplicada na linha) e renomeada ali mesmo. Tipo virou chip
  Despesa/Receita. **Categoria não tem cor no banco** (`categoryInput = { name, icon, kind }`):
  o self-review do plano pegou isso antes de codar, porque o Zod descartaria o campo em
  silêncio; um seletor de cor exigiria migração e ficou fora.
- **Nota de ambiente:** o navegador headless desta sessão não calcula layout de nós criados por
  portal em telas estreitas (mesmo ambiente onde screenshot e hover falham). O posicionamento do
  painel foi validado por clone do nó, que renderiza em 220px, abaixo do botão e dentro da tela;
  no desktop a medição direta funcionou normalmente.
- **Pendente de validação do dono:** conferir no app logado o calendário (celular e desktop), o
  card de contas e o fluxo completo de importar extrato (subir arquivo -> revisar -> criar e
  renomear categoria).

### 3.16 Onda 15: ícones no lugar dos emojis e logos de banco — 2026-07-28
Pedido do dono: tirar a "cara de IA" trocando emoji por um sistema de ícones, e as contas
mostrarem a logo do banco. Spec em `docs/superpowers/specs/2026-07-28-icones-e-logos-design.md`.
**Sem migração.**
- **Pesquisa:** `lucide-react` (já instalado) segue como biblioteca; é a escolha padrão em 2026.
  Para as logos, escolhido **@edusites/bancos-brasil (MIT)**; descartados `react-br-bank-icons` e
  `@arcanishq/react-bank-icons` (GPL-3.0, contaminaria o app) e `Tgentil/Bancos-em-SVG` (sem
  licença aberta).
- **Logos:** `scripts/gen-banks.mjs` gera `public/banks/<slug>.svg` (símbolo sobre a cor da
  marca) e `src/lib/finance/banks.ts` (slug, nome, cor). 28 instituições. Ficam em `public/` de
  propósito: 96 KB em arquivos estáticos que o navegador baixa sob demanda, contra 95 KB que os
  vetores pesariam no bundle. O pacote é só devDependency, para regerar.
- **Arquitetura sem migração:** a coluna `icon` aceita três formatos e o `EntityIcon`
  (`components/ui/entity-icon.tsx`, sem "use client" para servir Server e Client Components)
  decide: `bank:nubank` -> logo, `home` -> ícone do catálogo, `🏠` -> emoji legado. O que já
  estava salvo continua aparecendo; nada foi convertido no banco.
- **Seletor:** `components/ui/icon-picker.tsx` com aba **Bancos** (grade de logos, só no
  cadastro de conta) e aba **Ícones** (catálogo por tema, com busca). Catálogo em
  `src/lib/icons/catalog.ts`, com ~50 ícones importados um a um para não trazer os 1.500 do
  lucide no bundle.
- **Cuidado registrado:** em vários pontos o ícone era concatenado em string
  (`${cat.icon} ${cat.name}`, `<option>` nativos), o que exibiria "landmark Inter" depois da
  troca. Nesses lugares ficou só o nome; onde havia espaço o ícone virou componente ao lado.
- **Defaults atualizados:** as 12 categorias padrão (`lib/finance/defaults.ts`) e os defaults do
  Zod (`lib/validation/finance.ts`) agora nascem com nome de ícone, não emoji.
- **README:** seção creditando a origem das logos e registrando que **as marcas pertencem aos
  respectivos bancos** (uso nominativo, sem vínculo).
- **Pendente de validação do dono:** conferir no app o cadastro de conta com a galeria de
  bancos, o seletor de categorias e assinaturas, e as telas onde o ícone aparece (extrato,
  transações, donut, planejamento).

### 3.17 Onda 16: integração bancária automática via Pluggy (Open Finance) — 2026-07-29
As movimentações do banco entram sozinhas e ao dono resta só categorizar. Fases 0 a 5 feitas;
Fase 6 (cartão de crédito) pendente. **Migrações 0015, 0016 e 0017 JÁ RODADAS pelo dono.**

- **Contratos confirmados no SDK instalado, não na doc web** (pluggy-sdk 0.90.0), e três
  divergências apareceram: `createConnectToken(itemId?, options?)` e
  `createWebhook(event, url, headers?)` são POSICIONAIS (a doc sugeria objeto único), e
  `fetchTransactions` está deprecated (o certo é `fetchAllTransactions`).
- **Sinal do valor:** a doc não garante, e na prática a Pluggy manda **negativo** para débito.
  Por isso `mapearValor()` deriva a direção do campo `type` (DEBIT/CREDIT) e aplica `Math.abs`,
  igual ao import de OFX. Se dependesse do sinal, os lançamentos entrariam invertidos.
- **Arquivos:** `lib/pluggy/{client,sync}.ts`, `lib/actions/pluggy.ts`, `lib/data/pluggy.ts`,
  `app/api/pluggy/connect-token/route.ts`, `app/api/webhooks/pluggy/route.ts`,
  `app/api/cron/pluggy-sync/route.ts`, `components/finance/{connect-bank,pluggy-connections,
  categorization-queue}.tsx`, `supabase/pgcron_pluggy.sql`.
- **Dois bugs encontrados e corrigidos durante o teste real:**
  1. *Widget girava para sempre.* A CSP da Onda 10 barrava o iframe de `connect.pluggy.ai` e as
     chamadas a `api.pluggy.ai`. Liberados só esses dois domínios, e só em `frame-src` e
     `connect-src`; `script-src` segue sem terceiros.
  2. *Conexão criada sem contas.* O widget chama `onSuccess` quando o login dá certo, mas o item
     ainda está em `UPDATING` e `fetchAccounts` volta vazio. Agora há polling curto (25s) e a
     vinculação é idempotente, então o botão Sincronizar conserta conexão incompleta.
  3. *Erro 42P10 no upsert.* Os índices de dedupe eram PARCIAIS e o Postgres não os infere no
     ON CONFLICT. Migração 0017 troca por índices únicos totais: como dois NULL não são iguais,
     contas manuais e transações digitadas seguem livres.
- **Revisão de segurança (Fase 5), com evidência:**
  - nenhum `NEXT_PUBLIC_PLUGGY` no código nem no `.env.local`; `lib/pluggy/client.ts` tem
    `server-only`; os valores dos 3 segredos não aparecem em `.next/static`;
  - nenhuma credencial bancária no app (o widget da Pluggy recebe a senha; o app só guarda o
    `itemId`); a API Key é gerenciada pelo próprio SDK e nunca é exposta;
  - connect-token exige sessão e tem rate limit por usuário; `savePluggyItem` recusa item cujo
    `clientUserId` não seja o usuário da sessão;
  - webhook: 401 sem segredo e com segredo errado, 200 em 0,018s com o correto (limite é 5s),
    `itemId` forjado é ignorado; o dono vem do nosso banco, nunca do corpo;
  - **RLS testado com a chave pública**: leitura de `pluggy_items`, `transactions`, `banks` e
    `categories` sem sessão volta 0 linhas e o insert anônimo é negado com 401;
  - dedupe idempotente confirmado: depois de rodar o cron sobre as mesmas transações, o banco
    seguia com a mesma contagem e nenhum `external_id` repetido.
- **Estado do sandbox:** 1 conexão (Pluggy Bank), 1 conta corrente vinculada, transações
  importadas e fila de categorização funcionando. Há 1 conta CREDIT esperando a Fase 6, e o
  extrato já traz "PAGAMENTO FATURA CARTAO VISA", que é justamente o caso de contagem em dobro
  a tratar lá.
- **Pendente do dono:** validar a fila no app; depois do deploy, conferir a primeira entrega
  real do webhook; e a migração para produção da Pluggy (plano pago e due diligence).

### 3.18 Onda 17: login com Google, ordem de tarefas por filtro e centralização das abas — 2026-07-29
Três sugestões novas do dono (chegaram por chat: a tabela `suggestions` estava inacessível na
sessão, o classificador do harness ficou intermitente). Spec em
`docs/superpowers/specs/2026-07-29-onda17-login-google-ordem-tarefas-centralizacao-design.md`,
plano em `docs/superpowers/plans/2026-07-29-onda17-google-ordem-centralizacao.md`.
**Sem migração.**

- **Centralização das abas:** existia só em /financas (`mx-auto max-w-7xl`); as outras páginas
  tinham largura máxima SEM `mx-auto` e encostavam na esquerda. Agora a coluna do app é definida
  uma vez no `(app)/layout.tsx` (`mx-auto w-full max-w-7xl`), cada rota centraliza sua largura de
  leitura com `mx-auto` no wrapper externo, e /financas abriu mão da largura própria (virou papel
  do layout, resultado visual idêntico). Efeito colateral bem-vindo: o calendário, que não tinha
  teto de largura, passou a respeitar a coluna. Não se tocou nos `min-w-0 flex-1` do `<main>`
  (correção da #32).
- **Ordem de tarefas com filtro:** o bloqueio era explícito (`canReorder = filter === "all" &&
  catFilter === "all"`). Como `tasks.position` é ordem GLOBAL por usuário, a solução não precisou
  de migração nem de mudança na Server Action: a função pura `reorderWithinFilter`
  (`src/lib/tasks/reorder.ts`) permuta apenas os slots que os itens visíveis já ocupavam, deixando
  os escondidos parados, e valida que nenhum id se perdeu antes de deixar salvar. A alça passou a
  aparecer com qualquer filtro, inclusive o de status.
- **Login com Google:** provider do Supabase Auth, separado do Google Calendário (que segue com
  OAuth próprio e tokens em `google_accounts`). Peças: `components/auth/google-button.tsx`
  (client, `signInWithOAuth`), seção "Conta Google" no /perfil
  (`components/profile/google-identity.tsx`, `linkIdentity`/`unlinkIdentity`),
  `lib/auth/ensure-profile.ts` no callback e `lib/auth/webview.ts`.
  - *Decisão que evita perder dados:* vincular a identidade no /perfil antes de usar o botão
    garante o MESMO `user_id`. Login Google criando usuário novo abriria o app vazio.
  - *Cuidado com a CSP:* o botão tem que ser navegação do cliente, NUNCA Server Action com
    redirect, porque `form-action 'self'` faz o Chrome barrar a cadeia de redirect para
    accounts.google.com depois de um submit de formulário.
  - *Avatar:* o Google manda a URL do googleusercontent.com, que a CSP (`img-src`) barraria. O
    `ensureProfile` descarta avatar de fora do nosso Storage e preenche o nome a partir de
    `full_name`/`name` (o gatilho `handle_new_user` só conhece `display_name`).
  - *APK Android:* o Google recusa OAuth em WebView, então o botão é escondido lá, decidido no
    servidor pelo user-agent. `capacitor.config.ts` ganhou `appendUserAgent: "ZeniteApp"` (sinal
    determinístico, válido do próximo APK em diante) e o detector também cobre o `; wv)` do APK
    já instalado.
  - *Interruptor:* o botão e a seção só aparecem com `NEXT_PUBLIC_GOOGLE_LOGIN_ON=1`, para o
    código poder subir antes da configuração.
- **NÃO VERIFICADO nesta sessão:** `npm run build`, medição no navegador e os commits. O
  classificador de segurança do harness ficou indisponível e bloqueou o Bash. O código está na
  árvore de trabalho; ao retomar, rodar o build, conferir no navegador (coluna centralizada a
  1280px, alça de arrastar com filtro ativo) e só então commitar.
- **Pendente do dono:** (a) Google Cloud, adicionar o redirect
  `https://qlqewlrzjlbwrybwrimt.supabase.co/auth/v1/callback` no cliente válido; (b) Supabase,
  Authentication, ligar o provider Google com Client ID e Secret, ligar **Manual linking** e
  conferir a allowlist de Redirect URLs; (c) setar `NEXT_PUBLIC_GOOGLE_LOGIN_ON=1` na Vercel e no
  `.env.local`; (d) testar na ordem: entrar por senha, vincular no /perfil, sair, entrar com
  Google e confirmar que os dados aparecem (prova do mesmo `user_id`); (e) marcar as três
  sugestões como feito em /admin/sugestoes.

### 3.19 Onda 18: redesign visual clean (COMPLETA, branch `feat/onda18-redesign`) — 2026-08-03
Redesign visual monocromático em 16 tasks (6 fases, A a F), especificado em
`docs/superpowers/specs/2026-08-03-onda18-redesign-visual-clean-design.md`, plano em
`docs/superpowers/plans/2026-08-03-onda18-redesign-visual-clean.md`, cada task com brief e
relatório próprios em `.superpowers/sdd/task-*-brief.md`/`task-*-report.md`. Executada por SDD,
uma task por commit, todas com `npm run build` limpo. **Ainda não mesclada na `main`, sem
push.** Uma migração (Task 15), já rodada pelo dono.

**Fase A — fundação de tokens (Tasks 1 e 2):** escala de superfícies nova nos dois temas:
`--background` virou a moldura (fundo atrás de tudo), `--panel` é o novo nível intermediário
(fundo do `AppFrame`), `--card`/`--secondary`/`--accent` recalibrados, `--subtle-foreground`
novo (texto terciário, mais apagado que `--muted-foreground`). `--radius` subiu de 0.625rem
para 0.75rem. `--primary` no tema claro mudou de `#3b82f6` para `#2563eb` (mais contraste sobre
o `--background` novo, mais claro). `--accent` deixou de ser azul de marca e virou cinza
neutro (passou a significar só "estado ativo/selecionado", não destaque). `--chart-1` a
`--chart-5` (paleta categórica validada para daltonismo) **não mudaram**. Grão, gradiente de
texto (`.text-gradient`), halo e deslocamento no hover saíram do app inteiro e ficaram só nas
telas de auth, que ganharam `src/app/(auth)/layout.tsx` próprio para herdar o grão que saiu do
root `layout.tsx`. Scrollbar de 10px azul virou 6px neutra. Anel de foco virou 2px com
afastamento (`outline-offset-2`), no lugar do halo antigo. Commits `120609e` (tokens/raio/
fontes) e `7dea693` (varredura de regressão: usos que dependiam do azul do `--accent` antigo ou
de hex literal, e remoção de `text-gradient` de dentro do app).

**Fase B — shell (Tasks 3 e 4):** `AppFrame` novo (`src/components/ui/app-frame.tsx`): no
desktop o conteúdo passou a viver num painel arredondado que flutua sobre o fundo com margem e
rola por dentro (o cabeçalho fica sempre visível); no celular a estrutura **não mudou** (a
regra global da onda era não mexer no shell mobile, só na pele). Sidebar perdeu a borda e o
blur (mesma cor da moldura, separada por vão em vez de linha) e o item ativo virou preenchimento
cinza neutro em vez de azul. Commits `585de3b` (AppFrame + layout), `f0eb439` (fix de padding
interno do painel, achado ao conferir o alinhamento com o cabeçalho) e `88824f9` (sidebar).

**Fase C — biblioteca de primitivos (Tasks 5 a 9):** nove componentes novos em
`src/components/ui/`, nenhum com consumidor além dos que a Fase D liga: `money.tsx` (numeral
tabular, sinal e cor semântica), `category-chip.tsx` (marcador de cor + nome, sem fundo),
`meter.tsx` (barra de progresso de 4px com rótulos, trava em 100% mesmo passando do limite,
componente central da onda: serve orçamento de categoria e limite de cartão), `brand-avatar.tsx`
+ `src/lib/finance/brands.ts` (círculo com logo de marca reconhecida por palavra-chave na
descrição da transação, ou inicial como fallback; **o mapa nasce vazio de propósito**, ver
pendência na seção 4), `segmented.tsx` (abas em pill navegadas por URL), `search-input.tsx`
(campo de busca pill), variantes `pill`/`chip` no `Button` existente, `panel-header.tsx` (linha
de topo do painel: contexto + abas + ações, com `PanelContext` para o chip de contexto) e
`data-table.tsx` (`DataTable`/`DataTableHead`/`DataTableRow`, densidade 54px, separação por
hairline, hover na linha inteira). Commits `aa3fcd5` (Money/CategoryChip), `e3e2d50` (Meter),
`b94339e` (BrandAvatar/brands.ts), `b65a405` (Segmented/SearchInput/Button) e `139137a`
(PanelHeader/DataTable).

**Fase D — piloto em Finanças (Tasks 10 a 14):** única tela migrada para os componentes novos
nesta onda.
- **Abas por URL** (`?aba=`, valores `visao`/`transacoes`/`cartoes`/`agendadas`/`recorrentes`):
  o scroll longo de sete seções empilhadas virou `PanelHeader` (contexto do mês + `Segmented` +
  botão de importar) com conteúdo trocando por aba, sem inventar seções que a referência tinha
  e o Zênite não tem (Categorias e Contas são modal, não tela). Commits `36d91f7` (abas) e
  `abc1ffb` (fix: uma seção de transações vazava para fora da própria aba).
- **Contas e cartões separados no rail:** `AccountsCard` (só contas bancárias, sem cartão) e
  `CardsCard` (cartão com `Meter` de limite) substituem a lista única antiga. Commit `7efeb01`.
- **Legenda do donut com `Meter`:** cada linha da legenda de "Despesas por categoria" passou a
  responder duas perguntas em contextos separados: a fatia do donut diz participação no gasto,
  e uma barra `Meter` nova diz consumo do limite da categoria (antes a legenda tinha nome, valor,
  % e uma barra de participação redundante com a própria fatia). `CategorySlice` ganhou
  `limit: number | null` (a fatia "Outras" sempre `null`, porque somar limites de categorias
  diferentes não significa nada). Enquanto o limite real não existia (antes da Task 15), toda
  categoria mostrava "Sem limite definido". Novo `src/components/finance/category-legend.tsx`.
  Commit `407ed38`.
- **Gráfico de saídas por mês:** não existia série mensal no projeto (só o donut); nova
  `getMonthlyExpenseSeries()` em `src/lib/data/finance.ts` (9 meses, exclui transferência e
  pagamento de fatura pela mesma regra do donut) e `MonthlyExpenseChart` (barras CSS puras, sem
  recharts, sem eixo nem grade; o mês atual ganha um bloco de fundo em vez de mudar de cor,
  porque cor ali significaria categoria). Commit `6315066`.
- **Tabela de transações:** a lista (compacta e o modal "Ver todas") trocou o card manuscrito
  por `DataTable`/`DataTableRow`, com `BrandAvatar`, `CategoryChip` (cor fixa neutra, o modelo
  não tem cor própria por categoria fora da posição do donut) e `Money`. Filtro, busca, editar/
  excluir e os modais de criar/editar **não mudaram**, só a apresentação da linha. `DataTable`
  ganhou `forwardRef` (fora do escopo literal, mas necessário para o `useAnimatedList()` animar
  entrada/saída de linha). `AccountsSummary` saiu da aba "Visão geral" e foi para "Cartões" (não
  foi apagado: é a única porta de criação/exclusão de conta do app); os indicadores
  "Entradas/Despesas/Faturas" que moravam no painel expansível dele foram junto (ver pendência
  na seção 4). `SearchInput` (Fase C) **ficou sem uso**: não existe busca textual em transações
  hoje, só filtro por tipo, e criar uma seria funcionalidade nova fora do escopo da task (ver
  pendência na seção 4). Commit `09f322a`.

**Fase E — orçamento por categoria (Task 15, única com funcionalidade nova):** limite mensal por
categoria. Migração `supabase/migrations/20260701000018_category_monthly_limit.sql`
(`categories.monthly_limit numeric(12,2)`, nula por padrão) **JÁ RODADA pelo dono** (commit
`aa6a4b1`, antes do resto da task). Campo "Limite mensal" no formulário de categoria
(`category-manager.tsx`, visível só para categoria de despesa, criação e edição inline),
validado em `categoryInput` (Zod, `src/lib/validation/finance.ts`) e persistido pela
`createCategory`/`updateCategory` já existentes (o brief supunha `FormData` cru; o padrão real é
objeto plano + Zod). `Category` (`src/types/finance.ts`) ganhou `monthly_limit: number | null`.
A legenda da Fase D (`byCat` em `financas/page.tsx`) passou a usar `cat?.monthly_limit ?? null`
em vez do `null` fixo, então a barra da legenda mostra o limite de verdade. Commit `53718ba`.

**Fase F — fechamento (Task 16, esta sessão):** varreduras de `rg "—|–" src` (zero ocorrência
em string visível ao usuário; os únicos travessões do código são comentários internos) e de
`rg "font-num|Plus_Jakarta|text-gradient" "src/app/(app)" src/components` (zero ocorrência;
`text-gradient` só remanesce nas 4 telas de `(auth)`, como esperado); `npm run build` limpo,
sem erro nem aviso novo; consolidação desta entrada do HANDOFF. **Não foi possível fazer a
conferência visual manual** (Step 4 do brief): o app exige login no Supabase e esta sessão não
tem credenciais; fica registrada como pendência do dono na seção 4, com destaque, porque a onda
mudou a cor/raio/fonte de toda tela e nenhuma foi vista por olho humano ainda.

**Fora de escopo desta onda (adiado de propósito):** barra de comando (não fazia parte do
plano), migração visual das telas fora de Finanças (Dashboard, Calendário, Tarefas, Senhas,
Sugestões, Perfil, Admin, que herdaram os tokens novos mas não os componentes) e mudança de
estrutura do `AppFrame` no mobile (só telas de desktop ganharam o painel flutuante; a regra
global do plano proibia mexer no shell do celular nesta onda).

### 3.20 Revisão final da branch `feat/onda18-redesign` (2026-08-03) — 8 correções, um commit cada
Uma revisão da branch inteira (não por task) achou 8 problemas que atravessavam mais de uma
task da Onda 18. Todos corrigidos, um commit por bloco, `npm run build` limpo ao final. Relatório
completo com as decisões e os números de contraste em `.superpowers/sdd/final-fix-report.md`
(fora do git: `.superpowers/` está no `.gitignore`).

1. **`Reveal` parado no desktop** (`src/components/effects/reveal.tsx`, commit `7c245f6`): o
   `scroller` padrão do GSAP ScrollTrigger é a `window`, mas a Onda 18 tornou a `window` não
   rolável no desktop (`md:overflow-hidden` no layout + scroll dentro do `AppFrame`). O trigger
   nunca disparava e todo `<Reveal>` abaixo da dobra ficava `opacity:0` para sempre no desktop
   (29 ocorrências em 8 rotas, 11 só em Finanças). Trocado por `IntersectionObserver` com
   `root: null` (respeita o recorte de qualquer ancestral com overflow, funciona nos dois
   layouts). Removida a dependência de `@gsap/react`/`ScrollTrigger` neste arquivo; a animação
   continua GSAP puro. Mantém animação única e `prefers-reduced-motion`.
2. **Cabeçalho do painel sumia ao rolar** (`src/components/ui/panel-header.tsx` +
   `app-frame.tsx`, commit `aff65a8`): o slot `header` do `AppFrame` (fora da área de scroll)
   nunca teve consumidor. `PanelHeader` passou a se fixar sozinho (`md:sticky md:top-0 md:z-10
   md:bg-panel`) em vez de depender do slot. Prop `header` do `AppFrame` removida por ficar sem
   nenhum uso.
3. **Logo de banco descartado** (`accounts-card.tsx` + `cards-card.tsx`, commit `bc590f0`):
   `AccountsCard` usava `BrandAvatar` (mapa vazio de propósito) em vez do `EntityIcon`/
   `bank.icon` que o `AccountsSummary` já usa corretamente (28 bancos reais em
   `lib/finance/banks.ts`); mesma conta tinha logo numa aba e inicial cinza na outra. Trocado
   para `EntityIcon`. `CreditCard` não tem campo de ícone, só `color` (escolhida no
   `CardManager`); criado `CardAvatar` local em `cards-card.tsx` que usa essa cor real em vez do
   tom cinza calculado por hash do `BrandAvatar`.
4. **`MonthNav` torto no chip de contexto** (`month-nav.tsx` + `panel-header.tsx`, commit
   `57fbd90`): removido o `mt-3` (sobrava de quando ficava embaixo do `<h1>`, hoje é filho único
   do `PanelContext`); hover dos botões trocado de `hover:bg-accent` (idêntico ao fundo da
   pílula, sem efeito nenhum) para `hover:bg-secondary`; `PanelContext` trocado de `<span>` para
   `<div>` (tinha um `<div>` aninhado dentro, HTML inválido).
5. **Contraste das barras do gráfico de saídas** (`monthly-expense-chart.tsx`, commit
   `3e13505`): barras não correntes eram `bg-secondary` sobre `bg-card` (1,10:1 nos dois temas,
   graves porque é o único canal que carrega o valor). `bg-muted-foreground/40`/`/50` (sugestão
   inicial) **não chegam** a 3:1 por cálculo de luminância WCAG; usado `/70`, que dá ~3,58:1
   claro e ~4,08:1 escuro.
6. **Tema claro colapsava no mobile** (`src/app/globals.css`, `:root`, commit `eb36953`):
   `--muted` (`#eceff3`) e `--accent` (`#e7eaf0`) ficavam quase idênticos a `--background`
   (`#eef0f4`) — diferença de 2/1/1 e 7/6/4 em RGB. No desktop não aparecia porque tudo vive
   sobre `--panel`; no mobile (sem `md:bg-panel`) o fundo é `--background` puro e a trilha das
   abas, a pílula ativa e o chip de contexto quase somem. Escurecidos `--muted` → `#e0e3ea` e
   `--accent` → `#d6dae3` (em vez de clarear `--background`, que também alimenta `--sidebar` e
   encolheria a diferença já validada com `--panel` no desktop). `--panel`, `--card` e o tema
   escuro não foram tocados.
7. **Card dentro de card em Transações** (`transactions-section.tsx`, commit `96f4894`): o
   `DataTable` novo (`bg-card` sólido) ficava aninhado dentro do card antigo da seção (`glass
   card-glow rounded-2xl border p-5`). Resolvido com `className="bg-transparent"` na instância
   que vive dentro do card da seção (o `cn()`/`tailwind-merge` do projeto resolve o conflito
   com o `bg-card` padrão do `DataTable`); a instância do modal "Ver todas" não mudou (o `Modal`
   usa `bg-popover`, não é duplicação ali). Não migrou nenhuma outra seção de Finanças.
8. **`Money` e limites de dinheiro** (`money.tsx` + `lib/validation/finance.ts`, commit
   `b19ac8c`): `Money` com `colorize` pintava valor zero de verde (condição era só `value < 0`);
   agora zero fica neutro. `monthly_limit` e `credit_limit` (Zod) ganharam `.max(9999999999.99)`
   (teto do `numeric(12,2)` da coluna), evitando erro cru do Postgres num toast.

**Pendências/observações desta revisão (ver relatório completo para os números):** o contraste
das iniciais do `CardAvatar` (item 3) foi resolvido em `b228e7c`, escolhendo texto claro ou
escuro pela luminância da cor do cartão (as 8 cores de `CARD_COLORS` agora passam de 3:1);
a mudança de `--muted`/`--accent` (item 6) é global ao tema claro, não só Finanças, então
vale um relance no resto do app.

### 3.21 Correção pós-merge: prop de função cruzando a fronteira servidor/cliente — 2026-08-03
Primeiro `npm run dev` depois do merge quebrou `/financas` com "Functions cannot be passed
directly to Client Components". Causa raiz: `Segmented` é `"use client"` e recebia
`hrefFor: (value: string) => string` de `FinancasPage`, que é Server Component. Função não é
serializável e não atravessa a fronteira. **O `npm run build` não pega isso**: é erro de
renderização, não de tipo, e foi a primeira vez que a tela rodou de verdade.

Correção: `Segmented` passou a receber cada item com o `href` já pronto
(`{ value, label, href }[]`), montado no servidor a partir do `TAB_ITEMS`. O comentário do
componente registra o porquê, para a prop de função não voltar. Varredura confirmou que
`Segmented` era o único primitivo novo com prop de função; `modal`, `select-menu` e
`icon-picker` também têm callback, mas são pré-existentes e recebem de pais client, o que é
válido.

**Não corrigido, porque não é da onda:** o console error "Encountered a script tag while
rendering React component" vem do `next-themes` 0.4.6, que injeta um `<script>` para aplicar
o tema antes da primeira pintura. `theme-provider.tsx` tem um único commit no histórico (o
"first commit") e a onda não encostou nele. É aviso, não falha.

### 3.22 Onda 19: carteira de cartões com identidade e ciclo de fatura real
(branch `feat/onda19-carteira-cartoes`) — 2026-08-05
Carteira de cartões nova, com arte por emissor e fatura calculada pelo ciclo real (antes,
`closing_day`/`due_day` eram texto solto na tela e nenhuma conta os usava). 14 tasks, cada
uma com brief e relatório próprios em `.superpowers/sdd/task-*-brief.md`/`task-*-report.md`,
`npm run build` limpo em todas. Nenhuma dependência nova: `motion` e `lucide-react` já
estavam no projeto (Task 14 conferiu `git diff main --stat -- package.json` vazio).

- **Dados:** migração `supabase/migrations/20260701000019_card_identity.sql`, colunas
  `network`/`holder`/`last4`/`tier` em `credit_cards`, todas opcionais e com `check` (network
  restrito a `visa`/`mastercard`/`elo`/`amex`/`hipercard`; `last4` só 4 dígitos; tier restrito
  a `standard`/`gold`/`platinum`/`black`). **Já rodada pelo dono.** Nunca guardamos número
  completo, CVV ou validade.
- **Biblioteca de emissores:** o gerador de logos (`scripts/gen-banks.mjs`) foi de 28 para 41
  bancos, acrescentando Cora, InfinitePay, Wise, PayPal, Stripe, Revolut, Efí, Ton, Iugu,
  Asaas, NG Cash, Avenue e Nomad. `src/lib/finance/banks-extra.ts` cobre emissor fora do
  pacote gerado; `src/lib/finance/issuers.ts` une as duas listas num só lookup. **Dez das
  treze cores novas são estimativa, não fonte oficial** (as de menor confiança: NG Cash, Ton
  e Iugu); corrigir é trocar o hex em `gen-banks.mjs` e rodar o gerador de novo.
- **Ciclo de fatura:** `src/lib/finance/billing-cycle.ts` (funções puras: `cycleWindow`,
  `bestPurchaseDay`, `dueDate`). `fatura_mes` (`src/lib/data/finance.ts`) passou a somar só as
  transações dentro da janela do ciclo em vez do `opening_invoice` inteiro; `opening_invoice`
  fica fora da fatura do mês quando há ciclo definido, mas continua entrando no
  `utilizado_total` (limite consumido). Isso muda os valores que já apareciam no Dashboard e
  no rail para qualquer cartão com `closing_day`/`due_day` preenchidos (ver pendência na
  seção 4).
- **Arte e carteira:** `card-art.tsx` (arte composta a partir do emissor, selo sem filtro de
  cor, tom pela variante do cartão) e `card-wallet.tsx` (leque vertical, grade e cartão
  aberto, animados com `motion`/`layoutId`), mais o hook `use-outside-click.ts`. **Bandeira
  ainda sai como rótulo de texto**: os 5 SVGs de `public/networks/` (visa/mastercard/elo/
  amex/hipercard) não existem; `NETWORK_SVG` em `card-art.tsx` está vazio de propósito e
  precisa ganhar a entrada quando cada arquivo chegar. **`public/banks/renner.png` também não
  existe**; o cartão Renner cai no fallback de cor até o arquivo chegar.
- **Aba Contas nova**, recebeu o bloco de contas bancárias que antes vivia dentro de Cartões.
- **Detalhe do cartão:** `card-detail.tsx` (fatura, estado derivado, limite, três datas),
  `card-invoice-rows.tsx` (movimentações com categoria editável na própria linha),
  `card-installments.tsx` (parcelamentos com título editável), `card-forecast.tsx` (projeção
  de seis ciclos), `card-detail-actions.tsx` (editar e excluir o cartão). **Renomear
  parcelamento e trocar categoria de movimentação nunca foram testados contra dados reais**
  (só build e leitura de código).
- **Rail da Visão geral** ganhou miniatura do cartão com link para a aba Cartões.
- **Achados de memória (explicam decisões do código, não são bugs abertos):** o app ficou
  sem nenhum caminho para criar, editar ou excluir cartão entre as Tasks 6 e 12, porque a
  carteira substituiu a listagem antiga e ninguém herdou essas ações; corrigido na Task 12
  (`card-detail-actions.tsx`). A carteira indexava o mapa de bancos por id de **cartão** em
  vez de id de **banco**, o que fazia o selo do emissor sair errado; corrigido na Task 13.
- **Fechamento (Task 14, esta sessão):** varredura `rg "—|–" src` sem ocorrência em texto
  visível ao usuário (as poucas ocorrências restantes são comentários de código, aceitável
  pelo brief); `git diff main --stat -- package.json package-lock.json` vazio; `npm run
  build` limpo, sem erro nem aviso novo; consolidação desta entrada. **Não foi possível
  fazer a conferência visual manual** (Step 4 do brief): o app exige login no Supabase e
  esta sessão não tem credenciais; fica registrada como pendência do dono na seção 4, com
  destaque.
- **Fora de escopo desta onda:** os 5 SVGs de bandeira e o `renner.png` (assets do dono), e a
  correção das cores estimadas de emissor (depende de fonte oficial de cada marca).

### 3.23 Onda 20: pagamento de fatura ganha categoria e vira despesa nos totais
(mesma branch `feat/onda19-carteira-cartoes`) — 2026-08-06
Duas tasks de código + esta de fechamento. Spec e plano em `docs/superpowers/specs/` e
`docs/superpowers/plans/` (`2026-08-06-*`), brief/relatório de cada task em
`.superpowers/sdd/task-*-brief.md`/`task-*-report.md`. Sem migração de banco.

- **Task 1 (commit `f7e581d`):** o campo Categoria, no formulário de lançamento
  (`src/components/finance/transactions-section.tsx`), deixou de ficar escondido quando o
  lançamento é "Pagamento de fatura" (`isCardPayment`); só transferência continua sem
  categoria, de propósito (não faz sentido categorizar dinheiro que só muda de lugar).
- **Task 2 (commit `87bc809`):** pagamento de fatura passou a contar como despesa em três
  agregados, todos precisavam mudar juntos para a tela não mostrar números que discordam
  entre si: o donut de categorias (`byCat` em `src/app/(app)/financas/page.tsx`), o
  `totals.expense` e a série de saídas por mês `getMonthlyExpenseSeries` (ambos em
  `src/lib/data/finance.ts`). Antes os três excluíam `is_card_payment`; agora só excluem
  `is_transfer`.
- **Dupla contagem é decisão consciente do dono, não bug.** Com a mudança, o mesmo gasto passa
  a ser contado duas vezes nesses três agregados: uma vez quando a compra no cartão entra na
  categoria dela (ex.: R$ 200 em "Mercado" no dia da compra), outra vez quando o pagamento da
  fatura inteira entra na categoria escolhida no lançamento do pagamento (ex.: R$ 1.500 de
  fatura paga, categorizados como "Cartão de crédito" ou repartidos como o dono preferir). O
  total de despesas do mês, nesse exemplo, sobe R$ 1.500 mesmo sem gasto novo ter acontecido.
  **O dono viu essa consequência com exemplo numérico antes de pedir a mudança** (é o motivo de
  existir a Onda 20); quem ler isso daqui a seis meses e achar que é bug duplicando valor: não
  é, é o comportamento pedido. Se quiser reverter, é só voltar a excluir `is_card_payment` nos
  três lugares acima (Task 2, commit `87bc809`). **Cuidado ao procurar esses três lugares com
  `rg is_card_payment`: a busca acha um quarto ponto, `getSubscriptions`
  (`src/lib/data/finance.ts`, `.eq("is_card_payment", false)`), que não é um dos três agregados
  e não entra na reversão.** Aquele filtro é o detector de assinatura recorrente (identifica
  cobrança repetida no cartão) e fica como está, de propósito; reverter a Onda 20 mexendo nele
  por engano quebra a detecção de assinaturas.
- **`src/lib/finance/invoice.ts` ficou de fora de propósito.** Lá, pagamento de fatura continua
  abatendo `utilizado_total` (saldo de limite do cartão) e fica fora do total do ciclo/fatura do
  mês (`total`, dentro da janela calculada por `buildCardInvoice`). **Não uniformizar isso com
  os outros três agregados.** Aplicar o pagamento dentro da janela do ciclo foi exatamente o bug
  Critical corrigido na revisão final da Onda 19 (ver 3.22, item 1): fazia a fatura seguinte
  zerar em todo cartão com `closing_day`/`due_day` preenchidos, porque o pagamento da fatura
  anterior "cancelava" a fatura nova dentro da mesma janela. Fatura, limite e disponível de cada
  cartão precisam continuar exatamente iguais depois desta onda; só os três agregados de
  Finanças (donut, `totals.expense`, série de saídas) sobem.
- **Totais de meses passados mudaram e não houve migração do histórico.** Todo lançamento de
  pagamento de fatura já existente no banco não tem categoria (o campo era escondido antes da
  Task 1) e vai aparecer como "Sem categoria" no donut até o dono preencher manualmente, um por
  um. Não houve script de backfill nem foi pedido; decisão do dono.
- **Importação de extrato continua trazendo pagamento sem categoria.** `import-modal.tsx` e o
  parser de OFX ficaram fora do escopo desta onda de propósito; quem importa um pagamento de
  fatura do extrato do banco também vai precisar categorizar manualmente depois.
- **Achado na revisão final: o limite mensal por categoria passa a ser consumido pelo
  pagamento da fatura.** `byCat`, em `src/app/(app)/financas/page.tsx`, carrega
  `limit: cat?.monthly_limit` no mesmo mapa que agora inclui o valor do pagamento de fatura
  categorizado; `category-legend.tsx` usa esse total (compra + pagamento) como valor do
  medidor (`Meter`) contra o limite. Exemplo: categoria "Alimentação" com limite de R$ 800 e
  R$ 600 de compras no mês; se o dono categorizar R$ 500 do pagamento da fatura nessa mesma
  categoria, o medidor passa a mostrar 138% e "R$ 0,00 restante", com apenas R$ 600 de gasto
  real em comida. **Recomendação: não categorizar pagamento de fatura em categoria que tenha
  limite mensal definido**, justamente para não estourar o medidor com um valor que já é
  contado em dobro por decisão consciente (ver bullet acima). É consequência direta de contar
  o pagamento como despesa nos agregados; a alternativa (excluir o pagamento só do cálculo do
  medidor, mantendo nos outros três agregados) foi considerada e descartada, porque reabriria
  a mesma discordância entre agregados que a Task 2 desta onda existe para evitar (medidor
  dizendo uma coisa, donut e `totals.expense` dizendo outra).
- **Fechamento (esta task, commit a seguir):** `rg "—|–" src` sem ocorrência em string visível
  ao usuário; as ocorrências restantes são todas comentário de código em vários arquivos (não
  só `finance.ts`), aceitável pelo brief. `git diff 1c598b4..HEAD --stat` (intervalo dos
  commits desta onda, em vez de comparar com `main`, porque a branch também carrega a Onda 19
  inteira e um diff contra `main` listaria arquivo demais) mostrou só os três arquivos
  esperados: `financas/page.tsx`, `transactions-section.tsx`, `lib/data/finance.ts`. `npm run
  build` limpo, sem erro nem aviso novo. Relatório completo em
  `.superpowers/sdd/task-3-report.md` (fora do git, `.superpowers/` é ignorado).

### 3.24 Onda 21: horário e lembrete na tarefa, e modal de detalhe

Spec `docs/superpowers/specs/2026-08-18-onda21-tarefas-horario-lembrete-detalhe-design.md`,
plano `docs/superpowers/plans/2026-08-18-onda21-tarefas-horario-lembrete-detalhe.md`.
Commits `be493a2`, `66f09b3`, `be71673`, `3f17787`, `4d7e02e`, `ab93b38`, direto na `main`.

**O que mudou**

- A tarefa passou a ter **horário opcional** (`due_time`) e **lembrete** (`reminder_minutes`),
  ambos novos em `tasks` pela migração `20260701000020_task_time_reminder.sql`.
- No modal de criar e editar, o campo de prazo virou Data + Hora lado a lado; a hora fica
  desabilitada enquanto não houver data, e o select de Lembrete só aparece depois da hora
  preenchida, já sugerindo "15 minutos antes". As opções vivem em `TASK_REMINDER_OPTIONS`
  (`src/lib/tasks/constants.ts`), separadas das do calendário de propósito: a tarefa tem
  "Na hora" (0 minuto) e o evento não.
- No card da lista, o título passou de uma linha (`truncate`) para duas (`line-clamp-2`), a
  linha do prazo mostra `20/08/2026 · 14:30` quando há hora, e um sino aparece quando há
  lembrete.
- **Clicar na tarefa abre um modal de detalhe** novo (`src/components/tasks/task-detail-modal.tsx`),
  só leitura: título inteiro sem corte, chips, prazo com hora, lembrete por extenso, descrição
  completa com as quebras de linha, e as ações Concluir/Reabrir, Editar e Excluir no rodapé.
  Ele usa o primitivo `components/ui/modal.tsx`, então já vem com portal, `Esc` e trava de
  scroll. A alça de arrastar, o círculo de concluir e os botões de editar e excluir param a
  propagação, então continuam funcionando sem abrir o detalhe.
- O dashboard mostra a hora ao lado da data na lista de tarefas pendentes.

**A regra, e a consequência que você precisa saber**

Lembrete só existe quando a tarefa tem horário. Foi decisão sua, tomada depois de a alternativa
ser apresentada. A consequência: **saiu o disparo automático das 08:00** que toda tarefa
pendente com prazo no dia recebia, e nenhuma tarefa antiga tem horário, então **elas pararam de
notificar** até você abrir cada uma e definir uma hora. Não houve migração de dados para
"consertar" isso, também por decisão sua.

**Arquivos tocados:** `supabase/migrations/20260701000020_task_time_reminder.sql` (novo),
`src/components/tasks/task-detail-modal.tsx` (novo), `src/lib/dates.ts` (`formatTimeBR`),
`src/types/task.ts`, `src/lib/validation/task.ts`, `src/lib/actions/task.ts`,
`src/lib/tasks/constants.ts`, `src/lib/push/reminders.ts`,
`src/components/tasks/task-modal.tsx`, `src/components/tasks/tasks-view.tsx`,
`src/app/(app)/page.tsx`.

**Detalhes de implementação que valem para quem mexer depois**

- A regra de integridade mora no **schema Zod** (`taskInput`), não na tela: sem data não há
  hora, sem hora não há lembrete. Vale igual para `createTask` e `updateTask`.
- `reminder_minutes = 0` significa "Na hora" e é valor válido. Toda checagem tem que ser
  `=== null` / `!== null`; testar por truthiness trata "Na hora" como "sem lembrete".
- A tolerância a coluna inexistente que existia só para `category_id` virou `writeTolerant`,
  que cobre as três colunas opcionais (`category_id`, `due_time`, `reminder_minutes`). Ela usa
  `PromiseLike` na assinatura porque o builder do Supabase é *thenable*, não `Promise`.
- `getDueReminders` (push) agora calcula `composeSP(due_on, due_time)` menos o lembrete, na
  mesma janela de 90 segundos dos eventos, e mantém o `tag` `task-<id>-<data>`, então a
  deduplicação em `notified_reminders` continua valendo sem migração.

**`npm run build` limpo em todas as tasks.** Varredura de travessão sem ocorrência em texto
visível ao usuário.

**Pendente de você (ver seção 4):** rodar a migração 0020 e conferir as telas logado.

### 3.25 Onda 22: fundo imersivo e Dashboard novo
- Spec `docs/superpowers/specs/2026-12-07-onda22-fundo-imersivo-design.md`, plano em `docs/superpowers/plans/2026-12-07-onda22-fundo-imersivo.md`.
- Preferências em `profiles.appearance` (jsonb, validado por `src/lib/appearance/schema.ts`, padrão foto "Lago").
- Foto própria no bucket `backgrounds` (`{user_id}/...`, a anterior é apagada ao trocar).
- Fotos prontas em `public/backgrounds/` (Unsplash, WebP); a CSP não libera outros hosts de imagem.
- `AppearanceProvider` no layout do app: prévia ao vivo e salvamento 500ms depois da última mexida.
- `ThemeToggle` removido; `forcedTheme="dark"` no layout raiz.
- Outras telas mantêm o `.glass` atual sobre o fundo; redesenho delas fica para uma próxima onda.
- O botão de tema também saiu das 4 telas de entrada (login, cadastro, recuperar e redefinir senha).
- O card de tarefas do Dashboard se chama "Tarefas pendentes" (mostra as pendentes mais urgentes, não só as de hoje).
- Falha conhecida e antiga: `npm run lint` quebra antes de rodar ("Converting circular structure to JSON" no `eslint.config.mjs`); a validação desta onda foi pelo `npm run build`.
- Envio de foto própria não foi testado no navegador (falta ferramenta de upload); testar à mão no Perfil > Aparência.
- Onda de correções da revisão final: toasts e widget Pluggy fixos em escuro; "Automático pela hora" acompanha a hora de Brasília a cada 5 min (e ao voltar à aba); troca de foto com fade sem piscar o fundo escuro (`preload` no lugar de `priority`, sem `quality`); provider sem salvamento órfão após sair, sem desfazer mudança nova quando um salvamento antigo falha e salvando o slider pendente antes do upload; `Modal` ganhou `backdrop="light"` (usado no Fundo, sem desfoque); `customUrl` validado com `new URL()` (origem e caminho, sem `..`); botões Foto/Cor sólida viraram `aria-pressed`; `aria-current` no dia de hoje da semana; linhas de evento sem hover falso; sombra de texto nos títulos de página sobre a foto; tokens do tema claro removidos do `globals.css` (`:root` agora é o escuro). Teste de upload (I3) segue pendente.
- Migração `20260701000022_storage_hardening.sql`: leitura pela API só na própria pasta nos buckets `backgrounds`, `avatars` e `suggestions` (as URLs públicas continuam servindo as imagens); `backgrounds` ganhou 5 MB e só imagem. `supabase/harden_storage.sql` foi alinhado para não recriar a leitura aberta.

### 3.26 Alertas de dependências (2026-12-07, na `main`)
- Motivo: o GitHub avisou 46 alertas do Dependabot no push da Onda 22. `npm audit` mostrava 22 (3 críticos, 10 altos, 9 moderados).
- Produção: `next` 16.2.12 para **16.4.5** (RCE, SSRF e cache poisoning; o 16.4.5 também traz `postcss` 8.5.23, `sharp` 0.35.5+ e `nanoid` corrigidos) e `@capacitor/android`/`core` 8.4.2 para **8.4.3** (conteúdo remoto na origem do app).
- Desenvolvimento: `@capacitor/cli` 8.4.3 e `eslint-config-next` 16.4.5; `npm audit fix` subiu as transitivas (`cross-spawn`, `@xmldom/xmldom`, `js-yaml`, `brace-expansion`, `browserslist`, `baseline-browser-mapping`, `source-map-js`, `typescript-eslint`).
- Sobraram 4: `tar` 7.5.24, `glob` 13.0.7 e `minimatch` 10.2.6 só existem dentro do `@capacitor/cli` (ferramenta local do APK; a correção pede tar 8 e glob 15, fora das faixas que o Capacitor 8 aceita). `zod` 3.25.76: a correção só existe no Zod 4.6.6 (major); risco real baixo porque o corpo das Server Actions é limitado a 4 MB, e os dois `z.array` sem `.max()` são `suggestion.image_urls` e `task.reorderInput`.
- Validação: `npm run build` limpo; app aberto logado (Dashboard, Tarefas, Finanças, Calendário) sem erro no console nem no servidor. `npm run lint` continua quebrado: o problema é o `FlatCompat` do `eslint.config.mjs`, não a versão do eslint.

- Ajuste pós-entrega (2026-12-07, aprovado pelo dono): padrão do fundo agora é **escurecer 60% e desfoque 3px** (vale para usuário novo e para quem nunca mexeu, `appearance = '{}'`; quem salvou valores mantém). **Saiu a opção "Automático pela hora"**: campo `auto` removido do schema (um `auto: true` antigo no banco é ignorado e vale o preset salvo), `autoPreset` e a lógica de hora do `BackgroundLayer` removidos. Spec seção 9.

### 3.27 Onda 23: áreas no padrão imersivo (na `main` desde 07/12/2026)
- Plano `docs/superpowers/plans/2026-12-07-onda23-areas-imersivas.md`, spec `docs/superpowers/specs/2026-12-07-onda23-areas-imersivas-design.md`. Base `607f2e1`, 8 commits de `a281b34` a `35ece79` (mais este de docs). `npm run build` limpo em cada task.
- Peças novas em `src/components/immersive/` (import por `index.ts`): `PageHero`, `HeroAction` (`HERO_GLASS`, `HERO_SOLID`), `StatStrip`/`StatCard`, `GlassCard`/`CardLink`, `PillTabs`, `ListRow` (`ROW`), `DateTile`, `GlassEmpty`, `GlassError`, `SearchField` (`GLASS_FIELD`). O Dashboard passou a usá-las.
- **Tarefas:** resumo (`src/lib/tasks/summary.ts`), cards de resumo e filtro de atrasadas por clique.
- **Calendário:** resumo da semana e Próximo evento (`src/lib/calendar/summary.ts`), cores do número do dia na grade, botão Mês atual.
- **Exceção de consulta do Calendário:** o resumo reaproveita `getEventsForMonth` para o mês atual ou o seguinte (`isUpcoming`, fix `8371d9b`: mês seguinte também quando não resta evento por vir hoje).
- **Senhas:** visual imersivo com resumo (cofre, sem senha guardada); `vault-lock` restilizado.
- **Sugestões** e **Admin de sugestões:** visual imersivo com resumo.
- **Perfil:** seções em cards de vidro e topo imersivo. Além do plano, também trocou classes de tema claro em `avatar-picker`, `google-identity` e `notifications-setup`.
- **Telas de entrada:** foto Lago e card de vidro em login, cadastro, recuperar e redefinir senha. Além do plano, `google-button` também foi restilizado.
- **Fora da onda:** Finanças e os modais (`EventModal`, popups do Calendário e outros ainda com classes de tema claro). Sem migração.
- **Conferido no navegador:** Dashboard, Tarefas (resumo 7/0/2/0, filtro por clique), Calendário (0/0/8/Rematrícula, igual em `?m=1`), Senhas (11/3/0), `/sugestoes`, Perfil, `/recuperar-senha` e `/cadastro`.
- **Não conferido no navegador:** `/admin/sugestoes` (a conta do dono não é admin, redireciona) e `/login` e `/redefinir-senha` (o dono estava logado).
- **Para o dono:** a lista de Senhas mostra as notas de cada senha em texto aberto (já era assim antes da onda); a entrada "Criptografia de Senhas" tem uma chave na nota. Vale mover o conteúdo sensível para o campo de senha.
- **Revisão final (With fixes, 0 Critical) e correções em `12615ed`:** lupa do `SearchField` acima do campo (`z-10`) e com `aria-label`; `GLASS_FIELD` agora traz `h-auto focus:ring-0` e foco de teclado `focus-visible:ring-white/40`, sem desfoque próprio (só o `SearchField` tem, por ficar direto sobre a foto), e as cópias locais do override saíram; em Tarefas, nenhuma pílula fica ativa com o filtro de Atrasadas e a linha de estado diz "N em andamento" quando não há pendentes; `ListRow` ganhou `trailingInteractive` (o ponto de cor da Agenda deixa o clique abrir o evento); "Desativar proteção" em `red-300`. Lupa conferida no navegador.
- **Pendências menores:** ícone `KeyRound` repetido no resumo de Senhas; Próximo evento só olha o mês atual e o seguinte; popups do Calendário com classes de tema claro; Perfil chama `auth.getUser()` duas vezes; ordem do botão Fundo varia entre Dashboard e as áreas.

### 3.28 Onda 24: janelas no padrão imersivo (mesclada na `main` e enviada ao GitHub em 07/12/2026)
- Spec `docs/superpowers/specs/2026-12-07-onda24-janelas-imersivas-design.md`. Commits: `ce8fdbf` (peças base), `029280f` (correção da confirmação sobre janela), `7dbe4fb` (Tarefas), `ba953e8` (Calendário), `7ded7b5` (Senhas), `8ab7514` (Sugestões e gavetas Criar/Mais). Sem migração.
- **Peças novas:** `GlassSheet` (janela de vidro: diálogo no PC, gaveta no celular), `SheetFooter` (rodapé de ações), `ConfirmProvider`/`useConfirm` (confirmação de vidro, devolve Promise de boolean), `useIsMobile`, classe `.imm-glass-strong` e o painel Fundo no padrão novo.
- **Confirmação sobre janela:** `isConfirmOpen()` é exportado por `confirm-dialog.tsx`. Com uma confirmação aberta, o `GlassSheet` de baixo ignora Esc e toque fora (atributo marcador `data-zenite-confirm`), então Cancelar ou Esc fecham só a confirmação. Uma Promise pendente é resolvida com `false` se a confirmação for fechada de fora.
- **Janelas que mudaram:** Fundo, Nova tarefa, detalhes da tarefa, Categorias, Novo evento, detalhe do evento e eventos do dia, Nova senha e as gavetas Criar e Mais. Em Sugestões e Admin só a confirmação mudou (para `useConfirm`).
- **`ui/modal.tsx` agora só é usado por Finanças** (fora da onda, fica para o redesign de Finanças). Janela nova das áreas usa `GlassSheet`.
- **`confirm()` do navegador trocado por `useConfirm`** nas telas tocadas. Confirmação nova nunca usa `confirm()`.
- **Conferido no navegador (PC e 375px):** Fundo, Nova tarefa, detalhes da tarefa, Categorias com confirmação por cima (Cancelar e Esc no celular), Novo evento, detalhe e eventos do dia, Nova senha, confirmações de excluir (só canceladas, nada apagado) e gavetas Criar e Mais.
- **Revisão final (correções):** Cancelar do rodapé fecha com animação (`useSheetClose()` no `GlassSheet`, `secondary.onClick` opcional no `SheetFooter`); rodapé aceita `icon`; `ConfirmProvider` fica por fora do `AppearanceProvider`.
- **Gaveta do celular que não reabria (corrigido):** o `onAnimationEnd` do vaul só dispara quando o próprio vaul fecha (arrastar, Esc, toque fora). Fechando pelo estado (X, Cancelar, item Fundo da gaveta Mais) o pai nunca sabia, e a janela ou gaveta não abria de novo até recarregar. O hook `useDrawerClose` (`src/hooks/use-drawer-close.ts`) avisa o pai ao fim da saída (500 ms); usado no `GlassSheet` do celular e nas gavetas Criar e Mais (o bug do X dessas gavetas já existia na `main`). Conferido em 375px: Fundo, Mais para Fundo, Criar e Nova tarefa com Cancelar, todos reabrem.
- **Pendências da onda 24:** foco preso/devolvido no `GlassSheet` e no `ConfirmDialog` (no celular o Enter não confirma, toque e Esc funcionam).
- **Pendências da onda 24:** fechar só quando o mousedown começa no fundo (hoje arrastar de dentro para fora fecha, igual ao modal antigo).
- **Pendências da onda 24:** `ConfirmDialog` sem trava de rolagem no celular.
- **Desvios aceitos:** popup do dia com rodapé "Novo"; no detalhe da tarefa, Concluir virou secundário e Editar principal.
- **Pegadinha:** o `next dev` (Turbopack) chegou a servir CSS e JS velhos mesmo depois de reiniciar. Resolver parando o servidor e apagando `.next/dev`.
- **Pré-existente, fora da onda:** aviso de hidratação do dnd-kit em `/tarefas` (`aria-describedby` DndDescribedBy-0 contra -1). Conserto provável: `id` fixo no `DndContext`.

### 3.29 Onda 25: Finanças repensada (mesclada na `main` e enviada ao GitHub em 08/12/2026)
- Pesquisa `docs/superpowers/specs/2026-12-07-onda25-financas-pesquisa.md`, spec `...-onda25-financas-design.md` (aprovado; seção 9 com ajustes), plano `docs/superpowers/plans/2026-12-07-onda25-financas.md` (10 tasks, executado por SDD com revisão por task e revisão final).
- **Quatro abas por URL:** Resumo, Lançamentos, Contas e cartões, Próximos (`?aba=`). Endereços antigos (`visao`, `transacoes`, `cartoes`, `agendadas`, `recorrentes`) redirecionam. Topo com mês, Novo lançamento, Categorias e regras e Importar.
- **Regra da Onda 20 desfeita: "só a compra conta".** Pagamento de fatura e transferência saem de Saiu, do gasto por categoria e do total do dia. A compra no cartão conta uma vez, na data da compra.
- **Resumo:** Sobra hoje (Tenho nas contas menos Devo nos cartões, sempre de hoje), mês com Entrou/Saiu/Resultado e gastos por categoria em barras (saiu o donut e o `recharts`).
- **Lançamentos com caixa de revisão:** o que chega do Pluggy e do OFX entra com `reviewed = false` e aparece em "Para revisar". Ao revisar dá para criar uma **regra de categoria** ("sempre que a descrição tiver X, categoria Y"), aplicada depois na importação e na sincronização.
- **Próximos:** contas a pagar e a receber num cadastro só (tabela `bills`, uma vez/mensal/anual, paga por conta ou cartão), faturas dos cartões, "Paguei" (ligar a um lançamento, lançar agora ou só marcar) e **pago automático**: lançamento gravado que casa com a conta (mesmo tipo, valor até 10%, até 7 dias, palavra em comum) marca o mês como pago. Candidatos do histórico sugerem contas novas. Pagamento vale para o **mês** (`bill_payments.period` = dia 1), então mudar o vencimento não perde o histórico.
- **Contas e cartões:** janelas de vidro da conta, do cartão (fatura, parcelas, próximas faturas, limite) e de pagar fatura.
- **Categorias:** sem repetição por usuário (`name_key` único), janela "Categorias e regras" com abas Despesas, Receitas e Regras. O campo de limite mensal saiu da tela (a coluna `monthly_limit` continua no banco, sem uso).
- **Removidos:** `subscriptions-*`, `planning-*`, `transactions-section`, `statement*`, `categorization-queue`, `card-wallet`, `card-art`, `cards-card`, `accounts-card`, `accounts-summary`, `card-detail*`, `category-manager*`, `category-donut*`, `category-legend`, `import-button`, `lib/finance/category-chart.ts`, `ui/modal`, `ui/panel-header`, `ui/segmented`, `month-nav` e a dependência `recharts`. Tabelas `subscriptions` e `planned_items` ficam no banco sem uso (a 0025 copia o conteúdo para `bills`).
- **Peças novas:** `src/lib/finance/{text,rules,bills,bill-link,invoice-status,category-totals,card-label}.ts`, `src/lib/data/{review,bills}.ts`, `src/lib/actions/{review,bills}.ts`, componentes `finance-header`, `finance-tabs`, `summary-view`, `transactions-view`, `transaction-sheet`, `transaction-form-sheet`, `accounts-view`, `account-sheet`, `card-sheet`, `pay-invoice-sheet`, `upcoming-view`, `bill-form-sheet`, `pay-bill-sheet`, `categories-rules-sheet`. `PillTabs` agora rola a pílula ativa para a vista no celular.
- **MIGRAÇÕES JÁ RODADAS em 08/12/2026** (com o OK do dono, pelo MCP do Supabase, nesta ordem). Resultado: nenhuma categoria repetida, nenhum lançamento foi para a revisão (o banco tinha 1 lançamento, já categorizado), 11 contas em `bills` (4 mensais das assinaturas, com vencimento em dezembro, e 7 de uma vez das agendadas de jul/ago), nenhum pagamento copiado (nenhuma agendada estava paga). Arquivos: `20260701000023_categories_dedupe.sql` (junta categorias repetidas e cria `name_key` único; no banco de hoje não há repetidas por usuário, não apaga nada), `20260701000024_review_rules.sql` (coluna `transactions.reviewed`, tabela `category_rules`, chave `(id, user_id)` em `categories`), `20260701000025_bills.sql` (tabelas `bills` e `bill_payments`, cópia de assinaturas e agendadas sem duplicar). Os SELECTs da cópia foram conferidos só leitura no banco real (4 assinaturas, 7 agendadas antigas de jul/ago, nenhuma duplicata).
- Depois das migrações, Próximos mostra as 4 contas mensais de dezembro (A pagar R$ 197,79) e Lançamentos mostra "Para revisar (0)", sem erro novo no console. **Ao subir o código em outro banco, as três migrações precisam rodar antes:** sem a `0024`, importar OFX e sincronizar o Pluggy quebram.
- **Revisão final (opus):** 0 crítico, 4 importantes corrigidos em `c3fb273` e `60555a5`: `payBill` aceitava conta de outro usuário (agora lê a conta antes e FK composta `(bill_id, user_id)`); duplo clique gravava duas vezes em todas as janelas (trava por `useRef`); pagamento casado pelo dia exato; duplicatas e falsos "Atrasado" na cópia da 0025. Também: `reviewed === false`, Confirmar do "Paguei" espera os candidatos, apagar lançamento limpa o pago automático, rate limit nas ações que faltavam, receita sem cartão no servidor, data impossível recusada, um lançamento paga no máximo uma conta (índice único).
- **Conferido no navegador (PC e 375px), sem gravar nada:** as quatro abas, Novo lançamento, janela do cartão, Nova conta a pagar, Categorias e regras e Importar extrato. Próximos aparece vazio porque `bills` ainda não existe e os cartões não têm compra no ciclo.
- **Pergunta para o dono:** o campo "Fatura atual" do formulário de cartão grava `opening_invoice` (fatura em aberto ao cadastrar); digitar a fatura de verdade ali dobra a fatura. Sugestão: renomear para "Fatura em aberto ao cadastrar".
- **Pendências menores (não corrigidas):** regra de categoria ignora o tipo (receita x despesa); palavras comuns ("conta", "pix", "boleto") bastam para o pago automático casar; Saldo previsto desconta do banco contas pagas no cartão e usa o saldo de hoje em outros meses; "Adicionar" candidato não liga lançamentos que já existem; `autoLinkBills` com lote grande pode passar do tamanho da URL; `allTx` em `getFinanceData` sem paginação (corte de 1000 linhas no PostgREST); contagem de pendentes trava em 200; fatura de abertura (`opening_invoice`) não aparece em Próximos; valores da fatura sem cor; WASM do dotlottie bloqueado pela CSP (erros no console onde aparece `GlassEmpty`, já existia).
- **Commits:** `5b1b74e` migrações, `a85c7fc` tipos e funções puras, `d7ce45b` revisão e regras, `6656e87` + `d410d9e` contas a pagar, `b5e47d3` + `6527c02` topo e Resumo, `251c944` + `34208b4` + `c7ca8a8` Lançamentos, `3fd3027` + `0f31870` Contas e cartões, `d2f554b` + `aa740cc` Próximos, `a2e9dc8` categorias, importar e limpeza, `c3fb273` + `60555a5` revisão final, `0c5e3d4` pílula no celular.

### 3.30 Onda 26: Zerar Finanças (mesclada na `main` e enviada ao GitHub em 08/12/2026)
- Spec `docs/superpowers/specs/2026-12-08-zerar-financas-design.md`, plano `docs/superpowers/plans/2026-12-08-zerar-financas.md`, prévia `...-zerar-financas-previa.png` (aprovada).
- **O que faz:** item "Zerar Finanças" (vermelho, no fim do menu "Mais ações", que agora aparece também no PC) abre uma janela de vidro com a contagem do que some e só libera "Zerar tudo" depois de digitar ZERAR (maiúsculas ou minúsculas). Apaga lançamentos, Próximos (`bills`, `bill_payments`), cartões, contas bancárias, conexões Pluggy e as tabelas antigas `subscriptions` e `planned_items`. **Categorias e regras ficam.**
- **Banco:** migração `20260701000026_reset_finance.sql`, função `reset_finance()` (`security invoker`, RLS de quem chama, `execute` só para `authenticated`) que apaga tudo numa transação e devolve os `item_id` Pluggy apagados. **Rodada em 08/12/2026** com o OK do dono (conferido: `anon` não executa, `authenticated` executa, dados intactos). Testada no banco real dentro de transação desfeita: zera só o usuário, mantém categorias, não toca em outro usuário.
- **Servidor:** `src/lib/actions/finance-reset.ts` (`getFinanceResetCounts`, `resetFinance` com rate limit e ZERAR conferido de novo). Desliga as conexões no Pluggy em paralelo depois do banco; falha lá só gera aviso ("Confira no painel do Pluggy"), sem desfazer.
- **Tela:** `src/components/finance/reset-finance-sheet.tsx` (rodapé próprio com botão vermelho; erro ao contar mostra "Tentar de novo") e `finance-header.tsx`.
- **Conferido no navegador, sem zerar:** contagens reais (0 lançamentos, 11 contas de Próximos, 4 cartões, 5 contas bancárias), botão travado com "zera" e liberado com "zerar", menu no PC e no celular.
- **Revisão (sonnet):** 0 crítico, 0 importante. Corrigidos 4 menores: corrida entre ler as conexões e apagar (agora a função devolve o que apagou), desligamento no Pluggy em série, contagem travada em "Contando..." se falhar, e aviso quando o Pluggy falha.
- **Commits:** `411f361` spec, `51c1d52` plano, `706fe1f` função e ações, `905c471` janela e menu, `53f4776` correções da revisão.

### 3.31 Onda 27: seletores de vidro e detalhes (mesclada na `main` e enviada ao GitHub em 08/12/2026)
- Spec `docs/superpowers/specs/2026-12-08-onda27-seletores-e-detalhes-design.md`, plano `docs/superpowers/plans/2026-12-08-onda27-seletores.md`. Visual aprovado pelo dono antes de codar.
- **Por quê:** o seletor nativo de data, de hora e o `<select>` abriam brancos, fora do visual de vidro do site.
- **Componentes novos (sem biblioteca):**
  - `src/components/ui/floating-panel.tsx`: painel comum. Abre embaixo ou em cima conforme o espaço, limita a altura à tela, fecha com Esc ou clique fora. Mantém uma pilha: painel dentro de painel funciona, e o Esc fecha só o de cima.
  - `date-field.tsx`: calendário do mês com Hoje e Limpar, teclado completo.
  - `time-field.tsx`: digitar (9, 930, 1430, 14h) ou escolher numa lista de 15 em 15. O Enter só troca a hora se a pessoa andou na lista com as setas.
  - `glass-checkbox.tsx`.
  - `SelectMenu` e `IconPicker` passaram a usar o painel comum.
- **Bug antigo corrigido:** no celular, os seletores dentro da gaveta (vaul) não aceitavam toque, e o Esc fechava a gaveta junto. Agora `GlassSheet` expõe uma camada (`useSheetLayer`) onde os painéis abrem.
- **Funções em `src/lib/dates.ts`:** `addDaysISO`, `monthGrid`, `monthTitle`, `parseTime`, `slotIndex`, `nowTimeSP`, com teste em `scripts/dates.test.mjs` (`node --test scripts/dates.test.mjs`).
- **Onde entrou:**
  - Tarefa: data, hora, categoria e lembrete.
  - Evento: data, horas e lembrete. Agora avisa se faltar hora.
  - Finanças: data em lançamento, conta de Próximos e pagar fatura; caixas de marcar em Próximos, regra e importar.
- **Detalhes visuais:**
  - barra de rolagem fina em todo lugar, inclusive nas janelas (em `@layer base`, para não vencer utilitários do Tailwind);
  - Perfil na largura toda;
  - textareas sem redimensionar;
  - calendário mostra bolinhas ou rótulos conforme a largura da célula (`@container`, 88px);
  - no celular, as ações de vidro do topo viram só ícone (com `aria-label`), e o "+ Evento" do Dashboard mantém o texto (`keepLabel`);
  - `DndContext id="tasks-dnd"` acaba com o aviso de hidratação em Tarefas.
- **Revisões:** uma por task (todas aprovadas) e uma final (opus). A final achou 4 importantes, todos corrigidos e conferidos no navegador:
  - ícone em "Nova categoria" se perdia;
  - calendário podia sair da tela em celular pequeno;
  - Enter trocava hora fora da grade;
  - barra de rolagem global vencia `[scrollbar-width:none]`.
- **Fora do escopo:** "atrasada pela hora" em Tarefas, Lottie bloqueado pelo CSP, intervalo de datas.
- **Menores aceitos:** ordem de Tab do painel no PC (no body), `HeroAction` só ícone exige texto como filho, "Sem lembrete" volta a 15 min ao trocar a hora (igual antes).
- **Dica de dev:** depois de `npm run build` com o `npm run dev` aberto, o dev pode servir código velho. Pare o dev, apague `.next/dev` e suba de novo.
- **Commits:** `3b026bc` + `8bebf6f` docs, `5b288ff` datas, `ab21e9f` painel e gaveta, `078e7d7` componentes, `d285d8b` tarefas e agenda, `242f4fb` finanças, `f7141b0` detalhes, `7471612` + `891b36f` correções da revisão final.

### 3.32 Onda 28: importação de extrato e fatura em PDF (mesclada na `main` em 08/12/2026)
- Spec `docs/superpowers/specs/2026-12-08-onda28-importacao-pdf-design.md`, plano `docs/superpowers/plans/2026-12-08-onda28-importacao-pdf.md`. Visual aprovado pelo dono antes de codar.
- **Por quê:** o dono só tem a fatura do cartão em PDF e queria importar extrato e fatura, com a categoria vinda do que ele já categorizou antes e marcando o que falta revisar. Tudo grátis: o PDF é lido no navegador com o pdf.js, nada vai para servidor de terceiros.
- **Leitura do PDF (`src/lib/parsers/pdf/`):** `pdfjs-dist` 4.10.38 fixo; o worker é copiado para `public/pdf.worker.min.mjs` por `scripts/copy-pdf-worker.mjs` (predev e prebuild, arquivo fora do git). `isEvalSupported: false` por causa do CSP. Quatro modelos, escolhidos por `detect.ts`: extrato Bradesco, extrato Inter, fatura Bradesco, fatura Inter. PDF com lixo antes do `%PDF` (veio numa fatura do Inter) é cortado antes de abrir.
  - Bradesco extrato: várias linhas por lançamento, data herdada, coluna do valor pela borda direita, cabeçalho de página ignorado.
  - Fatura Bradesco: ano pela data de vencimento e pelo número da parcela (parcela 13/18 volta mais de um ano).
- **Categoria (`src/lib/finance/categorize.ts`):** regra do usuário, depois histórico (mesma loja ou pessoa pela `merchantKey`, categoria mais usada, empate para a mais recente), depois lista de palavras, depois nenhuma. Regra, histórico e escolha manual entram revisados; palavra e nenhuma ficam em "Para revisar". Histórico só com lançamentos até hoje e uma vez por compra parcelada.
- **Regras de importação:** parcelada vira esta e as futuras, cada uma no fechamento da sua fatura, com `purchase_group`; Pix para o próprio nome (palavra por palavra, nome cortado pelo banco a partir de 20 letras) vira transferência; pagamento de fatura no extrato vira `is_card_payment`; o pagamento da fatura anterior dentro da própria fatura fica de fora. "Já existe" por valor, tipo e data (±1 dia), parcela por número e total (até 1 centavo por parcela de diferença, perto da data da fatura), casamento máximo. Insert único (tudo ou nada), `source = 'ofx'`.
- **Janela "Importar extrato" (`import-modal.tsx`, `GlassSheet size="xl"`):** aceita PDF, OFX e CSV; destino pré-escolhido só se o nome do banco bater (senão o usuário escolhe e Importar fica desabilitado); Importar só depois de conferir duplicados; aviso quando a soma não bate com o total da fatura; tela final com "Ver para revisar" (`/financas?aba=lancamentos&filtro=revisar`).
- **Revisão de parcela (`reviewTransaction`):** a categoria escolhida vai para as parcelas seguintes da mesma compra que ainda estão com a categoria antiga ou sem nenhuma.
- **Segurança:** `importStatement` recusa conta, cartão e categoria que não sejam do usuário (a FK não passa pela RLS), limita 500 linhas e 2000 gravações, valida datas reais e centavos.
- **Conferência com os PDFs reais (sem importar):** extrato Bradesco 13 lançamentos com total igual ao do extrato; extrato Inter 8, todos "Já existem"; fatura Bradesco R$ 1.330,28 e fatura Inter R$ 1.662,64 batendo com o total.
- **Para usar:** o dono só tem a conta "Inter" cadastrada. Para importar o extrato do Bradesco e as faturas, cadastrar conta Bradesco e os cartões (com os 4 últimos dígitos) em "Contas e cartões", ou escolher o destino na janela.
- **Testes:** `npm test` (`node --test` com `scripts/ts-hooks.mjs`), 36 testes em `scripts/*.test.mjs`. Os PDFs reais nunca entram no repositório.
- **Estorno na fatura:** resolvido na Onda 28b (ver 3.33).
- **Menores aceitos:** fatura sem vencimento com parcelas falha no servidor; não dá para transformar transferência ou pagamento de fatura em lançamento comum na janela; mensagem de erro de server action pode virar genérica em produção; Esc fecha a janela durante a importação; testar no celular (WebView antiga pode não abrir o pdf.js moderno).
- **Revisões:** uma por task (todas com correções e re-revisão) e uma final (opus), com 4 importantes: 3 corrigidos e 1 (estorno) para decisão do dono.
- **Commits:** `ba6a451`, `e77b4c6`, `e9135ce` docs; `5e7737b` base; `44a0a36` + `57c678b` extratos; `366732f` + `b74f012` + `6ed0337` faturas; `7e27b30` + `259bed5` + `ce8314e` categoria; `7891fbe` + `e3db6ef` + `0a96f53` linhas e duplicados; `f0b4b1b` + `f201575` servidor; `dd41260` + `542a831` + `352e2d5` + `c6347fb` janela; `ebbcb55` correções da revisão final.

### 3.33 Onda 28b: estorno no cartão (mesclada na `main` em 08/12/2026)
- Spec `docs/superpowers/specs/2026-12-08-onda28-estorno-cartao-design.md`, plano `docs/superpowers/plans/2026-12-08-onda28-estorno-cartao.md`. O dono dispensou a prévia visual desta vez e pediu merge direto para testar no site.
- **Por quê:** o estorno da fatura entrava como receita do mês e não abatia a fatura (fatura do app maior que a do PDF, "Entrou" inflado).
- **Decisões do dono:** o estorno abate a fatura, libera limite e abate o gasto do mês e da categoria (não é entrada); dá para lançar estorno à mão; sem migração.
- **Regra central (`src/lib/finance/card-credit.ts`):** estorno = `type = "income"` com `card_id` (`isCardCredit`); a categoria dele é de despesa (`categoryKindOf`).
- **Onde vale:** fatura e limite (`invoice.ts`: entra nas linhas e subtrai), "Entrou"/"Saiu" (`month-totals.ts`, usado por `getFinanceData` e pelo Dashboard; "Saiu" nunca negativo), gastos por categoria (`category-totals.ts`: abate a categoria; categoria zerada sai da lista).
- **Importação:** na fatura a categoria é sugerida como despesa (o estorno acha a compra pelo histórico; `merchantKey` ignora "estorno"); etiqueta "Estorno" e seletor de categorias de despesa na revisão; o servidor confere a categoria do estorno como despesa.
- **Telas:** chave "É estorno" em "Compra no cartão" do novo lançamento (esconde as parcelas); "Estorno · categoria" e valor verde na lista; etiqueta "Estorno" e "+" verde nas linhas da fatura; título "Estorno" no detalhe.
- **Pendência futura:** a integração Pluggy (`src/lib/pluggy/client.ts`) grava todo `CREDIT` como entrada; num cartão, um pagamento de fatura vindo dela seria lido como estorno. Não está em uso; tratar se voltar.
- **Testes:** `scripts/estorno.test.mjs` (fatura, limite, totais, categorias) e casos novos em `categorize`/`import-plan`; 45/45.
- **Commits:** `eb52c34` spec, `6563798` plano, `ce70542` cálculos, `4ede4ff` importação, `12ede23` telas.

### 3.34 Onda 29: Resumo de Finanças mais visual (mesclada na `main` em 08/12/2026)
- Spec `docs/superpowers/specs/2026-12-08-onda29-resumo-visual-design.md`, plano `docs/superpowers/plans/2026-12-08-onda29-resumo-visual.md`. Prévia aprovada pelo dono no visual companion.
- **Card do mês ("Ritmo do mês"):** números Entrou, Saiu e Resultado no topo e gráfico do gasto acumulado dia a dia (`src/components/finance/spend-pace-chart.tsx`, SVG próprio): área vermelha deste mês, linha tracejada do mês passado e linha pontilhada verde na altura do que entrou. Passar o dedo ou o mouse mostra "Dia N", este mês e mês passado. Frase de comparação: "Até hoje você gastou X a mais/menos que no mesmo dia do mês passado".
- **Cálculo (`src/lib/finance/spend-pace.ts`):** `spendPace` acumula o gasto por dia com a mesma regra do "Saiu" (compras contam, estornos abatem, transferências e pagamentos de fatura ficam fora); `paceComparison` compara no mesmo dia. Dados do mês anterior vêm de `getMonthSpendRows` (`data/finance.ts`).
- **Gastos por categoria:** total no cabeçalho, barra única empilhada com as cores das categorias e lista de todas as categorias com ícone colorido, "N% do mês" e valor. Clicar abre Lançamentos filtrado (`/financas?aba=lancamentos&cat=<id>`, o `transactions-view` lê o `?cat=`). Paleta de cores ganhou 4 tons.
- **Testes:** `scripts/spend-pace.test.mjs`; 49/49.
- **Commits:** `33f3e82` spec, `388271c` cálculo, `60af3e7` telas.

### 3.35 Onda 30: rosca dos maiores gastos no Dashboard (mesclada na `main` em 08/12/2026)
- Spec `docs/superpowers/specs/2026-12-08-onda30-dashboard-visual-design.md`, plano `docs/superpowers/plans/2026-12-08-onda30-dashboard-visual.md`.
- **Histórico:** o primeiro desenho (cards do topo com selo e contexto, e o gráfico de ritmo no card Finanças) foi revisto pelo dono na prévia final: ele preferiu os 4 cards do topo minimalistas como estão e pediu só um gráfico mais simples, uma pizza dos 4 maiores gastos.
- **O que mudou:** no card "Finanças do mês" o anel de porcentagem virou uma rosca (`src/components/dashboard/spend-donut.tsx`) com as 4 maiores categorias e a fatia "Outros" (cinza `#64748b`), o total que saiu no meio e a legenda com valor e porcentagem. Cada categoria leva a Lançamentos filtrado (`/financas?aba=lancamentos&cat=<id>`). Link "Ver resumo" no cabeçalho. Receitas, Despesas e Saldo continuam embaixo.
- **Celular:** rosca em cima e legenda inteira embaixo; no computador, lado a lado (nome longo corta com reticências e mostra o nome completo ao parar o mouse).
- **Cálculo:** `topSpend` (`src/lib/finance/top-spend.ts`) sobre o `categoryTotals` existente, com as mesmas cores do Resumo; `getDashboardData` devolve `finance.topSpend`.
- **Testes:** `scripts/top-spend.test.mjs`; 52/52.
- **Commits:** `c455009` e `1b13d72` spec, `6cf79b5` plano, `db56399` cálculo, `113cdb4` tela.

### 3.36 Resumo de Finanças no celular (branch `fix-resumo-celular`, mesclada na main em 15/12/2026)
- **Problema:** em 375px os valores de Entrou, Saiu e Resultado (texto `text-lg` em 3 colunas iguais) quebravam de linha e o Resultado encostava no Saiu.
- **O que mudou** (`src/components/finance/summary-view.tsx`): no celular os valores de Tenho, Devo, Entrou, Saiu e Resultado ficam em 15px e sem quebra (`whitespace-nowrap`), e a linha Entrou, Saiu e Resultado usa `flex justify-between` (cada coluna com a largura do próprio valor). A partir de `sm` volta ao grid de 3 colunas e `text-lg`.
- **Conferido:** em 375px nenhum valor estoura o card, inclusive no Dashboard. Sem migração.

### 3.37 Onda 31: importar prints dos bancos pela leitura do Claude (branch `onda31-leitura-claude`, mesclada na main em 15/12/2026)
- Spec `docs/superpowers/specs/2026-12-15-onda31-leitura-claude-design.md`, plano `docs/superpowers/plans/2026-12-15-onda31-leitura-claude.md`.
- **Ideia:** atualizar as movimentações todo dia mandando prints dos apps do Inter e do Bradesco, sem gerar PDF ou OFX. O app **não chama o Claude** (sem API paga): o Claude do plano do dono lê os prints e devolve um texto JSON (`"zenite": 1`, um bloco por tela) que se cola na janela Importar ou entra como `.json`.
- **Onde o Claude lê:** Projeto no app do Claude no celular (instruções em `docs/importacao/leitura-claude.md`, seção "Instruções", que o dono cola no Projeto) e o comando `/importar-prints` do Claude Code (`.claude/skills/importar-prints/SKILL.md`, lê os prints de `C:\Users\pedro\Zenite-importar\` e grava o `.json` lá). Erros de leitura viram regra nova em `leitura-claude.md` (seção Correções).
- **Leitor:** `src/lib/parsers/claude/reading.ts` (`parseReading(texto, hoje)`), valida com zod e converte cada bloco no `ParsedStatement` do PDF. Data sem ano ganha o ano mais recente que não passa de amanhã; vencimento sem ano fica depois da compra mais nova; "SALDO ANTERIOR" sai; fechamento = melhor dia de compra menos 1.
- **Regras novas na revisão** (`import-rows.ts`, `import-plan.ts`):
  - Pendente ("PENDING") entra normal com selo "Pendente"; na fatura, compra da mesma loja, até 2 dias e valor até 10% diferente de uma já gravada vira "Possível duplicado", desmarcada.
  - Pix no crédito (`card_cash`): par de transferência, sai do cartão (entra na fatura) e entra na conta; fica fora de Entrou e Saiu. Juros e IOF são gasto. A lista e o detalhe mostram "De Cartão Inter para Inter".
  - Categoria do Inter vira sugestão quando o dono tem categoria de mesmo nome (sem regra e sem histórico).
  - Fatura sem vencimento: parcela entra como compra comum com "(2/6)" na descrição.
  - Ciclo do cartão: print com melhor dia e vencimento sugere "Atualizar Cartão X: fecha dia 5, vence dia 12" (marcado quando o cartão não tem os dias); o servidor grava `closing_day`/`due_day` antes das parcelas.
- **Janela Importar:** botão "Colar leitura do Claude", `.json` aceito, chips dos blocos (um de cada vez, "Próximo bloco" no fim).
- **Testes:** `scripts/claude-reading.test.mjs` e `scripts/claude-rules.test.mjs`; 66/66. Conferido no app com leitura inventada (sem importar). Sem migração.
- **Teste real:** 6 prints (Inter e Bradesco, conta e cartão) lidos certos nos 4 blocos; só ficaram de fora linhas cortadas no print (dica de sobreposição no guia). Melhorias anotadas: escolher sozinho o Cartão Inter no "Pagamento Fatura" do extrato Inter; avisar quando a fatura foi lida pela metade (soma lida x total). Próximas: Onda 32 (leitor por OCR no navegador e comparação prática com a leitura do Claude) e Onda 33 (gravação de tela pelo Claude e aviso "Saldo confere").

### 3.38 Onda 32: só o Claude (prints e vídeo), Pix no crédito no cartão e conferência (branch `onda32-so-claude`, mesclada na main em 15/12/2026)
- Spec `docs/superpowers/specs/2026-12-15-onda32-so-claude-design.md`, plano `docs/superpowers/plans/2026-12-15-onda32-so-claude.md`.
- **OCR no navegador descartado:** teste com 6 prints reais (Tesseract, melhor versão) acertou cerca de 19 a 20 de 24 lançamentos inteiros, contra 24 de 24 do Claude. Leitura fica só com o Claude.
- **Pix no crédito no cartão** (`import-rows.ts`, `pairPixCredit`): no extrato da conta, o "Crédito liberado" e a saída de mesmo valor (mesmo dia ou seguinte) viram um gasto só, `kind: "card_expense"`, gravado no cartão (`bank_id` nulo) com a categoria da saída. Sem saída que case, continua `card_cash` (transferência). Na fatura, o "PIX CREDITO" é gasto comum no cartão com o selo "Pix no crédito". Duplicados do que vai para o cartão são conferidos também contra o cartão (`cardSideCandidates`).
- **Pagamento de fatura** no extrato de um banco conhecido escolhe sozinho o cartão desse banco quando é o único.
- **Conferência** (`src/lib/finance/reconcile.ts`, ação `loadReconcile`): aviso no alto do bloco comparando o total da fatura (ou o saldo mais recente) do print com o que o Zênite terá depois de importar (gravado + linhas marcadas). Verde quando bate, amarelo com a diferença. Substitui o aviso antigo "a soma lida não bate".
- **Vídeo:** `/importar-prints` aceita `.mp4`/`.mov` na pasta e tira quadros com o ffmpeg (2 por segundo, sem repetidos). Só no computador.
- **Testes:** `scripts/onda32-rules.test.mjs` e `scripts/reconcile.test.mjs`; 80/80. Conferido no app com leitura de teste e com a leitura real (saldo confere em 13/12), sem importar. Sem migração.
- **Dados convertidos (15/12/2026, com OK do dono):** o "Pix enviado" de 13/12 passou para o Cartão Inter e o par de transferência "Pix no crédito" foi apagado. Saldo da conta Inter (R$ 15,51), Saiu de dezembro e fatura de janeiro do Cartão Inter ficaram iguais.
- **Mesclada e enviada** na main em 15/12/2026.

### 3.39 Parcela de compra antiga na fatura (branch `fix-parcela-antiga`, mesclada na main em 15/12/2026)
- Spec `docs/superpowers/specs/2026-12-15-parcela-antiga-design.md`, plano `docs/superpowers/plans/2026-12-15-parcela-antiga.md`.
- **Problema:** a fatura aberta do Bradesco lista a parcela de compra antiga com a data da compra original e sem "parcela N/T"; a importação gravava como compra nova e duplicava a parcela já gravada (na data de fechamento).
- **Regra** (`src/lib/finance/old-installment.ts`): com cartão de ciclo conhecido, linha de gasto comum sem número de parcela e com data antes do período da fatura vira `kind: "old_installment"` (selo "Parcela de compra antiga"). Sem vencimento na leitura, ele é deduzido pelo ciclo (`inferDueDate`, fatura que contém a compra mais recente). Cartão sem ciclo: nada muda.
- **"Já existe"** (`findOldInstallmentDups`): parcela gravada (`installments > 1`) com a mesma primeira palavra de `merchantKey`, valor até R$ 0,10 de diferença e data até 35 dias do fechamento.
- **Sem nada gravado:** campos "Parcela __ de __" na revisão. Preenchidos, criam esta parcela e as seguintes; vazios, gravam só a parcela desta fatura, no fechamento, com " (parcela)" na descrição.
- Testes `scripts/parcela-antiga.test.mjs` (85 de 85 passam). Conferido no app com leitura inventada (sem importar). Sem migração.

### 3.40 Onda 33: rosca do Dashboard em anel fino (branch `onda33-rosca`, mesclada na main em 15/12/2026)
- Spec `docs/superpowers/specs/2026-12-15-rosca-anel-fino-design.md`, plano `docs/superpowers/plans/2026-12-15-rosca-anel-fino.md`. Referências: Budget Tracking (Cansaas), Module Bank, Qazyna e FinPay; guias Adobe Spectrum, PatternFly e Nuxt Charts.
- **Anel fino** (`src/components/dashboard/spend-donut.tsx`, agora Client Component): pontas redondas, respiro de 5° entre as fatias, trilho apagado, desenho de entrada em 700 ms. Geometria e selo em `src/lib/finance/donut.ts` (`donutArcs`, `incomeShare`), testes em `scripts/rosca.test.mjs` (88 de 88).
- **Centro:** "Saiu" e o total, com o selo "N% das receitas" (vermelho acima de 100%, verde até 100%, some sem receita). O Dashboard passa `income` ao componente.
- **Legenda em duas linhas** (nome inteiro, "valor · %" embaixo, sem quebrar). Fica ao lado do anel quando o card tem 300px ou mais (container query `@container`), embaixo quando estreita.
- **Destaque:** mouse ou foco numa linha ou fatia engrossa a fatia, apaga as outras e troca o centro para a categoria. No toque, o primeiro destaca e o segundo abre os lançamentos.
- Conferido no app (computador, card estreito, 375px com toque simulado). Sem migração.
- **Ajuste de 15/12/2026 (branch `rosca-centro-maior`, mesclada na main em 15/12/2026):** saiu o selo "% das receitas" (e `incomeShare`); "Saiu" 13px e valor 22px (19px acima de 8 caracteres); anel de 160px; legenda ao lado só com card de 340px ou mais, então no celular o anel fica centralizado e a legenda embaixo. Spec com seção "Ajuste de 15/12/2026".

### 3.41 Onda 34: desempenho sem mudar o visual (branch `desempenho`, mesclada na main em 15/12/2026)
- Spec `docs/superpowers/specs/2026-12-15-desempenho-design.md`, plano `docs/superpowers/plans/2026-12-15-desempenho.md`. Relatório com as medições na pasta de notas da sessão (`desempenho-relatorio-2026-12-15.md`).
- **Causa principal:** as funções da Vercel rodavam em `iad1` (Washington) e o banco fica em `sa-east-1` (São Paulo). Cada ida ao Supabase custava de 340 a 770 ms; de `gru1` custa de 12 a 45 ms. O Dashboard em produção esperava cerca de 2,2 s em fila.
- **Região:** `vercel.json` com `"regions": ["gru1"]` (Hobby permite uma região).
- **Middleware:** o matcher deixa de rodar em `sw.js`, `manifest.webmanifest`, `offline.html`, `pdf.worker.min.mjs` e imagens (cada um custava uma conferência de login).
- **Sessão uma vez por requisição:** `getAuthUser()` em `src/lib/auth/user.ts` (`cache()` do React). `requireUser`, `assertAdmin`, `getProfile` (também em `cache()`), o layout, o Dashboard, o Perfil e o admin usam ele. Layout e Dashboard buscam sessão, perfil e dados em paralelo (`Promise.all`).
- **Sem refresh repetido:** a Server Action com `revalidatePath` já devolve a tela nova; o `router.refresh()` depois dela montava a página uma segunda vez. Removido de 13 componentes de Finanças e de 11 do resto do app.
- **Refresh que ficam (de propósito):** `new-password-form` 1, `finance-header` 1, `import-modal` 1, `reset-finance-sheet` 1, `connect-bank` 1, `pluggy-connections` 2, `account-sheet` 1 (depois do `syncPluggyItem`), `google-import-button` 1. Ou são ações sem `revalidatePath`, ou mudam dados de várias telas de uma vez.
- **Testes de guarda** (`scripts/desempenho.test.mjs`): região `gru1`; o matcher deixa de fora os arquivos do PWA e pega as páginas; `auth.getUser(` só em `lib/auth/user.ts`, no middleware, no `google-identity` e em `app/api/**`; a lista de refresh permitidos acima.
- **Medido no dev (tempo de servidor, antes e depois):** Tarefas 101 a 152 para 71 a 141 ms; Calendário 290 a 358 para 130 a 210 ms; Finanças 332 a 509 para 244 a 289 ms; Dashboard cerca de 600 para 156 a 165 ms. Cada salvar faz agora uma só ida ao servidor (de 400 a 900 ms no dev, que roda daqui para `sa-east-1`).
- **Conferido no app:** criar, editar e excluir em Finanças (lançamento e conta a pagar), Tarefas, Calendário, Senhas e Sugestões, e salvar o Perfil. Itens "TESTE desempenho" apagados e o banco conferido sem nenhum.
- **Achado:** muitas navegações seguidas estouram o limite do Supabase Auth (429 `over_request_rate_limit`) e derrubam a sessão do localhost. Com a sessão por requisição isso fica mais raro, mas testes automáticos devem ter pausa entre cliques.
- Commits `7935495`, `4afe6d1`, `f2b9e96`, `e54fb50`, `0f39a53`, `cc535ae` (e o merge da `main`). Sem migração.
- **Conferido em produção (15/12/2026, depois do deploy):** `x-vercel-id` `gru1::gru1` nas páginas; nos logs do Supabase as chamadas do servidor (inclusive o cron de lembretes) passaram de `IAD` com 450 a 800 ms para `GRU` com 15 a 38 ms.

### 3.42 Infra: CLIs ligadas e limpeza da Vercel e do Supabase (15/12/2026, sem mudança de código)
- **Supabase:** CLI instalada e ligada; histórico de migrações reparado com `supabase migration repair` (6 registros avulsos do conector viraram "reverted", as 27 locais "applied"). Só a tabela de controle mudou, nenhum dado.
- **Vercel:** removida a integração Supabase da Vercel (tipo externo, sem recurso gerenciado), que levou 13 variáveis sem uso (`POSTGRES_*`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`).
- **Preview sem segredos:** 14 variáveis (Pluggy, Upstash, `CRON_SECRET`, VAPID privada e subject, `ADMIN_EMAIL`, Google, `SUPABASE_SECRET_KEY`, `APP_ENCRYPTION_KEY`) agora valem só em Produção. No Preview ficam só as `NEXT_PUBLIC_*`. Os previews do Dependabot continuam buildando, mas não acessam o banco nem os serviços reais.
- **Chaves antigas (JWT `anon` e `service_role`) desligadas no Supabase** em 15/12/2026 (Settings, API Keys, Legacy). Nada usava: código, `pg_cron` e 24 h de logs conferidos; o app só usa `sb_publishable` e `sb_secret`. Dá para religar no mesmo lugar.
- **Região padrão do projeto na Vercel:** `gru1` (antes `iad1`; o `vercel.json` já mandava).
- **Login com Google ligado (pendência da Onda 17):** provider Google ligado no Supabase com o cliente `619072094504-...` (o redirect do Supabase já estava no Google Cloud), **Allow manual linking** ligado, `https://assistente-pessoal-v2.vercel.app/**` na allowlist de Redirect URLs (o botão volta com `?next=`) e `NEXT_PUBLIC_GOOGLE_LOGIN_ON=1` na Vercel (Produção) e no `.env.local`. Testado pelo dono em 15/12/2026: funciona.
- **`APP_URL`** segue fora da Vercel (o Pluggy cai na `VERCEL_URL`).
- **Limpeza de usuários (15/12/2026, a pedido do dono):** as 8 contas de outras pessoas foram excluídas de `auth.users` (o cascade levou os dados de todas as tabelas) e as 3 fotos delas saíram do bucket `avatars`. O cadastro continua aberto: `danielleviana43@gmail.com` criou conta de novo pelo Google logo depois, e o dono decidiu deixá-la usar o app.
- **`.env.local` do PC refeito (15/12/2026):** estava só com o modelo. Preenchidos `SUPABASE_SECRET_KEY` (pela CLI), `APP_ENCRYPTION_KEY` (a mesma da produção, abre as senhas salvas), `ADMIN_EMAIL`, `VAPID_SUBJECT` e um `CRON_SECRET` só local. Pluggy tirado do PC (sem uso, nenhuma conexão nem em produção). Todas as variáveis da Vercel são "sensíveis": não dá para baixar, só colar.
- **Chaves regeradas (15/12/2026, valem em produção a partir do deploy seguinte):**
  - **Google:** segredo novo no cliente `619072094504-...` (o mesmo do login e do Calendário; o antigo foi desativado pelo dono). Testado contra a conexão do Calendário (renovou). Copiado do `.env.local` para a Vercel (`GOOGLE_CLIENT_SECRET` e `GOOGLE_CLIENT_ID`). Colado também no Supabase pelo dono (login com Google).
  - **VAPID:** par novo gerado (pública começa com `BF6VxiYq`), gravado no `.env.local` e na Vercel. No ar desde o deploy 8204df5 (15/12 às 20:57). As 12 inscrições antigas foram apagadas; cada aparelho precisa desativar e ativar as notificações de novo.
  - **Upstash removido da Vercel:** o banco tinha sido apagado no Upstash, e com as variáveis apontando para ele cada ação com limite (login, cadastro, senha, escritas de Finanças, upload) esperava 5 s pelo timeout da `@upstash/ratelimit` antes de liberar. Sem as variáveis o app pula o Redis na hora. Para religar: criar banco novo (grátis) e colar URL e token na Vercel e no `.env.local`.

### 3.43 Conta de demonstração com dados fictícios (15/12/2026, sem mudança no app)
- **Para que serve:** a conta `pedroviana.pinheiro@gmail.com` é a vitrine do app, para o dono mostrar todas as funções. Tudo nela é inventado.
- **O que tem:**
  - 4 contas: Itaú, Nubank, Inter e XP;
  - 3 cartões: Nubank Ultravioleta, Itaú Personnalité e Inter Gold, com fechamento e vencimento;
  - 253 lançamentos de 01/09 a 15/12/2026: salário, freelances, rendimentos, compras no cartão, 5 parceladas, estorno, transferências, faturas pagas até dezembro e 3 lançamentos "para revisar";
  - 13 contas a pagar e a receber, com 22 pagamentos marcados;
  - 51 eventos de nov/2026 a jan/2027, nas 6 categorias e com repetições;
  - 25 tarefas (8 concluídas) em 5 categorias;
  - 14 senhas fictícias, cifradas com a `APP_ENCRYPTION_KEY`, que é a mesma do `.env.local` e da produção.
- **Gerador:** `scripts/demo/seed_demo.py` (com `scripts/demo/enc.mjs` para cifrar as senhas).
  - Gera um SQL que roda pela CLI: `supabase db query --remote -f`.
  - Duas travas: só age no e-mail passado e para se a conta já tiver lançamentos ou eventos. Para refazer, apague antes os dados da conta demo.
- **Sem eventos de dia inteiro:** o formulário do app não cria esse tipo, e a tela mostraria "00:00". Todos os eventos têm horário.
- **Bug achado no caminho:** fatura paga com o valor exato aparecia como não paga. Corrigido na seção 3.44.

### 3.44 Fatura paga comparada em centavos (branch `fix-fatura-centavos`, mesclada na main e enviada em 15/12/2026)
- **Sintoma:** fatura paga com o valor exato aparecia como "Vence dd/mm" em vez de "Fatura paga". Na conta demo, Itaú e Nubank; no Resumo, ela ainda entrava em "fatura atual".
- **Causa:**
  - `buildCardInvoice` soma as compras em ponto flutuante, da mais nova para a mais antiga.
  - Nesses dois casos o total sai 2.295,8300000000004 e 2.621,0400000000004.
  - `invoiceStatus` comparava `pago >= fatura_mes` com os números crus.
  - Pode acontecer em qualquer conta.
- **Correção:** `src/lib/finance/invoice-status.ts` compara em centavos (`Math.round(v * 100)`), como `import-plan.ts`, `import-rows.ts` e `reconcile.ts` já faziam.
- **Teste:** `scripts/fatura-centavos.test.mjs`, 3 casos (95 testes no total). Spec `docs/superpowers/specs/2026-12-15-fatura-paga-centavos-design.md` e plano em `docs/superpowers/plans/`.
- **Conferido na conta demo:** os 3 cartões mostram "Fatura paga", e "fatura atual" no Resumo foi de R$ 4.916,87 para R$ 0,00. Sem migração e sem mudança visual.

### 3.45 Ondas 35 a 37: Academia (branch `onda35-academia`, mesclada e enviada em 16/12/2026)
- **Por quê:** o Hevy grátis limita fichas (4). A Academia dá fichas ilimitadas no visual imersivo do Zênite, sem rede social. Base de comportamento tirada do app real por adb (`D:\Projetos\Zenite\hevy-analise\observacoes.md`); nada de código, imagem ou lista copiada.
- **Specs:** `docs/superpowers/specs/2026-12-15-academia-etapa{1-base,2-treino-ao-vivo,3-historico}-design.md`. Planos em `docs/superpowers/plans/2026-12-15-academia-etapa{1,2}-*.md`. Prévia estática: `D:\Projetos\Zenite	estes-designcademia\previa.html`.
- **Etapa 1 (fichas):**
  - `/academia`: pastas recolhíveis e arrastáveis, fichas arrastáveis dentro da pasta, menu ⋯ (Editar, Duplicar, Mover para pasta, Excluir), "Sem pasta" por último, botão Começar.
  - `/academia/fichas/[id]` (ver e editar com Cancelar/Salvar e "Descartar alterações?") e `/academia/fichas/nova?pasta=`.
  - `/academia/exercicios`: 148 exercícios base + os do usuário, busca sem acento, filtros de grupo e equipamento, criar, editar, "Duplicar e editar" da base; excluir em uso só arquiva.
  - Menu: item Academia depois de Finanças (PC), primeiro em "Mais" (celular).
- **Etapa 2 (treino ao vivo):**
  - `/academia/treino?ficha=ID` ou `?livre=1` monta o treino no aparelho (`localStorage`, chave por usuário) e segue em `/academia/treino`.
  - Tabela Série | Anterior | Kg | Reps | ✓, sugestão em cinza (última vez, senão a ficha), ✓ usa a sugestão, teclado próprio no celular, descanso padrão 90 s (ajustável, salvo em `gym_settings`) com bipe, vibração e fim em horário absoluto, tela acesa (Wake Lock), recordes 🏆.
  - Concluir: "Salvar treino", envio idempotente por `client_id`; sem internet vai para a fila e é reenviado ao abrir o app ou quando a conexão volta. Depois oferece "Atualizar a ficha?" ou "Salvar como ficha nova?". Tela final `/academia/treino/concluido`.
  - Faixa "Treino em andamento": celular acima da barra, PC no rodapé da barra lateral. Ação rápida "Iniciar treino" (`/academia?iniciar=1`).
- **Etapa 3 (histórico):** `/academia/historico` (por mês, 20 por vez), `/academia/historico/[id]` (editar via `gym_update_workout`, excluir), `/academia/exercicios/[id]` (maior carga, melhores reps por carga, últimas 10 vezes). Recordes são calculados (não gravados), então editar ou excluir recalcula.
- **Dados:** migrações `20260701000027_gym.sql` (exercícios, pastas, fichas, `gym_save_routine`, seed), `..._28_gym_workouts.sql` (treinos, `gym_save_workout`, `gym_settings`), `..._29_gym_edit.sql` (`gym_update_workout`). Todas aplicadas e testadas por SQL com rollback.
- **Código:** `src/lib/gym/*` (regras puras), `src/lib/{data,actions,validation}/gym.ts`, `src/components/gym/**`, `src/types/gym.ts`. Testes `scripts/academia-{base,treino,historico}.test.mjs`.
- **Ajuste após a conferência (16/12/2026):** a tela `/academia` perdeu a faixa de números (Fichas, Pastas, Meus exercícios); as fichas vêm logo abaixo do título, "Iniciar treino vazio" foi para o fim e a biblioteca abre pelo botão "Exercícios" do topo.
- **Lista ampliada (16/12/2026):** migração `20260701000030_gym_more_exercises.sql` levou a lista base de 148 para 431 exercícios (só musculação; só acrescenta, `on conflict do nothing`). Gerador em `scripts/academia/gerar-exercicios-0030.py`. Rodada no banco e mesclada (merge b8e9298).
- **Pendente do dono:** testar bipe, vibração e tela acesa num treino real no celular.

### 3.46 Melhorias da Academia (branch `academia-melhorias`, mesclada e enviada em 16/12/2026, merge b569561)
- **Por quê:** análise crítica do app de treino; o dono escolheu 11 melhorias. Spec `docs/superpowers/specs/2026-12-16-academia-melhorias-design.md`, plano `docs/superpowers/plans/2026-12-16-academia-melhorias.md`.
- **Histórico e recordes no banco:** migração `20260701000031_gym_stats.sql` (rodada em 16/12/2026): `gym_settings.weekly_goal` (padrão 5) e as funções `gym_history_summary`, `gym_workout_records`, `gym_exercise_bests`, `gym_exercise_sessions`, `gym_week_counts`. Acaba o corte de 1000 linhas do Supabase. Paridade SQL x TS testada com treinos sintéticos e rollback.
- **Telas por partes:** histórico pagina de 20 em 20 ("Carregar mais", cursor `started_at`+`id`), mês só com o mês atual, página do exercício só com recordes e 10 últimas vezes.
- **Tela Evolução** (`/academia/evolucao`, botão no topo da Academia): sequência de semanas batendo a meta, meta semanal escolhida (1 a 14, - e +), séries por músculo da semana (15 barras na cor da região, faixa 10 a 20, apoio vale 0,5, setas de semana) e calendário do mês (toque abre o treino). Regras em `src/lib/gym/stats.ts`.
- **Bonequinhos:** `src/lib/gym/figure/{poses,pick,render}.ts` desenham em SVG o boneco fazendo o exercício (52 posturas escolhidas pelo nome e aparelho, senão pelo músculo), músculo principal na cor da região e apoio mais claro. Cores: Peito vermelho, Costas azul, Ombros laranja, Braços roxo, Abdômen amarelo, Pernas verde (`REGION_COLOR` em `constants.ts`). Substitui o círculo com sigla em todas as listas; grande na página do exercício e no detalhe. Galeria dos 431: `docs/academia/galeria-bonequinhos.html` (gerada por `scripts/academia/galeria-bonequinhos.mjs`).
- **Conclusão:** bloco "Comparado com a última vez" (mesma ficha: volume, séries, repetições, duração) e confete com vibração quando há recorde (`celebrate.tsx`, sem dependência nova).
- **Busca com sinônimos:** `src/lib/gym/synonyms.ts` (inglês e apelidos: bench, rdl, hip thrust, gêmeos...); a busca também olha o grupo muscular e o aparelho.
- **Sem internet:** `/academia/treino` carrega todas as fichas e o aparelho escolhe a do `?ficha`. O `public/sw.js` (v2) guarda as páginas da Academia (rede primeiro, cópia sem internet), pré-carrega `/academia` e `/academia/treino` com seus arquivos a cada 30 min (`src/lib/pwa/offline.ts`) e apaga tudo ao Sair. Testado em Chromium à parte (9/9); o navegador embutido do app não registra service worker.
- **Outros:** botão Fundo saiu da Academia; telas vazias da Academia sem lottie (ícone no lugar; `GlassEmpty` aceita `icon`); editar uma série já marcada refaz o recorde.
- **Teste logado (PC e 390 px):** 24 treinos TESTE e uma ficha TESTE criados, conferidos (paginação, recordes, comparação, Evolução, calendário, sinônimos) e apagados; meta voltou a 5.
- **Pendente do dono:** conferir no celular o treino sem internet (abrir a Academia uma vez com internet, depois em modo avião tocar Começar).
- **Fora do escopo, anotado:** as telas vazias das outras áreas ainda chamam o lottie (arquivo não existe e o wasm é bloqueado pela CSP), gerando erros no console.

### 3.47 Onda 38: bonecos com músculos, etapa 1 (branch `onda38-bonecos`, mesclada e enviada em 16/12/2026, merge ef02742)
- **Por quê:** o dono quis bonecos mais bem acabados, com o formato dos músculos, e notou que exercícios diferentes tinham o mesmo desenho (rosca: 28 com a mesma pose). Spec `docs/superpowers/specs/2026-12-16-academia-bonecos-musculos-design.md`, plano `docs/superpowers/plans/2026-12-16-academia-bonecos-musculos.md`. Sem Blender (SVG feito no código).
- **Arte:** `src/lib/gym/figure/body.ts` desenha o corpo por peças (tronco, braço, antebraço, mão, coxa, canela, pé) em 3 vistas (frente, costas, perfil), com os músculos desenhados (deltoide, peitoral, bíceps, tríceps, abdômen, oblíquos, dorsal, trapézio, glúteo, quadríceps, posterior, panturrilha...). Corpo opaco com contorno só por fora (duas passadas, sem costura nas juntas). Músculo principal na cor da região, apoio na mesma cor a 45%.
- **Poses:** `poses.ts` tem 117 poses, cada uma com vista e dois quadros (início e pico), pesquisadas na execução real (fontes no spec). `pick.ts` escolhe pelo nome e aparelho: 115 poses em uso nos 431 exercícios, nenhuma com mais de 12. Ex.: rosca direta, martelo, inversa, Scott, inclinada, concentrada, arrastada, bayesiana, Zottman e spider têm cada uma o seu desenho. `render.ts` monta o SVG (`renderFigure(ex, t)`, `figureRig`, `figureSvg` com cache no pico); `anchor` mantém o pé ou a mão parados no movimento.
- **Peso da página:** a arte das peças fica uma vez só por página (`figureSprite()`, colocado em `src/app/(app)/academia/layout.tsx`); cada boneco só aponta para ela com `<use>` e passa as cores por variável CSS (`--zf-<músculo>` e `--zf-<músculo>-o` para o apoio). Boneco de ~25 KB caiu para ~4 KB; a biblioteca foi de 10,8 MB para 2,3 MB de HTML. **Boneco fora da Academia precisa do sprite na página**, senão aparece vazio.
- **Animação:** só na página do exercício (`exercise-detail.tsx` e `history/exercise-page-view.tsx`, `ExerciseAvatar animate`). Ciclo de 2,4 s com pausa no pico, para com a aba oculta e respeita "reduzir movimento" (aí fica parado no pico). As listas continuam com o desenho parado no pico.
- **Testes:** `scripts/bonecos.test.mjs` (431 exercícios com pose válida, 9 casos-chave, limite de 12 por pose, arte por vista, cores, quadros diferentes, sem NaN) + `scripts/academia-bonequinhos.test.mjs` atualizado. 155 testes passando, build ok. Galeria refeita: `docs/academia/galeria-bonequinhos.html`.
- **Conferido logado (produção local, 445 px):** biblioteca com cada rosca diferente, página da Rosca Bayesiana animando. O navegador embutido estava com "reduzir movimento" ligado (vem do Windows); com ele ligado o boneco fica parado, como planejado.
- **Etapa 2 (depois do aval da etapa 1 no app):** poses próprias para os exercícios que ainda usam pose genérica parada (antebraço, glúteo, lombar, abdução, carregada etc.).

### 3.48 Bonecos maiores nas listas (branch `onda38-tamanho`, mesclada e enviada em 16/12/2026, merge 68d85e2)
- **Por quê:** o dono achou os bonecos difíceis de ver nas listas. Viu fundo branco na prévia e preferiu manter o fundo escuro; entre cinco tamanhos escolheu **56 px com o boneco ajustado ao corpo**. Registro no spec dos bonecos (seção "Ajuste depois da etapa 1") e plano `docs/superpowers/plans/2026-12-16-academia-bonecos-tamanho.md`.
- **Como:** `ExerciseAvatar` tamanho `md` foi de 44 para 56 px (`h-14 w-14 rounded-[20px]`) e, em `sm` e `md`, usa `figureSvg(ex, true)`: o `viewBox` vira um quadrado em volta do corpo nos quadros de início e pico (`bodyBox` em `render.ts`, folga `FIT_PAD` 3,6). Chão, aparelho e cabos ficam cortados na borda; cada exercício tem a sua escala. A página do exercício (112 px, animada) continua no quadro inteiro.
- **Vale para todas as listas:** biblioteca, ficha, treino e histórico.
- **Testes:** novo caso em `scripts/bonecos.test.mjs` (quadro quadrado entre 12 e 64 para os 431, página no quadro inteiro, deitado cresce). 157 testes passando, build ok. Conferido logado em produção local (biblioteca e ficha).

### 3.49 Onda 39: teclado no celular (branch `onda39-teclado`, mesclada na main em 16/12/2026, merge 7c5d042)
- **Por quê:** no iPhone (app instalado), abrir "Novo evento" fazia a gaveta sumir por cima da tela (print do dono, 16/12). A Vaul (`repositionInputs`, ligado por padrão) subia a gaveta e o Safari também deslocava a tela: os dois empurrões somavam. O `autoFocus` do Título abria o teclado no meio da animação. No Android a tela não encolhia (faltava `interactiveWidget`). Spec `docs/superpowers/specs/2026-12-16-teclado-celular-design.md`, plano `docs/superpowers/plans/2026-12-16-teclado-celular.md`.
- **Conta do teclado:** `src/lib/keyboard.ts` (`keyboardInset`, `isKeyboardOpen` com queda mínima de 150 px, `isEditableTarget`), testada em `scripts/teclado.test.mjs`.
- **Vigia único:** `src/components/layout/keyboard-watcher.tsx`, montado no layout raiz. Ouve `visualViewport` (resize e scroll) e foco, e grava no `<html>` `--kb`, `--vvh` e `data-keyboard="open"`.
- **Gaveta do celular** (`MobileSheet` em `glass-sheet.tsx`): `repositionInputs={false}`, `bottom: var(--kb)`, altura máxima pelo espaço acima do teclado, folga de baixo menor com o teclado aberto (`data-keyboard-pad`) e o campo tocado rola para a vista. Sem `transition` inline, porque ela apagaria a animação de entrada da Vaul.
- **Barras somem com o teclado** (`data-hide-on-keyboard`, regra fora de `@layer` em `globals.css`): barra de baixo, faixa verde do treino e a base de descanso do treino (o teclado numérico próprio continua).
- **Teclado só ao tocar no celular:** `useDesktopAutofocus()` em 11 janelas (evento, conta, conta a pagar, cartão, lançamento, exercício, pasta, rotina, senha, tarefa, busca do seletor). Os 3 campos que só aparecem depois de um toque (renomear parcela, editar e criar categoria) mantêm o foco automático.
- **Android e altura:** `viewport.interactiveWidget = "resizes-content"`; `min-h-screen` virou `min-h-dvh` no layout do app e nas telas de login, cadastro e senha.
- **Conferido no navegador (390x844, conta real, nada salvo):** iPhone simulado (teclado de 336 px, com e sem deslocamento de 120 px) e Android simulado (tela de 480 px) em Novo evento, Nova tarefa e Novo lançamento: a gaveta encosta no teclado, o Salvar fica visível, a barra some e volta, e o teclado não abre sozinho. No computador o Título continua recebendo foco.
- **Testado pelo dono no iPhone** numa versão de teste (preview da Vercel, 16/12/2026): funcionou. Falta conferir num Android quando houver um à mão.

### 3.50 Ajustes da tela de treino (branch `academia-treino-ajustes`, mesclada e enviada em 16/12/2026)
- **Por quê:** primeiro treino real do dono no iPhone (prints de 16/12): teclado numérico, faixa de descanso e barra de baixo ficavam no meio da tela e não acompanhavam a rolagem; queria descartar com facilidade, concluir sem subir a tela e separação entre séries marcadas. Spec `docs/superpowers/specs/2026-12-16-treino-ajustes-design.md`.
- **Barras presas ao fim da tela:** `fixedShift` em `src/lib/keyboard.ts` (testado em `scripts/teclado.test.mjs`); o `KeyboardWatcher` grava `--vv-shift` e, quando o teclado do sistema fecha, rola para a mesma posição para o iOS realinhar. Barras com `data-anchor-bottom` (regra em `globals.css`): barra de baixo, faixa verde do treino e base de descanso e teclado do treino.
- **Sobra no fim do treino:** depois que o teclado numérico abre, a sobra de baixo fica (não encolhe 300 px de uma vez, o que desalinhava as barras no iPhone).
- **Concluir e descartar:** botão verde "Concluir treino" e "Descartar treino" no fim da lista; "Descartar" também na janela "Salvar treino". Descartar só apaga o treino do aparelho (nada vai ao banco nem ao histórico).
- **Séries:** 4 px de espaço entre as linhas, inclusive as marcadas em verde.
- **Teste:** 166 testes e build ok; conferido pelo dono no iPhone na versão de teste da Vercel.

### 3.51 Painel do celular (branch `painel-celular`, mesclada e enviada em 22/12/2026)
- **Por quê:** o TelaDois (celular ao lado do PC) mostra os compromissos de hoje e as tarefas pendentes, só leitura. Plano `docs/superpowers/plans/2026-12-22-painel-do-celular.md`.
- **Código:** cartão "Painel do celular" no Perfil gera um código `https://<endereço>/api/painel#<chave>`. Uma chave por conta; o banco guarda só o SHA-256 (`panel_keys`, migração `0032`, com RLS). Trocar ou cancelar vale na hora.
- **Rota:** `GET /api/painel` com `Authorization: Bearer`, limite de 60 por minuto por IP e `no-store`. 401 = chave errada ou cancelada; 503 ou 429 = tentar depois. Lê com service role, sempre filtrando por `user_id`. Está em `PUBLIC_PREFIXES`.
- **Regra do dia:** `src/lib/panel/day.ts`. A repetição de eventos saiu de `push/reminders.ts` para `src/lib/calendar/occurs.ts`, sem mudar os lembretes. Limite conhecido: evento que passa da meia-noite só conta no dia em que começa, como no calendário.
- **Cuidado aprendido na revisão:** `await confirm()` nunca vai dentro do `start` do `useTransition`: a janela não abre e os botões travam.

### 3.52 Revisão pela lista do cofre (branch `revisao-app`, mesclada e enviada em 27/12/2026)
- **Por quê:** aplicar no Zênite a nota `Dev/revisao-de-app.md` do cofre. Plano com a auditoria: `docs/superpowers/plans/2026-12-27-revisao-checklist.md`.
- **Conferido no ar (só leitura):** contagens e soma dos lançamentos iguais antes e depois da migração, lembretes respondendo 200, contador gravando, CSP nova, telas públicas e página sem internet no Chrome. As telas de dentro não foram abertas na conta do dono (Chrome fechado).
- **Migração `0033` (aplicada em 27/12/2026, antes do código):** contador de tentativas (`rate_limits` + `rate_hit`), políticas que conferem o dono de conta, cartão e categoria citados, índices que faltavam, `client_key` (lançamentos, contas, tarefas, eventos) e `reorder_tasks`. O código novo depende dela para salvar lançamento, conta, evento e tarefa.
- **Limite de tentativas** agora no próprio banco, sem Upstash: senha 8 por conta e rede e 40 por rede a cada 15 minutos. Falha do contador libera (fail-open).
- **CSP por resposta** (`src/lib/csp.ts`, posta pelo `src/lib/supabase/middleware.ts`): script só com o código da resposta. Script inline novo precisa do `x-nonce`. Toda página é dinâmica por causa disso.
- **Mensagens de erro:** texto para a pessoa vai em `UserError` (`src/lib/errors.ts`) e a tela lê com `errorText`. Um `throw new Error("...")` comum chega em inglês na produção. Validação com `parseInput`.
- **Rascunhos:** `useDraft` (`src/hooks/use-draft.ts`) em tarefa, evento, lançamento, conta, sugestão e ficha. Sete dias, por conta, somem ao salvar, cancelar ou sair. O Cofre fica de fora.
- **Registro reenviado não duplica:** `useDraft` dá a `retryKey()` e o banco tem `client_key` em lançamentos (inclusive pagar fatura), contas, tarefas e eventos. Depois de uma tentativa o rascunho guarda tudo, até a data automática.
- **Sair** só limpa o aparelho depois que o servidor confirma. Sem internet, avisa e mantém a conta aberta.
- **`revisor-final`:** todos os achados conferidos e os confirmados corrigidos (pagar fatura em dobro, Sair sem internet, espera de 25 s com o login fora do ar, virada de data, índice do Pluggy, CSP em caminhos de imagem, tarefa/evento/conta sem chave). O que resta depende do painel do Supabase, ver abaixo.
- **Depende do dono:** no painel do Supabase (Authentication), senha mínima 8, proteção contra senha vazada e limites de login. A API de login do Supabase é pública e não passa pelo contador do app. Falta testar no iPhone e num Android de verdade.
- **Fora de propósito:** rascunho no cadastro; propostas visuais (arte nas telas vazias, e-mail como botão no login, menu que encolhe ao rolar, microinterações).
- **Consultas que somam tudo** usam `fetchAll`: a API corta em 1000 linhas sem avisar.
- **Testar build local** com `npm run build`: `npx next build` pula a cópia do leitor de PDF.

## 4. PENDÊNCIAS que dependem de você (fora do código)

- **Onda 34 (desempenho):** região conferida em produção. Vale o dono sentir no uso do dia a dia (celular e PC). Melhorias que ficaram fora: esqueletos de carregamento, Finanças com menos esperas em fila, menos JS no cliente e ligar o Speed Insights (mudar o banco de região não é preciso).

> **Roteiro combinado com o dono em 2026-12-07 (só começa quando ele mandar seguir):**
> - **Redesign das demais áreas no padrão do Dashboard da Onda 22** (o dono gostou muito do Dashboard:
>   relógio e saudação, cards de vidro sobre a foto, KPIs sem gráfico). **Feito na Onda 23** (Calendário, Tarefas,
>   Senhas, Sugestões, Perfil e telas de login, ver 3.27, na `main`). **Finanças feita na Onda 25 (ver 3.29),
>   mesclada na `main` e enviada ao GitHub, com as migrações rodadas.**
> - **Finanças é um projeto à parte, não só visual.** Antes de desenhar: pesquisar outros apps e sites de
>   finanças para ver como funcionam e qual a lógica deles; montar primeiro alguns exemplos de design já
>   funcionando com base nessas inspirações; só depois seguir com a implementação. Vai ter bastante
>   mudança de lógica, mas muita coisa da lógica atual (lançamentos, cartões, faturas, categorias com limite,
>   Pluggy) pode ser aproveitada: mapear o que fica e o que muda antes de propor.
> - Cada etapa passa pelo fluxo do CLAUDE.md (brainstorming, spec, plano, visualização, implementação).

> **Atualização 2026-12-07 (Onda 22, fundo imersivo):**
> - **Testar à mão o envio de foto própria** (Perfil > Aparência): enviar, recarregar, enviar outra e
>   conferir que sobra um só arquivo em `storage.objects` do bucket `backgrounds`; voltar a um preset e
>   a "Sua foto"; e confirmar que outra conta não escreve na pasta da primeira.
> - **Migração `20260701000022_storage_hardening.sql`** (revisão final, I2, aprovada pelo dono): troca a leitura
>   aberta (`bg_public_read`, `avatar_public_read`, `sugg_public_read`, que deixavam qualquer visitante listar as
>   pastas de todos) por leitura só da própria pasta, e põe 5 MB e só imagem no bucket `backgrounds`. **Já aplicada em 2026-12-07** pelo conector do Supabase e conferida (12 policies, limites nos 3 buckets, URL pública do avatar responde 200, listar sem login volta vazio).

> **Atualização 2026-08-18 (Onda 21, horário e lembrete na tarefa):**
> - **Rodar `supabase/migrations/20260701000020_task_time_reminder.sql`** no Supabase → SQL Editor.
>   Sem ela, a tarefa continua salvando, mas **hora e lembrete são descartados na gravação**
>   (o `writeTolerant` tira as colunas que o banco não conhece, de propósito, para não quebrar o app).
> - **Conferir as telas logado.** Aqui não deu: o app exige login do Supabase e eu não entro em
>   conta sua. O que olhar: criar tarefa com data e hora e ver o horário na lista e no dashboard;
>   clicar numa tarefa de título longo e conferir o detalhe; clicar no círculo de concluir, no lápis
>   e na lixeira e confirmar que **não** abrem o detalhe; arrastar pela alça e ver que a ordem muda
>   sem abrir nada.
> - **O lembrete só chega se o `pg_cron` estiver ativo** (item 1 abaixo, que segue pendente desde a
>   Onda 7). Isso vale para tarefa e para evento; não é efeito da Onda 21.

> **Atualização 2026-07-23 (Onda 8):**
> - **#25 login Google (pendente):** o `deleted_client` é mismatch de Client ID. Trocar, na **Vercel** e no
>   **`.env.local`**, o `GOOGLE_CLIENT_ID` para `619072094504-n254m80n7tm4rmgm5ir3mb5lmpue12to.apps.googleusercontent.com`
>   e o `GOOGLE_CLIENT_SECRET` para o segredo desse cliente (se não tiver o valor, gerar novo em "+ Add secret"
>   no Google Cloud). Depois redeploy + reiniciar o dev. Testar em aba anônima.
> - **Migração `0014_task_categories` (#29): JÁ RODADA** pelo dono.
> - As migrações `0012_suggestion_images` e `0013_push` e o operacional do push podem já ter sido resolvidos
>   pelo dono (as chaves VAPID/CRON estão no `.env.local`); confirmar se necessário.

1. **Notificações push (#10) — operacional (senão não funciona):**
   a) `npx web-push generate-vapid-keys` → setar no Vercel **e** `.env.local`: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
      `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:...`), e um `CRON_SECRET` qualquer.
   b) Rodar `supabase/migrations/20260701000013_push.sql`.
   c) Habilitar `pg_cron` e `pg_net` (Supabase → Database → Extensions) e rodar `supabase/pgcron_reminders.sql`
      (com `<APP_URL>` e `<CRON_SECRET>` preenchidos). *Validar: /perfil → "Ativar notificações"; criar evento
      em ~2 min com "avisar 1 min antes"; o push deve chegar.*
2. **Sugestões (#17) — rodar `supabase/migrations/20260701000012_suggestion_images.sql`** no Supabase → SQL
   Editor. Sem ela, anexar imagem na sugestão dá erro (coluna `image_urls` não existe).
3. **Verificar no ar a Onda 6** (fonte #3, sidebar #20, alinhamento #23, agenda #18) — não deu pra conferir
   por screenshot aqui. Se o zero da fonte não agradar, é troca de 1 linha em `layout.tsx`.
4. **Sugestões — no `/admin/sugestoes`:** excluir a **#19** e a **#22**; marcar como "feito" as entregues
   (todas as sugestões abertas foram implementadas — ondas 1–7).
5. **Recuperação de senha (#14) — configurar no Supabase → Authentication → URL Configuration:** conferir a
   **Site URL** (domínio Vercel) e adicionar aos **Redirect URLs** o `…/api/auth/callback` (produção) **e**
   `http://localhost:3000/api/auth/callback` (local). Sem isso o link do e-mail cai no Site URL e o fluxo
   quebra. Os e-mails saem pelo SMTP padrão do Supabase (limite baixo no free — ok p/ uso pessoal).
   *Confirmar: em /login → "Esqueceu a senha?" → pedir reset → abrir o link no mesmo dispositivo → definir
   nova senha → cai logado. E em /perfil → "Trocar senha".*
- (Já feitos: #9 Google em produção; env do Admin na Vercel; rotação da SUPABASE_SECRET_KEY; migrações
  0000–0011 rodadas.)

> **Atualização 2026-08-03 (Onda 18, redesign visual clean):**
> 1. **Conferência visual manual, destaque: NENHUMA tela foi vista por olho humano desde o
>    redesign.** A onda mudou cor, raio e fonte de superfície de toda rota do app, nos dois
>    temas. Não deu pra fazer nesta sessão porque o app exige login no Supabase e a sessão não
>    tem credenciais. Percorrer todas as rotas em claro e escuro, desktop e celular, e no app
>    instalado (Capacitor) conferir especificamente safe-area, teclado e overscroll (o shell do
>    mobile não mudou de estrutura nesta onda, mas a pele mudou em cima dele).
> 2. **Indicadores de Entradas/Despesas/Faturas sumiram da aba "Visão geral" de Finanças.** Eles
>    moravam dentro do painel expansível do `AccountsSummary`, que a Task 14 moveu para a aba
>    "Cartões" (é a única porta de criação de conta do app). Decidir se os três números voltam
>    como um card próprio na Visão geral ou se ficam só em Cartões.
> 3. **Avatares de marca caem todos na inicial.** `src/lib/finance/brands.ts` nasce com o mapa
>    `BRANDS` vazio de propósito (nenhum SVG de marca real foi fabricado). Para ativar: soltar os
>    arquivos `.svg` em `public/brands/<slug>.svg` e acrescentar a palavra-chave correspondente no
>    mapa (formato já documentado no arquivo).
> 4. **`SearchInput` (componente da Fase C) foi criado mas não tem uso.** A seção de transações
>    de Finanças não tem busca textual hoje, só filtro por tipo; criar essa busca é feature nova,
>    não redesign, e ficou fora desta onda de propósito.
> 5. **Demais telas ainda não migraram para os componentes novos.** Dashboard, Calendário,
>    Tarefas, Senhas, Sugestões, Perfil e Admin herdaram os tokens (cor/raio/fonte) automaticamente
>    por serem CSS global, mas continuam com os componentes antigos (cards manuscritos, sem
>    `DataTable`/`PanelHeader`/etc.). Migrar essas telas para o sistema novo é onda futura.

> **Atualização 2026-08-05 (Onda 19, carteira de cartões):**
> 1. **Conferência visual manual, destaque: NENHUMA tela da carteira foi vista por olho
>    humano.** Percorrer a aba Cartões nos dois temas, em desktop e celular: leque, botão de
>    ver todos, grade, cartão aberto, fileira rolável, edição de categoria e de título de
>    parcelamento. Não deu pra fazer nesta sessão porque o app exige login no Supabase e a
>    sessão não tem credenciais. No app instalado (Capacitor), conferir também que a carteira
>    responde ao toque e que o scroll da fileira não briga com o scroll da página.
> 2. **Os valores de fatura mudaram ao ligar o ciclo real.** Conferir o Dashboard e o rail
>    contra o app do banco, cartão por cartão, para cada cartão com `closing_day`/`due_day`
>    preenchidos.
> 3. **`public/banks/renner.png` não existe.** Enquanto isso o cartão Renner cai no fallback
>    de cor em vez do logo do banco.
> 4. **Os 5 SVGs de bandeira em `public/networks/` não existem** (`visa`, `mastercard`,
>    `elo`, `amex`, `hipercard`). Até chegarem, a bandeira sai como rótulo de texto. Ao
>    adicionar cada arquivo, acrescentar a entrada em `NETWORK_SVG` (`src/components/finance/
>    card-art.tsx`).
> 5. **Dez das treze cores de emissor novas são estimativa, não fonte oficial** (as de menor
>    confiança: NG Cash, Ton e Iugu). Corrigir é trocar o hex em `scripts/gen-banks.mjs` e
>    rodar o gerador de novo.
> 6. **Renomear parcelamento e trocar categoria de movimentação nunca foram testados contra
>    dados reais**, só por leitura de código e `npm run build`.

> **Atualização 2026-08-06 (Onda 20, categoria no pagamento de fatura):**
> 1. **Comparar antes e depois, cartão por cartão e mês por mês.** A lista completa do que
>    sobe ou desce pelo mesmo valor (a soma dos pagamentos de fatura já lançados no mês):
>    - No Dashboard: "Despesas" (card de estatística) **e "Saldo do mês"** (mesmo card e
>      rodapé do painel de Finanças, `src/app/(app)/page.tsx`) **cai** por esse valor. Este é
>      o efeito mais visível da onda (o número que mais chama atenção ao abrir o app);
>      esperar por ele antes de estranhar o saldo mais baixo.
>    - Na aba Finanças: total do donut de categorias e a barra do mês corrente no gráfico de
>      saídas.
>    - Na aba Contas: o indicador "Despesas" dentro do `AccountsSummary`
>      (`src/components/finance/accounts-summary.tsx`) também sobe, mesmo total.
>    - Fatura, limite e disponível de cada cartão (aba Cartões) devem ter ficado **exatamente
>      iguais**; se algum desses três mudou, é bug, avisar antes de usar.
> 2. **Categorizar os pagamentos de fatura já lançados, com cuidado com limite mensal.** Eles
>    não têm categoria (o campo estava escondido antes desta onda) e aparecem como "Sem
>    categoria" no donut. Não houve migração de histórico, por decisão sua; entrar em cada
>    lançamento de pagamento e escolher a categoria manualmente. **Evitar categoria com limite
>    mensal definido**: o medidor da categoria (`category-legend.tsx`) passa a contar o valor
>    do pagamento junto com as compras normais, então uma categoria com limite pode aparecer
>    estourada sem gasto real ter mudado (detalhe e exemplo numérico na seção 3.23).
> 3. **Pagamento importado do extrato continua sem categoria.** Ao importar extrato com
>    pagamento de fatura, categorizar manualmente depois da importação; a importação em si não
>    mudou nesta onda.
> 4. **Atenção para quem for reverter:** `rg is_card_payment` acha um quarto lugar,
>    `getSubscriptions` (`src/lib/data/finance.ts`, `.eq("is_card_payment", false)`), além dos
>    três agregados da Task 2. **Aquele filtro é o detector de assinatura recorrente e fica como
>    está, de propósito**; não faz parte da dupla contagem e não deve ser tocado ao reverter a
>    Onda 20 (reverter é só voltar a excluir `is_card_payment` nos três agregados de 3.23).

## 5. Regras de ouro / convenções
- **Arquitetura:** Server Components **leem** (`src/lib/data/*`); Server Actions **mutam** (`src/lib/actions/*`,
  `"use server"`, Zod em `src/lib/validation/*`, `user_id` via `requireUser()`, `revalidatePath`, sem `router.refresh()` depois). Tipos em
  `src/types/*`. **RLS `own_rows`** em toda tabela. Sem `any`. Componentes pequenos, regra de negócio fora do JSX.
- **Sessão no servidor sempre por `getAuthUser()`** (`src/lib/auth/user.ts`, uma ida ao Supabase por requisição). Não chame `supabase.auth.getUser()` direto em página, layout ou action; o teste `scripts/desempenho.test.mjs` barra.
- **Service role** (bypassa RLS): só em `lib/supabase/admin.ts` (`server-only`), **sempre** após `assertAdmin()`.
- **Datas:** fuso SP fixo via `src/lib/dates.ts` (nunca `toISOString().split`). **Dinheiro:** `src/lib/money.ts`
  (`formatBRL`/`parseBRL`). **Cripto:** `src/lib/crypto.ts` (AES-256-GCM, `APP_ENCRYPTION_KEY` — se perder,
  senhas/tokens irrecuperáveis).
- **Janelas:** usar `GlassSheet` de `@/components/immersive` (portal; diálogo no PC, gaveta no celular), com
  `SheetFooter` e `useConfirm`. O antigo `components/ui/modal.tsx` foi apagado na Onda 25.
- **Uploads de imagem:** redimensionar no cliente com `resizeImage` (`lib/images.ts`) e subir via `uploadImageFile`
  (`lib/storage/upload.ts`); limite de Server Action = 4MB (`next.config.ts`).
- **Finanças (modelo):** compra no cartão não mexe no saldo (bank_id null) e vira fatura; `is_card_payment` abate
  fatura e sai da conta; **parcelamento** = N linhas por mês de fatura (`installments`/`installment_no`/
  `purchase_group`); **transferência** = 2 linhas (`is_transfer`/`transfer_group`), fora de receita/despesa.
  Compras parceladas e transferências **excluem-se** dos totais/categoria; ambas ajustam saldos.

## 6. Backlog — "Minor" deferidos (opcionais)
- `Modal` sem focus-trap/`role="dialog"`/aria (a11y). · `resizeImage` rejeita em erro de leitura (callers têm
  try/catch). · Cartão `openEdit`: checagem truthy trata `0` como vazio. · Exclusões usam `confirm()` nativo. ·
  Editar 1 parcela desalinha o grupo. · Bucket `suggestions`/`avatars` sem policy de `update` (inerte, path com
  `Date.now()`). · `defaultDate` (finanças) poderia reusar `monthBounds().start`.

- **Ideia para depois (pedida em 15/12/2026, precisa de brainstorm próprio):** subcategorias dentro de uma categoria de gasto (ex.: dentro de Lazer, "Esportes e atividade física" e "Viagens").

## 7. Documentos no repo
- `AGENTS.md` / `CLAUDE.md` (instruções), `CONTEXT.md` (contexto histórico detalhado).
- `docs/superpowers/specs/` e `docs/superpowers/plans/` — todos os specs e planos por onda/feature.
- `.superpowers/sdd/progress.md` — ledger da última execução por subagentes (não versionado).
