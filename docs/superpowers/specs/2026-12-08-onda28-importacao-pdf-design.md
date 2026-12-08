# Onda 28: importação de extrato e fatura em PDF, com categoria pelo histórico

Data: 08/12/2026. Branch: `onda28-importacao-pdf`.

## Objetivo

Importar lançamentos a partir dos PDFs que o dono realmente tem (extrato de conta e fatura de cartão do
Bradesco e do Inter), categorizar pelo que ele já categorizou antes e mandar para "Para revisar" só o que
precisa de atenção. Tudo gratuito e sem enviar o PDF para fora do navegador.

## Decisões (com o porquê e o que foi descartado)

1. **Leitura local com pdf.js (`pdfjs-dist`, Mozilla, gratuito).** O PDF não sai do computador.
   Descartado: IA gratuita (Gemini) para estruturar o texto. Funcionaria com qualquer banco, mas o extrato
   iria para o Google, e no plano grátis os dados podem ser usados por eles.
2. **Um leitor por modelo**, os quatro que o dono usa: conta Bradesco, conta Inter, fatura Bradesco e fatura
   Inter. Descartado: leitor genérico "data, descrição, valor", que erraria nos lançamentos de várias
   linhas do Bradesco e nas colunas de saldo.
3. **Parcelas: esta e as futuras.** A parcela k de n entra na fatura importada, e as parcelas k+1 até n são
   criadas nas faturas seguintes, no mesmo formato de `createInstallmentPurchase`. Na fatura seguinte, a
   parcela que já existe aparece como "Já lançada" e não é importada de novo. Descartado: só a parcela da
   fatura (as faturas futuras não mostrariam o compromisso).
4. **Pix entre as próprias contas vira transferência.** Descartados: pular (saldo da conta deixa de bater) e
   importar como despesa e receita (infla gastos e entradas).
5. **Revisão por nível de certeza.** Regra ou histórico: entra categorizado e revisado. Só a lista fixa de
   palavras: categoria sugerida e vai para "Para revisar". Ninguém reconheceu: sem categoria e vai para
   "Para revisar". Descartados: "só os sem categoria" (a lista fixa erra, por exemplo "99" bate em qualquer
   número) e "tudo para revisar" (trabalho repetido no que o histórico já sabe).
