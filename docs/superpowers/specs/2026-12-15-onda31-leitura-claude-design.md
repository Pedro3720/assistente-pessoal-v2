# Onda 31: importar prints dos bancos pela leitura do Claude

Data: 15/12/2026. Pedido do dono: atualizar as movimentações todo dia sem gerar PDF ou OFX no banco, mandando prints (e depois gravação de tela) dos apps do Inter e do Bradesco, conta corrente e cartão. A leitura precisa sair certa e ser refinada com o tempo.

## Decisões do dono (com alternativas descartadas)
1. **Leitura pelo plano do Claude que ele já assina, sem API paga.** O app não chama o Claude: o Claude lê os prints numa conversa e entrega um texto num formato do Zênite, que o dono cola ou envia na janela Importar. Descartados: API do Claude dentro do app (cerca de US$ 0,03 por print, chave na Vercel, prints indo para a Anthropic pelo app) e, por enquanto, OCR no navegador (vai para a Onda 32, para comparação).
2. **Os dois caminhos de leitura:** Projeto no app do Claude no celular (prints, copiar e colar) e comando `/importar-prints` no Claude Code do computador (prints numa pasta; vídeo fica para a Onda 33). Os dois devolvem o mesmo texto.
3. **Compras "PENDING" entram normais.** Quando a mesma compra volta confirmada com valor um pouco diferente, a revisão marca "Possível duplicado". Descartado: deixar pendentes de fora.
4. **"Pix no crédito" do Inter é transferência do cartão para a conta.** O valor principal não é entrada nem gasto; juros e IOF são gasto. Descartado: entrada na conta e gasto no cartão (inflaria Entrou e Saiu).
5. **Ordem das ondas:** 31 leitura pelo Claude (esta); 32 leitura por OCR no navegador e comparação prática com os mesmos prints (só até a revisão, sem importar); 33 gravação de tela pelo Claude e aviso "Saldo confere".

## As quatro telas (dos prints do dono)
- **Inter conta (Transações, Extrato):** fundo escuro; dia no formato "Dom, 13/12/2026" com "Saldo R$ x" do dia; lançamentos "Pix enviado/recebido" com o nome, "Pagamento efetuado / Pagamento Fatura - NOME" (pagamento do cartão), "Crédito liberado / Pix No Crédito"; valores "- R$ 50,00" (saída) e verde "R$ 200,00" (entrada).
- **Inter cartão (Faturas):** cabeçalho do mês com "Aberta", valor total, "Dia de vencimento 12/01", "Melhor dia de compra 06/01"; dia "Segunda, 14 de dez" (sem ano); cada compra com a categoria do Inter (Transporte, Outros), o valor "-R$ 9,43" e a loja ("Uber UBER * PENDING", "IOF DIARIO DB PF", "JUROS PIX CREDITO").
- **Bradesco conta (Saldo e extrato):** fundo branco e rosa; colunas Data, Descrição, Valor (R$); data "30 Nov" sem ano; descrição em várias linhas ("Pix Recebido / Rem: NOME 30/11 / Documento 123"); valor verde (entrada) ou vermelho com "-" (saída); "Saldo do dia".
- **Bradesco cartão (Fatura do cartão):** titular e "Final 8657"; data "09 Dez" sem ano; "SALDO ANTERIOR" (ignorar), "PAG BOLETO BANCARIO R$ -1.330,28" (pagamento da fatura anterior, ignorar), compras com valor positivo, "Parcela x/y" abaixo da descrição.

## Formato do texto de leitura (versão 1)
JSON com a chave `zenite: 1`. Um bloco por tela lida (vários prints da mesma tela viram um bloco só, sem repetir linhas que aparecem em dois prints).

```json
{
  "zenite": 1,
  "blocos": [
    {
      "tela": "inter-conta",
      "final_cartao": null,
      "titular": "PEDRO VICTOR VIANA PINHEIRO",
      "fatura": null,
      "saldos": [{ "data": "13/12/2026", "saldo": 15.51 }],
      "lancamentos": [
        { "data": "13/12/2026", "descricao": "Pix enviado Pedro Ballmann", "valor": -50.0, "parcela": null, "pendente": false, "categoria_banco": null, "tipo": null },
        { "data": "13/12/2026", "descricao": "Crédito liberado Pix No Crédito", "valor": 50.0, "parcela": null, "pendente": false, "categoria_banco": null, "tipo": "pix_credito" }
      ]
    }
  ]
}
```

- `tela`: `inter-conta`, `inter-cartao`, `bradesco-conta`, `bradesco-cartao`.
- `data`: como aparece na tela, em `DD/MM/AAAA` ou `DD/MM` (o app completa o ano).
- `valor`: negativo é saída (débito na conta, compra no cartão); positivo é entrada (crédito na conta, estorno ou pagamento no cartão). No cartão do Bradesco a compra aparece positiva na tela e sai negativa no texto.
- `parcela`: `"2/6"` ou null. `pendente`: true para "PENDING". `categoria_banco`: a categoria que o banco mostra (Inter cartão) ou null. `tipo`: `"pix_credito"` só no valor principal do Pix no crédito (na conta: "Crédito liberado / Pix No Crédito"; no cartão: a cobrança do valor emprestado, nunca os juros ou o IOF); senão null.
- `fatura` (só cartão): `{ "vencimento": "12/01", "melhor_dia": "06/01", "total": 844.86 }` com o que a tela mostrar (campos ausentes como null).
- `saldos`: saldo do dia quando a tela mostra (guardado agora, usado na Onda 33).
- "SALDO ANTERIOR" não entra. O pagamento da fatura anterior dentro da fatura entra (o app já o deixa de fora sozinho).

