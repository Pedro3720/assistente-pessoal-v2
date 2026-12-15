---
name: importar-prints
description: Lê prints dos apps do Inter e do Bradesco (extrato da conta e fatura do cartão) e gera o arquivo de leitura do Zênite para a janela Importar. Use quando o Pedro pedir para ler prints de extrato ou fatura, ou rodar /importar-prints.
---

# Importar prints

1. Pasta dos prints: a que o Pedro disser, ou `C:\Users\pedro\Zenite-importar\` (fora do repositório). Nunca copie prints ou leituras para dentro do projeto.
2. Leia `docs/importacao/leitura-claude.md` e siga a seção "Instruções" à risca.
3. Abra cada imagem da pasta (Read), em ordem de nome, agrupe por tela e monte a leitura.
4. Grave `leitura-AAAA-MM-DD-HHMM.json` na mesma pasta dos prints, só com o JSON.
5. Mostre um resumo por bloco (tela, período, quantidade de lançamentos e o total quando for fatura) e o que não deu para ler.
6. Nunca importe, nunca grave no banco e nunca abra a janela Importar: quem importa e confere é o Pedro (Finanças, Importar, arrastar o `.json`).
7. Se o Pedro apontar um erro de leitura, corrija a regra em `docs/importacao/leitura-claude.md` (seção Correções, com a data dd/mm/aaaa) e lembre que ele precisa atualizar as instruções do Projeto no app do Claude.
8. Gravação de tela fica para a Onda 33: por enquanto, peça prints.