6. **Sem migração.** As linhas importadas de PDF usam `source = 'ofx'` (o valor já significa "veio de
   arquivo"; a restrição `transactions_source_check` aceita só `manual`, `ofx` e `pluggy`).

## Os quatro modelos (como o texto chega do pdf.js)

O extrator agrupa os pedaços de texto em linhas pela altura (tolerância de 2 pontos) e guarda a posição x de
cada pedaço. Exemplos abaixo com dados inventados, no formato `texto@x`.

### Conta Bradesco ("Bradesco Celular", "Extrato de: Agência")
```
Data@46 | Histórico@111 | Docto.@305 | Crédito (R$)@385 | Débito (R$)@452 | Saldo (R$)@520
PIX RECEBIDO@110
09/11/2026@46 | 0652033@303 | 725,00@405 | 725,00@529
REM: Fulano de Tal 09/11@110
PIX ENVIADO@110
0653297@303 | 725,00@469 | 0,00@537
DES: MARIA TITULAR DA CO 09/11@110
26/11/2026@46 | RENTAB.INVEST FACILCRED*@110 | 9937606@303 | 0,01@413 | 1.109,20@523
Total@46 | ...
```
- Um lançamento é a linha que tem número de documento (x entre 290 e 330) e um valor. A descrição junta a
  linha de texto logo acima (tipo, como "PIX ENVIADO"), o texto da própria linha, se houver, e a linha logo
  abaixo que começa com "REM:" ou "DES:" (sem a data "dd/mm" do fim).
- A data só aparece no primeiro lançamento do dia: os seguintes herdam a última data vista.
- Crédito ou débito pela coluna: o x do valor é comparado com o x dos cabeçalhos "Crédito (R$)" e
  "Débito (R$)" (o mais próximo vence). O valor na coluna "Saldo (R$)" é ignorado.
- Para na linha "Total".
- Titular: linha "Nome: ...".

### Conta Inter ("Instituição: Banco Inter", "Saldo do dia")
```
1 de Dezembro de 2026@42 | Saldo do dia:@128 | R$ 996,38@172 | Valor@435 | Saldo por transação@479
Pix enviado: "Cp :90400888-Fulano de Tal"@44 | -R$ 26,00@421 | R$ 996,38@518
Pagamento de Titulo: "BANCO BRADESCO S.A."@44 | -R$ 1.330,28@411 | -R$ 529,12@515
Pix recebido: "Cp :02843443-EMPRESA X"@44 | R$ 2.246,00@413 | R$ 657,98@518
```
- Cabeçalho do dia "D de Mês de AAAA" define a data dos lançamentos abaixo dele.
- Lançamento: descrição em x < 380, valor no primeiro "R$" com x entre 380 e 470 (sinal "-" é saída). O
  segundo valor (saldo por transação) é ignorado.
- Descrição: tira as aspas e o prefixo "Cp :NNNNNNNN-" ("Pix enviado: Fulano de Tal").
- Titular: a primeira linha com nome em maiúsculas antes de "CPF/CNPJ".

### Fatura Bradesco ("Fatura Mensal", "Histórico de Lançamentos")
```
Total de fatura@50 | Vencimento@177 | ...
R$ 1.330,28@65 | 08/12/2026@180 | ...
Número do Cartão@40 | 4532 XXXX XXXX 1111@130 | ...
06/11@45 | PAG BOLETO BANCARIO@74 | 1.225,59 -@321 | ...
FULANO DE TAL@45 | Cartão@210 | 4532 XXXX XXXX 1111@232
04/03@45 | LOJA EXEMPLO@67 | 09/10@115 | JOINVILLE@205 | 298,95@326 | Compras@364 | ...
31/10@45 | CEA MODAS 0247 RIO G01/02@67 | DE DO SUL@205 | 65,00@329
25/11@45 | 99@67 | SAO PAULO@205 | 7,20@332
Total para FULANO DE TAL@45 | 1.163,28@318 | ...
Total da fatura em real@45 | 1.330,28@317
```
- Vencimento: a data na linha abaixo de "Vencimento". Total: o "R$" abaixo de "Total de fatura".
- Lançamento: linha que começa com "dd/mm" em x < 60 e tem valor em x entre 300 e 345. Tudo com x >= 360
  (quadro de limites e taxas) é ignorado.
- Valor com " -" no fim é crédito: o "PAG BOLETO BANCARIO" (pagamento da fatura anterior) fica de fora;
  outro crédito (estorno) entra como receita no cartão e vai para revisão.
- Parcela "kk/nn" no fim da descrição, separada ("09/10") ou grudada ("RIO G01/02"): vira
  `installment = { no: k, total: n }` e sai da descrição.
- Cidade (x perto de 205) fica fora da descrição.
- Ano: o lançamento usa o ano do vencimento; se o mês do lançamento for maior que o mês do vencimento, usa o
  ano anterior. Para parcela, a data lida é a da compra original.
- Finais de cartão: todos os "XXXX NNNN" das linhas "Cartão".

### Fatura Inter ("Resumo da fatura", "Despesas da fatura")
```
Data de Vencimento@328
Este é o valor que você precisa pagar nesse mês@52 | 12/12/2026@328
CARTÃO@24 | 2306****1111@57
08 de jul. 2026@24 | LOJA EXEMPLO@77 | (Parcela 05 de 12)@138 | -@300 | R$ 185,69@392
11 de nov. 2026@24 | PAGAMENTO ON LINE@77 | -@300 | + R$ 1.798,92@380
28 de nov. 2026@24 | BAR EXEMPLO LT@77 | -@300 | R$ 51,80@396
Total CARTÃO@24 | 2306****1111@64 | R$@392 | 984,86@401
```
- Vencimento: a data na mesma linha ou na seguinte a "Data de Vencimento".
- Lançamento: data "dd de mmm. aaaa" em x < 60 e valor "R$" em x >= 370. Só nas páginas com
  "Despesas da fatura"; a seção "Próxima fatura" é ignorada (as parcelas futuras são criadas pela decisão 3).
- "+ R$" é crédito: "PAGAMENTO ON LINE" fica de fora; outro crédito entra como receita no cartão e vai
  para revisão.
- "(Parcela kk de nn)" vira `installment`.
- Finais de cartão: os "NNNN****NNNN" das linhas "CARTÃO".

## Arquitetura

Arquivos puros (sem React, sem Supabase, só imports relativos) para rodar em `node --test` como
`scripts/dates.test.mjs`.

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/parsers/pdf/extract.ts` | Único que usa `pdfjs-dist` (import dinâmico, só no navegador). Corta bytes antes de `%PDF`, abre, agrupa em `PdfLine[]`. Erros: senha (`"Este PDF tem senha. Abra no app do banco e salve sem senha."`), sem texto (`"Este PDF é uma imagem (escaneado) e não dá para ler."`). |
| `src/lib/parsers/pdf/types.ts` | `PdfCell { x: number; s: string }`, `PdfLine { page: number; cells: PdfCell[] }`, `StatementTx { id: string; date: string; description: string; amount: number; installment: { no: number; total: number } \| null }` (amount positivo entrada, negativo saída), `ParsedStatement { layout: "bradesco-conta" \| "inter-conta" \| "bradesco-cartao" \| "inter-cartao"; kind: "conta" \| "cartao"; bank: "Bradesco" \| "Inter"; holder: string \| null; cardLast4: string[]; dueDate: string \| null; total: number \| null; txs: StatementTx[] }`. |
| `src/lib/parsers/pdf/detect.ts` | `parseStatementLines(lines: PdfLine[]): ParsedStatement`: escolhe o modelo pelas marcas de texto acima e chama o leitor. Modelo desconhecido lança `"Formato não reconhecido. Aceitos: extrato e fatura do Bradesco e do Inter em PDF, ou OFX e CSV de qualquer banco."` |
| `src/lib/parsers/pdf/{bradesco-conta,inter-conta,bradesco-cartao,inter-cartao}.ts` | Um leitor por modelo, `(lines: PdfLine[]) => ParsedStatement`. |
| `src/lib/parsers/pdf/money.ts` | `parseBRL("1.330,28") === 1330.28`, aceita "R$", "-R$", "+ R$" e " -" no fim. |
| `src/lib/finance/merchant-key.ts` | `merchantKey(desc)`: `normalizeText`, tira números soltos, datas, "parcela k de n", sufixo "kk/nn", prefixos de adquirente (`dl`, `ifd`, `ebn`, `pg`, `pag`, `mp`, `jim com`, `infpay`), palavras de tipo do Pix ("pix enviado", "pix recebido", "rem", "des", "cp") e as stopwords "de", "da", "do". Exemplo: `"DL *UberRides"` e `"DL*UberRides"` viram `"uberrides"`. |
| `src/lib/finance/categorize.ts` | `suggestCategory(desc, type, ctx): { categoryId: number \| null; source: "rule" \| "history" \| "keyword" \| "none" }`. Ordem: `matchRule` com as regras do usuário; histórico (`ctx.history[merchantKey]`, categoria do mesmo `type` mais usada, empate pela mais recente); lista fixa de palavras (movida de `import-modal.tsx`, sem o fallback "Outros"/"Outras Receitas", com "99" trocado por "99app" e "99 pop"); senão `none`. Também `isCardPaymentText(desc)` com as palavras de pagamento de fatura de hoje. |
| `src/lib/finance/own-transfer.ts` | `isOwnTransfer(desc, holder)`: o nome do Pix (depois de "DES:", "REM:" ou do Pix do Inter) é prefixo do titular ou o titular é prefixo dele, comparando `normalizeText`, com no mínimo 12 letras em comum (o Bradesco corta o nome em 20 caracteres). |
| `src/lib/data/import-context.ts` | Server: `getImportContext()` devolve `{ rules, history }`. `history` vem das transações do usuário dos últimos 12 meses com `category_id` não nulo e `reviewed = true` (ou sem a coluna), agrupadas por `merchantKey` e `type`: `Record<string, { categoryId: number; count: number; last: string }[]>`. |
| `src/lib/actions/import.ts` | Server actions `findImportDuplicates` e `importStatement` (abaixo). `bulkCreateTransactions` passa a delegar para `importStatement`. |
| `src/components/finance/import-modal.tsx` | Aceita `.pdf`, mostra o cabeçalho do que foi detectado, destino, linhas com origem da categoria, filtro e duplicados. Continua aceitando OFX e CSV. |

Dependência nova: `pdfjs-dist` (versão 4, build `legacy` para o worker). O worker é carregado com
`new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url)`; a CSP já tem
`worker-src 'self' blob:`. Se o Turbopack não servir o worker assim, copiar o arquivo para `public/` num
script `postinstall` é a alternativa.

## Fluxo de dados

1. **Arquivo.** `.ofx`, `.csv`, `.txt` seguem `parseFile` (o `ParsedTx` de hoje vira `StatementTx` com
   `installment: null`, `kind: "conta"`). `.pdf` passa por `extract` e `parseStatementLines`.
2. **Destino.** Conta: seletor de contas, pré-selecionada a que tiver o nome do banco no nome (sem
   diferenciar maiúsculas e acentos). Fatura: seletor de cartões, pré-selecionado o cartão cujo `last4` está
   em `cardLast4`, ou o do mesmo banco (`bank_id` com o nome do banco). Sem destino escolhido, "Importar"
   fica desabilitado.
3. **Classificação de cada linha** (no cliente, com o contexto de `getImportContext`):
   - Conta, Pix com o próprio nome (`isOwnTransfer`): `kind = "transfer"`, com a conta de destino ou origem
     a escolher na linha (pré-selecionada se houver só uma outra conta).
   - Conta, texto de pagamento de fatura (`isCardPaymentText`) ou "Pagamento de Titulo" cujo beneficiário
     tem o nome do banco de um cartão cadastrado: `kind = "card_payment"`, cartão sugerido, vai para
     revisão.
   - Fatura, crédito que é pagamento ("PAG BOLETO BANCARIO", "PAGAMENTO ON LINE", "PAGAMENTO" no começo):
     desmarcado, rótulo "Pagamento da fatura anterior".
   - Demais: `kind = "normal"`, `type` pelo sinal, categoria por `suggestCategory`.
4. **Duplicados.** `findImportDuplicates({ bankId?, cardId?, from, to })` devolve as transações existentes
   no período. Uma linha é "Já existe" quando há transação no mesmo destino com mesmo valor, mesmo `type` e
   data com até 1 dia de diferença, ainda não usada por outra linha (um para um). Parcela: "Já lançada"
   quando existe no cartão uma transação com `installments = n`, `installment_no = k` e mesmo valor
   (centavos). Transferência: a outra ponta é "Já existe" quando há transação `is_transfer` na conta com
   mesmo valor e data com até 1 dia. Linhas duplicadas vêm desmarcadas e podem ser marcadas.
5. **Importar.** `importStatement(payload)` valida com zod e insere:
   - normal: uma linha com `reviewed` por origem (`rule` e `history` = true; `keyword` e `none` = false;
     categoria alterada à mão na tela = true);
   - parcela k de n com valor v: grupo `purchase_group` novo, linhas k até n com valor v, descrição
     "Nome (j/n)", `installments = n`, `installment_no = j`. A data da parcela j é o fechamento da fatura
     que vence j - k meses depois do vencimento lido: `cycleWindow(closing_day, due_day, ano, mês).end`,
     com (ano, mês) = mês do vencimento deslocado por `shiftMonth(..., j - k)`. Assim cada parcela cai com
     certeza dentro da janela da fatura certa. Cartão sem ciclo (falta `closing_day` ou `due_day`): dia 1
     do mês do vencimento deslocado, como `createInstallmentPurchase`;
   - compra à vista na fatura: data lida da compra;
   - transferência: par `is_transfer` com `transfer_group`, como `createTransfer`, `reviewed = true`;
   - pagamento de fatura: `is_card_payment = true`, `card_id`, sem categoria, `reviewed = false`.
   Depois chama `autoLinkBills` como hoje, `revalidate()` e devolve
   `{ imported, pending, transfers, installmentsCreated }`.
6. **Tela final.** "N lançamentos importados, P para revisar", com botão "Ver para revisar" que abre a aba
   Lançamentos no filtro "Para revisar".

## Tela de revisão (dentro da janela "Importar extrato")

- Topo: "Fatura Bradesco · vencimento 08/12/2026 · 11 lançamentos · total R$ 1.330,28" (ou "Extrato Inter ·
  01/12 a 05/12"). Se a soma das despesas lidas não bater com o total da fatura (diferença acima de
  R$ 0,05), aviso amarelo "A soma lida (R$ X) não bate com o total da fatura (R$ Y). Confira as linhas."
- Seletor de destino (conta ou cartão).
- Filtro em pílulas: "Todos", "Para revisar (P)", "Já existem (D)".
- Cada linha: caixa de vidro (`GlassCheckbox`), data, descrição, valor, `CategorySelect` e um selo de origem:
  "Regra", "Histórico", "Sugestão", "Sem categoria" (âmbar), "Transferência", "Pagamento de fatura",
  "Parcela 5 de 12" e "Já existe" / "Já lançada".
- Mesmos componentes e tokens da Onda 27 (vidro, `SelectMenu`, `CategorySelect`). Visual a aprovar no
  navegador antes de implementar.

## Erros

- PDF com senha, escaneado, formato desconhecido: mensagens da tabela de arquitetura, na etapa Arquivo.
- PDF lido sem nenhum lançamento: "Nenhum lançamento encontrado neste PDF."
- Falha ao gravar: a importação é um insert por grupo; se um falhar, mensagem com o erro e nada mais é
  enviado (as linhas já gravadas aparecem como "Já existe" ao tentar de novo).

## Testes

- `scripts/import-pdf.test.mjs` com `node --test`, só com linhas inventadas no formato `PdfLine` (nunca os
  PDFs reais do dono, que ficam fora do repositório):
  - cada um dos 4 leitores: datas, sinais, descrição de várias linhas (Bradesco conta), parcela separada e
    grudada (Bradesco cartão), ano anterior no cartão, créditos de pagamento, colunas de saldo ignoradas;
  - `detect` escolhe o modelo e recusa o desconhecido;
  - `parseBRL`, `merchantKey`, `isOwnTransfer` (nome cortado em 20 caracteres), `suggestCategory` (ordem
    regra, histórico, palavra, nenhuma; empate no histórico).
- Conferência manual com os 4 PDFs reais do dono na pasta Downloads, **só até a tela de revisão, sem
  importar** (dados financeiros reais não são gravados em teste).
- `npm run build` e `rg "—|–" src` sem ocorrência nova.

## Fora do escopo

- Outros bancos e PDF escaneado (OCR).
- Fatura em dólar com cotação (o valor em R$ é o que entra).
- Mudar o formato do OFX/CSV ou a sincronização Pluggy (só passam a usar o mesmo `suggestCategory`
  onde já usam `matchRule`: a sincronização Pluggy fica como está nesta onda).
- Criar regra de categoria automaticamente; a criação continua na revisão, como hoje.
