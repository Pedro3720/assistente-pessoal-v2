# Revisão de app (checklist do cofre) no Zênite

> Execução: `superpowers:executing-plans`, no próprio chat (modo misto), um commit por bloco. Termina com o `revisor-final`.

**Objetivo:** passar no Zênite o checklist `Dev/revisao-de-app.md` (aprovado no MyDiet em 22/12/2026).
**Base:** 512d8db. **Branch:** `revisao-app` (worktree `wt-revisao`, banco local de mentira, nada no ar).
**Regras:** migração antes do código; publicar só com OK do Pedro; mudança visual só depois de mostrar a ele; sem travessões nos textos; nada de dado real nos testes.

## Auditoria

| Item | Situação em 512d8db |
|---|---|
| XSS no nome | existe (React escapa) |
| CSP com código por resposta | falta (`'unsafe-inline'`) |
| Trocar número na URL ou na API | leitura e escrita protegidas por RLS; falta barrar gravar lançamento apontando para conta, cartão ou categoria de outra pessoa |
| `/admin` sem permissão, cadastro pedindo admin | existe (e-mail do dono conferido no servidor) |
| Chave no código do site, segredos no Git | existe (556 commits varridos) |
| Força bruta na senha | falta: 25 de 25 tentativas passaram (Upstash removido em 15/12) |
| SQL injection | existe (consultas parametrizadas) |
| Upload disfarçado | falta: HTML dito PNG foi aceito e gravado como `.html` |
| Avisos (push) para endereço qualquer | falta: aceitou `http://169.254.169.254` |
| Webhook do banco (Pluggy) | defeito: o middleware mandava para `/login` |
| Função `signup` antiga e `handle_new_user` | porta sem uso aberta |
| Preço, pagamento, cupom, IA | não se aplica |
| Salvar estado sozinho e voltar | só no treino; falta nos formulários |
| Envio que falha | falta: em produção o Next troca a mensagem por texto em inglês; login e cadastro perdem o que foi digitado |
| Resposta perdida e novo toque em Salvar | falta: lança a compra duas vezes |
| Login fora do ar | defeito: manda para `/login` como se a sessão tivesse acabado |
| Volta depois de dias | falta atualizar os dados |
| Biometria falhando | existe (desativar a proteção) |
| Tela bloqueando, app fechado no treino | existe |
| Aviso sobre botão | conferir a área segura do iPhone |
| Skeleton, telas de erro e de não encontrado | falta |
| Timeout em API externa e no Supabase | falta |
| Índices (27 FKs), políticas por linha, índice repetido | falta |
| Saldo com mais de 1000 lançamentos | defeito futuro: a API devolve no máximo 1000 linhas e o saldo sairia errado |
| Lembretes um por um, reordenar com N gravações | falta lote |
| Busca | falta adiar a lista (`useDeferredValue`) |
| Code splitting | falta em importar extrato; sobram `gsap`, `three`, Upstash e o player Lottie |
| Arte das telas vazias | defeito: os arquivos `.lottie` nunca existiram e o player é bloqueado pela CSP; fica só o texto |
| Menu flutuante, some com o teclado, menos movimento | existe; encolher ao rolar: proposta visual |
| Alvos de 44 px | falta (vários de 32 px); dá para crescer a área sem mudar o desenho |
| Login: Google primeiro | existe; e-mail como botão: proposta visual |

## Tarefas

1. **Segurança.** Migração 33 (`rate_limits` + `rate_hit`, políticas com posse das referências e `(select auth.uid())`, índices, índice repetido, funções, `transactions.client_key`, `reorder_tasks`); `lib/ratelimit.ts` no banco; login por conta e rede; CSP com nonce no middleware; imagem conferida por conteúdo; push só nos servidores conhecidos; webhook público; comparação de segredo em tempo constante; limites de tamanho; senha nova de 8.
2. **UX.** Mensagens que chegam (`UserError` + `errorText`); sessão vencida e login fora do ar separados; rascunhos (tarefa, evento, lançamento, conta, sugestão, ficha; o cadastro só devolve os campos quando dá erro); chave contra lançamento repetido; Sair limpa rascunhos e avisos do aparelho; atualizar ao voltar; telas de erro.
3. **Performance.** `loading.tsx`, timeouts, páginas de 1000, lembretes em paralelo, busca adiada, importar extrato sob demanda, sair `gsap`, `three`, Upstash e Lottie.
4. **Design sem mudança visual.** Área de toque de 44 px, player quebrado das telas vazias removido (fica o texto, como já aparecia). O resto vira proposta para o Pedro.
5. **Conferência.** Testes, tipos, build, ataques e interrupções no app local, `revisor-final`, correções, HANDOFF, relatório item a item. Publicar só com OK.
