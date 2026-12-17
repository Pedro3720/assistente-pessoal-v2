# Ajustes da tela de treino (primeiro uso real, 16/12/2026)

Prints do dono no iPhone (app instalado) durante o primeiro treino.

| # | Pedido | Decisão | Por quê | Descartado |
|---|--------|---------|---------|------------|
| 1 | Teclado numérico, faixa de descanso e barra de baixo ficam no meio da tela e não acompanham a rolagem | Ancorar as barras fixas de baixo na área visível (`visualViewport`): o vigia do teclado grava `--vv-gap` (distância entre o fim da janela de layout e o fim da área visível) e as barras usam `translateY` para compensar. Ao fechar o teclado do sistema, um `scrollTo` na mesma posição força o iOS a realinhar. A sobra no fim da tela de treino deixa de encolher de 320 px para 24 px quando o teclado fecha | Nos prints todas as barras fixas se deslocam juntas e em alturas diferentes: é a janela de layout do iOS fora de sincronia com a área visível, que piora quando a página encolhe de repente | Rolagem interna só na tela de treino (muda o comportamento de toda a página e não cobre a barra nas outras telas) |
| 2 | Descartar o treino ativo sem salvar nada nem ir para o histórico | Botão "Descartar treino" também na janela "Salvar treino" e logo abaixo do novo Concluir no fim da tela. O descarte só apaga o treino do aparelho (nada é enviado ao banco) | O botão já existia no fim da lista, mas passou despercebido; agora aparece onde o dono procura ao terminar | Descartar pela faixa verde (fácil de tocar sem querer) |
| 3 | Concluir no fim da tela | Botão verde "Concluir treino" depois do último exercício, abrindo a mesma janela do Concluir do topo | Não precisar subir a tela inteira | Tirar o Concluir do topo |
| 4 | Séries marcadas grudam umas nas outras | Espaço de 4 px entre as linhas das séries | O verde contínuo apagava a separação | Borda entre linhas |

Teste: navegador em 390x844 (sem salvar nada) e, como na Onda 39, o dono confere no iPhone numa versão de teste da Vercel antes de mesclar.
