# Onda 32: só o Claude (prints e vídeo), Pix no crédito no cartão e conferência

Data: 15/12/2026. Depois de testar a Onda 31 com prints reais, o dono pediu: usar só o Claude para ler prints e gravações de tela, aplicar as duas melhorias achadas no teste e corrigir o Pix no crédito, que parecia uma despesa em dobro.

## Decisões do dono (com alternativas descartadas)
1. **Leitor por OCR no navegador descartado.** Teste com os 6 prints reais (Tesseract, gratuito, o mesmo que rodaria no navegador), na melhor versão (imagem tratada e leitura coluna por coluna só com números): cerca de 19 a 20 de 24 lançamentos inteiros certos, contra 24 de 24 da leitura do Claude. Errou um valor (sumiu), uma data ("03" virou "053") e descrições ("TIM POS" e "99" sumiram, "ACADEMIAROLDAO", "PAGBOLETO"). Valor errado passa despercebido na revisão, cada tela precisaria de ajuste fino e quebra quando o banco muda o app. Descartado: construir o OCR como rascunho conferido linha a linha.
2. **Pix no crédito: o gasto vai para o cartão.** Quando o extrato da conta tem "Crédito liberado / Pix No Crédito" de R$ V e, no mesmo dia (ou no dia seguinte), uma saída de R$ V, os dois viram **um lançamento só**: a saída (ex.: "Pix enviado Pedro Ballmann", com a categoria sugerida) entra como gasto **no cartão**, na fatura. O crédito liberado some e a conta não muda (entrou e saiu o mesmo valor). Juros e IOF continuam como gasto na fatura. Sem saída de mesmo valor, fica como na Onda 31 (transferência do cartão para a conta). Descartado: manter o modelo da Onda 31 e só trocar a exibição (a lista continuaria com dois "-R$ 50,00").
3. **Converter o Pix no crédito de 13/12 já gravado** para o modelo novo, mostrando antes os registros e só com o OK do dono, no fim da implementação. Descartado: deixar o dono ajustar na mão.
4. **Conferência na fatura e na conta.** A revisão compara o valor do banco com o que o Zênite terá depois de importar (não só com as linhas lidas, porque no dia a dia os prints mostram só o que é novo). Descartado: só a fatura.
5. **Vídeo pelo PC.** O `/importar-prints` aceita gravação de tela na pasta `C:\Users\pedro\Zenite-importar\`: tira os quadros com o ffmpeg e lê como prints. No celular continuam os prints (o app do Claude não aceita vídeo como anexo, até onde se sabe). Descartado: testar o celular antes.

## Diagnóstico do "Pix no crédito em dobro"
- O "Saiu" não contava em dobro: dezembro foi de R$ 3.492,88 para R$ 3.542,88 (+50) na importação de 15/12. A transferência fica fora de Entrou, Saiu e categorias.
- O que parecia dobro era a tela: a lista mostrava "Pix enviado -R$ 50,00" e, logo abaixo, "Pix no crédito, Transferência, -R$ 50,00"; e a fatura do Cartão Inter mostrava R$ 50 sem ligação com o Pix enviado. Para o dono, o gasto é um só (o Pix para o Pedro Ballmann, pago com o crédito do cartão), mais os juros.

## O que muda na importação
### Extrato da conta
- **Par do Pix no crédito** (`import-rows.ts`): para cada linha `cardCash` de entrada, procurar uma saída do mesmo valor na mesma data ou no dia seguinte, que não seja pagamento de fatura, transferência própria nem outro Pix no crédito, e ainda não usada por outro par. Achou: a saída vira `kind: "card_expense"` (gasto no cartão), com a categoria sugerida, o selo "Pix no crédito" e o seletor "No cartão" (padrão: o cartão do mesmo banco); a linha do crédito liberado sai da lista. Não achou: `card_cash` como hoje.
- **Pagamento de fatura escolhe o cartão sozinho:** "Pagamento Fatura" sem cartão identificado usa o cartão do mesmo banco do extrato quando ele for o único (mesma regra de `defaultCardId`). Continua editável.
- **Duplicados:** linhas que vão para o cartão (`card_expense` e a perna do cartão do `card_cash`) também são conferidas contra o cartão, no mesmo período. Igual a um lançamento existente no cartão (mesmo valor, data e tipo, sem ser transferência no caso do `card_expense`): "Já existe", desmarcada.

### Fatura do cartão
- A linha `pix_credito` da fatura (ex.: "PIX CREDITO -50") vira **gasto normal no cartão**, com o selo "Pix no crédito" e categoria a escolher (Para revisar). Se o extrato da conta já foi importado, o gasto de mesmo valor e data já está no cartão e a linha aparece como "Já existe".

### Servidor (`importStatement`)
- Novo tipo de linha `card_expense`: `{ description, amount, date, categoryId, reviewed, cardId }`, gravado como gasto com `card_id = cardId`, `bank_id = null`, `source = 'ofx'`. Exige que o cartão seja do usuário.
- `card_cash` continua para o caso sem par.

### Conferência na revisão
Um aviso no alto de cada bloco, quando o print trouxe o valor de referência:
- **Fatura:** total do print (`fatura.total`) x total da fatura daquele vencimento no Zênite (ciclo do cartão, com o fechamento e vencimento lidos) mais o efeito das linhas marcadas que caem nesse ciclo. Igual (diferença até R$ 0,01): verde "Fatura confere: R$ 844,86". Diferente: amarelo "Fatura no Inter: R$ 844,86. No Zênite depois de importar: R$ 138,07. Faltam R$ 706,79: mande os prints que faltam." (ou "Sobram", se o Zênite passar).
- **Conta:** o saldo mais recente do print (`saldos`) x saldo da conta no Zênite no fim daquele dia mais o efeito das linhas marcadas até aquele dia. Igual: verde "Saldo confere: R$ 15,51 em 13/12". Diferente: amarelo com os dois valores e a diferença.
- Sem valor de referência no print, sem aviso. O cálculo do Zênite vem de uma ação nova que devolve o total da fatura do ciclo ou o saldo no fim do dia; o efeito das linhas marcadas é somado na tela e muda quando o dono marca ou desmarca.

## Vídeo no `/importar-prints`
- Aceita `.mp4` e `.mov` na pasta. Para cada vídeo: `ffmpeg` tira quadros (2 por segundo, descartando quadros quase iguais com `mpdecimate`) numa subpasta temporária, lê os quadros em ordem como prints da mesma tela, e apaga a subpasta no fim.
- Dica no guia: rolar devagar e parar um instante em cada tela.

## Documentação
- `docs/importacao/leitura-claude.md`: o formato de leitura não muda. Seção "Como usar" ganha o vídeo pelo PC e explica a conferência; Correções ganha a entrada de 15/12/2026 sobre o Pix no crédito.
- `.claude/skills/importar-prints/SKILL.md`: passo do vídeo.

## Dados já gravados (decisão 3)
- Registros de 13/12: o "Pix enviado Pedro Ballmann" (R$ 50, Lazer, conta Inter) passa para o Cartão Inter (`bank_id` nulo, `card_id` do Cartão Inter) e o par "Pix no crédito" (duas linhas do mesmo `transfer_group`) é apagado. Saldo da conta Inter e fatura do cartão ficam iguais. Feito só depois do OK do dono, mostrando os 3 registros.

## Testes
- `classifyRows`: par achado (mesmo dia e dia seguinte), sem par (continua `card_cash`), duas saídas de mesmo valor (usa uma só), pagamento de fatura com cartão único do banco.
- `toPayloadRows`: `card_expense` sem cartão dá erro "Escolha o cartão do Pix no crédito.".
- Validação: `card_expense` exige `cardId`.
- Conferência: função pura que recebe o valor do Zênite, as linhas marcadas e o valor do print e devolve o estado (confere, falta, sobra) e os números.

## Fora do escopo
- OCR no navegador (decisão 1).
- Vídeo no app do Claude do celular.
