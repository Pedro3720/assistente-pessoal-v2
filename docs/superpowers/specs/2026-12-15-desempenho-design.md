# Desempenho: região, salvar sem refresh repetido e login uma vez por requisição

Data: 15/12/2026. Branch `desempenho` (worktree `D:\Projetos\Zenite\assistente-pessoal-v2-desempenho`), base `main` em `099ed19`.

## 1. Problema

O Pedro sente o Zênite lento: trocar de aba, navegar entre áreas e salvar um lançamento demoram para acontecer.

## 2. O que a medição mostrou

- Em produção a função da Vercel roda em Washington (`x-vercel-id: gru1::iad1`, projeto com `functionDefaultRegions: ["iad1"]`, plano Hobby) e o Supabase fica em São Paulo (`sa-east-1`).
- Logs do Supabase (24 h): cada chamada vinda da Vercel leva de 350 a 770 ms (`/auth/v1/user` em média 341 ms); a mesma chamada vinda de São Paulo leva de 12 a 45 ms. 73% das chamadas vêm de Washington.
- Carregamento real do Dashboard em produção: cerca de 2,2 s só esperando o banco, em 4 passos em fila.
- Dev local (consultas direto para São Paulo), cliques já compilados: Tarefas 230 ms, Calendário 310 ms, Finanças 470 ms, Dashboard 500 ms, troca de aba em Finanças 490 ms.
- Salvar: a Server Action já chama `revalidatePath` (a resposta da ação traz a tela nova) e a janela ainda chama `router.refresh()`, que monta a página inteira de novo. São 48 chamadas de `router.refresh()` em `src/components/**`.
- A sessão é conferida em fila: `auth.getUser()` no layout, no `getProfile()`, na página e no `getProfile()` de novo; o perfil espera o usuário e os dados esperam o perfil.
- O middleware roda `getUser()` também em `/sw.js`, `/manifest.webmanifest`, `/offline.html` e `/pdf.worker.min.mjs`; sem sessão, o `/sw.js` é redirecionado para `/login` (erro "script resource is behind a redirect").
- Banco com 170 lançamentos: índices e RLS não pesam hoje.

Relatório completo: nota `desempenho-relatorio-2026-12-15.md` na pasta de notas da sessão.

## 3. Decisões (brainstorming, uma pergunta por vez)

1. **Escopo: pacote sem mudança visual** (região, refresh repetido, sessão única, middleware). Descartado por agora: esqueletos de carregamento (mudam o visual, precisam de prévia), paralelizar Finanças por dentro (risco médio com dados reais), enxugar o JS, migração do banco (sem ganho com 170 linhas) e Speed Insights.
2. **Região por `vercel.json` no repositório.** Descartado: mudar pelo CLI ou pelo painel (a mudança ficaria fora do código e sem registro).
3. **Tirar o refresh repetido em todas as telas.** Descartado: só em Finanças (as outras áreas continuariam montando a tela duas vezes).
4. **Login guardado por requisição (`cache()` do React).** Descartado: validar o token localmente com `getClaims()`, porque uma sessão derrubada continuaria aceita por até 1 hora.
5. **Testes de salvar com dados reais autorizados:** criar itens "TESTE desempenho" em todas as áreas e apagar cada um logo depois de conferir. Nada de Importar, Zerar Finanças ou mexer em dados existentes.

## 4. Desenho

### 4.1 Região
- Arquivo novo `vercel.json` na raiz: `{ "regions": ["gru1"] }`.
- Nenhuma mudança de código de tela. O middleware continua na borda (Edge), como hoje.
- Uso atual em 30 dias (Active CPU 24%, invocações 10%, memória 8% do Hobby) dá folga para `gru1`, que tem preço maior por unidade.

### 4.2 Salvar sem montar a tela duas vezes
- Regra: em cada componente com `router.refresh()`, ler a ação chamada. Se a ação chama `revalidatePath` para a rota em que a janela está (ou `revalidatePath("/", "layout")`), o `router.refresh()` sai.
- O refresh fica quando a ação não revalida a rota aberta ou quando não há ação do servidor no fluxo (por exemplo, a troca de senha no login e chamadas a rotas `/api`). O plano lista cada componente e a decisão.
- Fechar a janela, aviso (toast), limpar formulário e travas de clique duplo continuam iguais.
- Se algum componente guarda estado local que só era atualizado pelo refresh, ele mantém o comportamento visível de hoje (o plano registra o caso).

### 4.3 Login uma vez por requisição
- Helper novo `getAuthUser()` em `src/lib/auth/user.ts` (`server-only`), embrulhado em `cache()` do React: cria o client do servidor e chama `auth.getUser()` uma vez por requisição.
- Passam a usar o helper: `(app)/layout.tsx`, `(app)/page.tsx`, `(app)/perfil/page.tsx`, `(app)/admin/sugestoes/page.tsx`, `lib/data/profile.ts`, `lib/auth/session.ts` (`requireUser`) e `lib/auth/admin.ts`, onde fizer sentido sem mudar regra.
- `getProfile()` também ganha `cache()`, para o layout e a página dividirem a mesma leitura.
- No Dashboard, perfil e `getDashboardData()` são buscados juntos (`Promise.all`).
- Segurança igual à de hoje: middleware com `getUser()` na borda, `getUser()` real no servidor e RLS `own_rows`.

### 4.4 Middleware
- O matcher passa a ignorar também `sw.js`, `manifest.webmanifest`, `offline.html` e `pdf.worker.min.mjs`. Todo o resto continua passando pela regra atual de sessão.

## 5. Fora do escopo
Esqueletos (`loading.tsx`), Finanças em menos ondas, salvar com menos consultas (pago automático), JS do navegador, migração de higiene do banco, Speed Insights/Analytics.

## 6. Verificação
- `npm run build` e `npm test` a cada etapa, um commit por parte.
- Dev (`localhost`): medir os mesmos cliques da seção 2 antes e depois; em cada janela que perdeu o refresh, salvar um item "TESTE desempenho", ver a tela atualizar sozinha e apagar o item. Áreas: Tarefas, Calendário, Finanças (lançamento de R$ 1,00 numa conta, conta a pagar), Senhas, Sugestões, Perfil (salvar sem mudar o valor).
- Varredura `rg "—|–" src` sem ocorrência nova.
- Produção, só depois do merge e push autorizados pelo Pedro: `x-vercel-id` com `gru1::gru1`, `response.origin_time` das chamadas nos logs do Supabase abaixo de ~50 ms, métricas da Vercel dos últimos 30 minutos.

Prévia visual no navegador (etapa obrigatória do CLAUDE.md antes de codar): não se aplica, porque nada muda na aparência. No lugar dela, a conferência no app da seção acima compara as telas antes e depois.

## 7. Critério de sucesso
Em produção, cliques entre áreas abaixo de ~0,5 s e salvar abaixo de ~1 s, sem diferença visual nem de função.

## 8. Registro
HANDOFF (nova onda de desempenho, com o número livre na hora do merge) e a nota `D:\SegundoCerebro\Projetos\Zênite.md`, com data.