## No Zênite
### Entrada
- Janela Importar, passo de envio: o seletor de arquivo aceita também `.json`, e um botão "Colar leitura do Claude" abre uma caixa de texto com "Ler". O texto pode vir com cercas de código (```json) ou texto em volta: o app pega o primeiro objeto JSON com `zenite`.
- Texto inválido mostra "Esse texto não é uma leitura do Claude no formato do Zênite." e, quando der, o campo com problema.
- Mais de um bloco: chips com cada bloco ("Extrato Inter · 9 lançamentos"); revisa e importa um de cada vez; a tela final ganha "Próximo bloco" enquanto houver bloco não importado.

### Leitura do bloco (`src/lib/parsers/claude/`)
- Valida com zod e converte cada bloco para o `ParsedStatement` que o PDF já usa: `layout = tela`, `kind` conta ou cartao, `bank` Inter ou Bradesco, `holder = titular`, `cardLast4 = [final_cartao]`, `dueDate` (vencimento com ano), `total = fatura.total`.
- **Ano das datas sem ano:** o ano que deixa a data mais recente sem passar de hoje + 1 dia; o vencimento da fatura usa o primeiro ano em que ele fica depois da compra mais nova do bloco.
- Descrição "SALDO ANTERIOR" é descartada mesmo se vier.
- Datas inválidas, valor zero ou não numérico: o bloco é recusado com a linha do problema.

### Regras novas na revisão (`import-rows.ts`)
- **Pix no crédito (`kind: "card_cash"`):** linha com `tipo: "pix_credito"`. Na conta, aponta para o cartão do mesmo banco (seletor de cartão na linha, como no pagamento de fatura). No cartão, aponta para a conta do mesmo banco (seletor de conta). Selo "Pix no crédito". Ao importar: um par com o mesmo `transfer_group`, uma saída `is_transfer` no cartão e uma entrada `is_transfer` na conta, descrição "Pix no crédito". Fica fora de Entrou, Saiu e categorias e entra na fatura. "Já existe" quando já há transferência do mesmo valor (±1 dia) no cartão ou na conta, para o par não nascer duas vezes quando os dois lados forem importados.
- **Pendente:** selo "Pendente" na linha. Além do "Já existe" atual, uma linha do cartão sem par exato que encontra lançamento do mesmo cartão com a mesma loja (`merchantKey`), data ±2 dias e valor até 10% diferente fica "Possível duplicado" e desmarcada por padrão, com o valor que já existe no selo.
- **Categoria do banco:** sem regra e sem histórico, se `categoria_banco` tem o mesmo nome (sem acento e caixa) de uma categoria de despesa do usuário, ela vira a sugestão (selo "Sugestão", fica para revisar).
- **Ciclo do cartão:** bloco de cartão com `melhor_dia` e `vencimento` sugere fechamento = dia do melhor dia menos 1 e vencimento = dia do vencimento. Se o cartão escolhido não tem esses dias ou tem outros, aparece "Atualizar Cartão X: fecha dia 5, vence dia 12" com caixa (marcada quando o cartão não tem os dias, desmarcada quando tem outros). Ao importar, o servidor grava os dois dias no cartão (dono conferido).

### Servidor (`importStatement`)
- Payload novo `card_cash` (valor, data, cardId, bankId) e opcional `cardCycle` (closingDay, dueDay entre 1 e 31). Confere que conta e cartão são do usuário. Mesmo limite de linhas e gravação única (tudo ou nada).

## No Claude
- `docs/importacao/leitura-claude.md`: o texto que o dono cola nas instruções do Projeto no app do Claude. Explica as quatro telas, as regras (sinal do valor, sem ano, sem repetir linha de prints sobrepostos, PENDING, parcela, Pix no crédito, saldo anterior) e pede só o bloco JSON como resposta. É a fonte única das regras.
- `.claude/skills/importar-prints/SKILL.md`: comando do Claude Code. Lê as imagens de uma pasta fora do repositório (padrão `C:\Users\pedro\Zenite-importar\`), segue `docs/importacao/leitura-claude.md`, grava `leitura-AAAA-MM-DD-HHMM.json` na mesma pasta e mostra o resumo por bloco. Nunca importa sozinho nem grava no banco.
- Quando uma leitura errar, a correção entra em `leitura-claude.md` com a data, e o dono atualiza o Projeto.

## Privacidade e segurança
- Prints e leituras reais nunca entram no repositório; os testes usam dados fictícios.
- Conferência manual com os prints reais só até a tela de revisão, sem clicar em Importar.

## Testes
- `scripts/claude-reading.test.mjs`: JSON com cercas e texto em volta, ano das datas (virada de ano, cartão com compra de novembro e vencimento em janeiro), sinal do valor, SALDO ANTERIOR, erro com a linha do problema, vários blocos.
- Casos novos em `import-plan`/`import-rows`: `card_cash` dos dois lados e o "Já existe" do par, pendente com valor diferente, categoria do banco, sugestão do ciclo (melhor dia 06 → fecha 5).
- Build e conferência no app com um texto fictício e com os prints reais (até a revisão).

## Fora do escopo
- OCR no navegador e comparação (Onda 32); gravação de tela e "Saldo confere" (Onda 33).
- Ajuste dos números do Resumo no celular (correção separada, feita antes desta onda).
