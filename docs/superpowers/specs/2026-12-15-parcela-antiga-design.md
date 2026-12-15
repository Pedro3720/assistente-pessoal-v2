# Parcela de compra antiga na importação da fatura (15/12/2026)

## Problema
A fatura aberta do Bradesco (app, prints ou PDF) lista as parcelas de compras antigas com a data da compra
original (07/07, 09/08, 01/10...) e sem "parcela X de Y". A importação tratou essas linhas como compras novas:
gravou cada uma na data antiga e não viu que a parcela já estava no Zênite, porque a parcela gravada fica na data
de fechamento da fatura e o "Já existe" só compara até 1 dia de distância. Resultado em 15/12/2026: 6 parcelas em
dobro no Cartão Bradesco (corrigidas à mão no mesmo dia).

## Decisões (com o dono)
- **Linha com data antes do período da fatura e sem número de parcela = parcela de compra antiga.**
- **Já gravada:** vira "Já existe" sozinha (desmarcada).
- **Nada gravado:** a revisão mostra o selo "Parcela de compra antiga" e os campos "parcela __ de __".
  Preenchidos, cria esta e as próximas parcelas; vazios, grava só a parcela desta fatura.
  Alternativas descartadas: gravar só esta parcela sem perguntar (as próximas faturas teriam que trazê-las) e
  deixar a linha de fora (o total da fatura ficaria errado).
- **Abordagem:** regra pura na importação (vale para prints, vídeo, PDF e leitura do Claude). Descartados: marcar
  na leitura do Claude (não resolve a comparação nem o PDF) e só afrouxar o "Já existe" (sem nada gravado, a linha
  continuaria na data errada e na fatura errada).

## Regras
1. **Período da fatura.** Só no bloco de cartão com cartão escolhido e ciclo conhecido (fechamento e vencimento do
   cartão, ou do print com "Atualizar cartão" marcado). Vencimento: o da leitura; sem ele, o Zênite deduz pelo ciclo
   a fatura que contém a compra mais recente do bloco (`inferDueDate`). Esse vencimento deduzido também passa a
   valer para as parcelas com número ("parcela 2/6"), que hoje, sem vencimento, entram como compra solta.
   Cartão sem ciclo: nada muda.
2. **Parcela de compra antiga** (`kind: "old_installment"`): gasto comum (não Pix no crédito, não pagamento),
   sem número de parcela, com data anterior ao início do período da fatura. Se o período mudar (troca de cartão ou
   de ciclo), a linha volta a ser compra comum quando deixar de ser antiga.
3. **Já existe:** existe no cartão uma parcela gravada (`installments > 1`) com:
   - a mesma loja: a primeira palavra de `merchantKey` igual nos dois ("JIM.COM DANIELLE DE LIMA" e
     "JIM.COM DANIELLE DE (6/12)" dão "danielle");
   - valor com diferença de até R$ 0,10 (166,09 contra 166,13; 39,99 contra 40,00);
   - data até 35 dias do fechamento desta fatura (a data em que a parcela desta fatura fica gravada).
   Um para um, preferindo o valor mais próximo; com duas séries da mesma loja, o valor separa.
4. **Gravação** (o servidor não muda de regra):
   - com "parcela N de T" válidos (1 ≤ N ≤ T, T ≥ 2): vai como `installment` (esta e as próximas, nas datas de
     fechamento, como hoje), usando o vencimento da regra 1;
   - sem: vai como `normal`, na data de fechamento desta fatura, com " (parcela)" no fim da descrição.
   - Parcela de compra antiga sem categoria certa vai para "Para revisar", como as outras.

## Tela de revisão
- Selo "Parcela de compra antiga" (tom de aviso) na linha.
- Abaixo da categoria, uma linha compacta: "Parcela" [__] "de" [__] (campos numéricos pequenos, opcionais).
- Sem mudança no resto da janela. Sem travessão em nenhum texto.

## Arquivos
- `src/lib/finance/old-installment.ts` (novo): `inferDueDate`, `markOldInstallments`, `findOldInstallmentDups`.
- `src/lib/finance/import-rows.ts`: `RowKind` ganha `old_installment`; `isPending`, `dupCandidates` (fica de fora
  da comparação comum) e `toPayloadRows` (as duas gravações da regra 4).
- `src/components/finance/import-modal.tsx`: vencimento efetivo, marcação das linhas, "Já existe" das parcelas
  antigas no efeito de duplicados, selo, campos e `dueDate` enviado ao servidor.
- Testes em `scripts/parcela-antiga.test.mjs`.

## Testes
- O caso de 15/12: as 6 parcelas antigas do Bradesco viram "Já existe" contra as séries gravadas.
- Nada gravado: linha antiga vira `old_installment`; payload com N/T vira `installment`, sem N/T vira `normal` na
  data de fechamento com " (parcela)".
- Linha dentro do período continua compra comum; cartão sem ciclo não marca nada.
- `inferDueDate` com fechamento 27 e vencimento 8 e com fechamento 5 e vencimento 12.
- Verificação no app com leitura inventada (sem importar) e `npm run build`.
