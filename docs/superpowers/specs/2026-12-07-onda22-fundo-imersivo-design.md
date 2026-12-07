# Onda 22: fundo imersivo (foto ou cor) no app inteiro e Dashboard novo

Data: 2026-12-07
Status: spec aprovado em partes pelo dono, aguardando revisão do texto final

## 1. Objetivo

Trocar a cara do app pela direção "imersiva" escolhida pelo dono depois da
pesquisa de inspiração (protótipo em `D:\Projetos\Zenite\testes-design\imersivo\dashboard.html`):

1. Um **fundo de foto ou de cor sólida** atrás do app inteiro, escolhido por
   cada usuário e salvo no perfil do Supabase, para valer em qualquer aparelho.
2. **Menu lateral e tab bar de vidro flutuante** sobre esse fundo.
3. **Dashboard refeito** no estilo tela de bloqueio do iPhone: data, relógio
   grande, saudação, semana, indicadores só com valores e os cards de
   eventos, finanças e tarefas.

As outras telas (Calendário, Finanças, Tarefas, Senhas, Sugestões, Perfil,
Admin) **não são redesenhadas nesta onda**: mantêm os cards atuais, que já são
`.glass`, por cima do fundo. Isso foi validado no comparativo
`testes-design\imersivo\tarefas-comparativo.html` (opção A).

## 2. Decisões do dono (brainstorming de 07/12/2026)

| Pergunta | Decisão | Por quê | Descartado |
|---|---|---|---|
| Direção visual | Imersiva com foto de fundo | O dono achou diferente e gostou, entre 7 direções pesquisadas | apple-design de 10/11/2026 e as outras 6 direções |
| Onde salvar as preferências | No perfil do Supabase | Vale em qualquer aparelho | Só no navegador (cada aparelho com um fundo) |
| Fundo só no Dashboard ou no app todo | App todo (opção A) | Decidido depois de ver o comparativo: o app fica com cara de um produto só | Opção B, que deixava a passagem do Dashboard para as outras telas brusca |
| Tema claro | Com o fundo, o app fica sempre escuro. Como o fundo está sempre ligado (foto ou cor), o tema claro sai do app | Vidro escuro e texto branco leem bem sobre qualquer foto | Vidro claro (perde contraste em foto clara) e tema claro sem foto |
| Onde escolher o fundo | Seção "Aparência" no Perfil e painel rápido aberto pelo botão "Fundo" | Fácil de achar nas configurações e com o resultado visto na hora | Só no Perfil, só no painel rápido |
| Foto própria | Supabase Storage | Aparece igual no PC e no celular | Só no aparelho, sem foto própria nesta onda |
| Ajustes que o usuário controla | Escurecer e desfoque da própria foto de fundo. O vidro dos cards fica fixo | Pedido do dono | Só escurecer, os três do protótipo, nenhum |
| Mini gráficos nos indicadores | Removidos, só os valores | O dono achou que não batiam com a realidade | Manter os gráficos |
| Forma de construir | Abordagem 1: o servidor já entrega a página com o fundo certo | Sem piscar o fundo escuro a cada página | Abordagem 2, fundo carregado no navegador depois da página |
| Migration | Aplicada pelo Claude pelo conector do Supabase, mostrando o SQL e com o "pode" do dono na hora. Se o conector não tiver escrita, pelo SQL Editor no Chrome logado | Pedido do dono, para não precisar colar o SQL à mão | Dono rodar no SQL Editor |

## 3. O estado atual

| Lugar | O que faz hoje |
|---|---|
| `profiles` (banco) | `display_name`, `phone`, `avatar_url`. Nenhuma preferência visual |
| `src/app/layout.tsx` | `ThemeProvider` do next-themes com `defaultTheme="dark"` e troca livre |
| `src/components/layout/sidebar.tsx:94` | `<ThemeToggle />` no menu lateral |
| `src/components/layout/more-sheet.tsx:83` | `<ThemeToggle />` no "Mais" do celular |
| `src/app/(app)/layout.tsx` | Busca o perfil com `getProfile()` e monta Sidebar, `main` e BottomNav sobre o fundo liso `--background` |
| `src/app/globals.css:184` | `.glass`: `--card` a 78% com blur de 14px. É o vidro dos cards em todas as telas |
| `src/lib/storage/upload.ts` | `uploadImageFile()` sobe para `{bucket}/{userId}/...` com tipo, 5 MB e limite de envios |
| `src/app/(app)/page.tsx` | Dashboard atual: indicadores com mini gráfico, eventos, finanças e tarefas |
| `docs/design/README.md` | Guia "Smoked Navy Glass", que proíbe fundo chamativo |

## 4. Dados e armazenamento

### 4.1 Coluna `appearance`

Migration `supabase/migrations/20260701000021_appearance.sql`:

```sql
alter table public.profiles
  add column if not exists appearance jsonb not null default '{}'::jsonb;
```

Formato, conferido por Zod em `src/lib/appearance/schema.ts`. Qualquer campo
ausente ou inválido cai no padrão, campo a campo:

| Campo | Tipo | Padrão |
|---|---|---|
| `mode` | `"photo"` ou `"color"` | `"photo"` |
| `preset` | `"manha"`, `"lago"`, `"floresta"`, `"tarde"`, `"noite"`, `"cidade"` ou `"custom"` | `"lago"` |
| `color` | hex `#RRGGBB` | `"#0B0F17"` |
| `customUrl` | URL do Storage ou `null` | `null` |
| `auto` | booleano (foto pela hora) | `false` |
| `dim` | inteiro de 0 a 80 (% de escurecimento) | `38` |
| `blur` | inteiro de 0 a 20 (px de desfoque da foto) | `0` |

`preset = "custom"` sem `customUrl` vale como `"lago"`.

### 4.2 Pasta `backgrounds` no Storage

Mesma migration, no mesmo modelo do bucket `avatars`:

```sql
insert into storage.buckets (id, name, public) values ('backgrounds', 'backgrounds', true)
  on conflict (id) do nothing;

drop policy if exists "bg_public_read" on storage.objects;
create policy "bg_public_read" on storage.objects for select
  using (bucket_id = 'backgrounds');

drop policy if exists "bg_own_write" on storage.objects;
create policy "bg_own_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bg_own_update" on storage.objects;
create policy "bg_own_update" on storage.objects for update to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bg_own_delete" on storage.objects;
create policy "bg_own_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
```

- A foto é reduzida no navegador para no máximo 1920px no lado maior e
  enviada como JPEG antes de subir, ficando bem abaixo do limite de 4 MB das
  Server Actions.
- O envio usa `uploadImageFile(supabase, "backgrounds", userId, file)`.
- Ao gravar uma foto nova, a anterior do mesmo usuário é apagada da pasta.

### 4.3 Fotos prontas

As 6 fotos do protótipo são baixadas do Unsplash (licença permite uso e
hospedagem própria) e ficam em `public/backgrounds/`:

| Chave | Rótulo | Unsplash |
|---|---|---|
| `manha` | Manhã | `photo-1470071459604-3b5ec3a7fe05` |
| `lago` | Lago | `photo-1501785888041-af3ef285b470` |
| `floresta` | Mata | `photo-1441974231531-c6227db76b6e` |
| `tarde` | Tarde | `photo-1500530855697-b586d89ba3ee` |
| `noite` | Noite | `photo-1519681393784-d120267933ba` |
| `cidade` | Cidade | `photo-1477959858617-67f85cf4f1df` |

Cada uma em duas versões WebP: `{chave}.webp` (2400px de largura) e
`{chave}-thumb.webp` (320px) para o seletor.

Automático pela hora (horário de Brasília): antes das 11h `manha`, antes das
17h `tarde`, depois `noite`.

### 4.4 Cores

As 11 cores do protótipo: Azul-marinho `#0B0F17`, Grafite `#2E2E33`, Azul
`#1E3A5F`, Verde `#1F4D3A`, Vinho `#5A1F33`, Índigo `#3B2F7A`, Café `#5A3E26`,
Petróleo `#0F4C5C`, Ameixa `#4A2A5E`, Terracota `#7A2E2E`, Bronze `#6B4A1F`,
mais um seletor de cor livre. A cor vira
`radial-gradient(120% 80% at 20% 0%, cor, color-mix(in srgb, cor 82%, #000))`,
sem a camada de escurecer.

## 5. Componentes e fluxo

| Unidade | Papel |
|---|---|
| `src/lib/appearance/schema.ts` | Zod, tipos, padrões, listas de fotos e cores |
| `src/lib/appearance/resolve.ts` | Função pura `resolveBackground(prefs, hora)`: devolve `{ kind: "image", src }` ou `{ kind: "color", css }` |
| `src/lib/data/profile.ts` | `getProfile()` passa a trazer `appearance` já validado |
| `src/lib/actions/appearance.ts` | Server Actions `updateAppearance(prefs)` e `uploadBackground(formData)`, com sessão conferida (`requireUser`) e Zod, no padrão das outras actions do projeto |
| `src/components/appearance/appearance-provider.tsx` | Contexto cliente com as preferências salvas e a prévia ao vivo. Mudanças aplicam na hora e salvam 500ms depois da última mexida |
| `src/components/appearance/background-layer.tsx` | Camada fixa atrás de tudo: foto (ou cor), escurecer e desfoque. Cor de base `#0B0F17` enquanto a foto carrega |
| `src/components/appearance/appearance-picker.tsx` | O seletor: Foto ou Cor, 6 fotos mais "Sua foto", 11 cores mais seletor livre, "Automático pela hora", Escurecer e Desfoque |
| `src/components/appearance/appearance-sheet.tsx` | Painel rápido com o seletor, aberto pelo botão "Fundo" |

Fluxo:

1. `(app)/layout.tsx` lê `profile.appearance` e envolve o app no
   `AppearanceProvider` com esse valor. O `BackgroundLayer` é renderizado
   no servidor com o fundo certo, então a página já abre com a foto.
2. Ao mexer no seletor, o provider troca a prévia na hora e agenda o
   `updateAppearance`. Envio de foto própria chama `uploadBackground`, que
   devolve a URL e grava `preset: "custom"`.
3. Se o salvamento falhar, o provider volta para o último valor salvo e
   mostra um aviso.

Mudanças no visual geral:

- `src/app/layout.tsx`: `ThemeProvider` com `forcedTheme="dark"`.
- `ThemeToggle` removido de `sidebar.tsx` e `more-sheet.tsx`. No lugar entra
  o botão "Fundo", que abre o `AppearanceSheet`. O arquivo
  `theme-toggle.tsx` é apagado se não sobrar uso.
- Menu lateral: vidro flutuante com margem de 12px, cantos de 26px,
  `rgb(12 16 26 / .42)`, blur de 26px e borda `rgb(255 255 255 / .18)`;
  item ativo `rgb(255 255 255 / .18)` e texto branco.
- Tab bar do celular: vidro flutuante, 64px de altura, cantos de 32px,
  `rgb(12 16 26 / .5)` com blur de 24px.
- `main` e `AppFrame` ficam transparentes para o fundo aparecer.
- `.glass` continua igual. As outras telas mantêm os cards atuais.

Dashboard (`src/app/(app)/page.tsx`), com os mesmos dados que já busca:

- Topo: data por extenso, relógio grande (componente cliente que atualiza a
  cada minuto), "Bom dia/Boa tarde/Boa noite, {nome}" e os botões "Evento",
  "Nova tarefa" e "Fundo".
- Semana atual com o dia de hoje destacado e pontinhos nos dias com eventos.
- 4 indicadores só com ícone, valor e rótulo: Saldo do mês, Eventos hoje,
  Tarefas pendentes, Faturas abertas.
- Cards "Próximos eventos", "Finanças do mês" e "Tarefas de hoje" como no
  protótipo, com o vidro mais escuro do protótipo (`rgb(12 16 26 / .5)`,
  blur de 24px).

Documentação: `docs/design/README.md` passa a descrever a direção imersiva no
lugar da regra "sem fundo chamativo", e o `HANDOFF.md` registra a Onda 22.

## 6. Erros

| Situação | Comportamento |
|---|---|
| Foto própria com tipo errado, acima de 5 MB ou envios demais | Aviso com o motivo; o fundo anterior continua |
| Falha ao salvar as preferências | Aviso "Não foi possível salvar o fundo"; a prévia volta ao último valor salvo |
| Link da foto própria quebrado | A camada troca para a foto `lago` |
| `appearance` inválido no banco | Valores padrão, campo a campo |
| Foto ainda carregando | Cor de base `#0B0F17`, sem flash branco |
| Desempenho no celular | O desfoque é um `filter` aplicado uma vez na camada fixa, com leve `scale` para não mostrar borda; nada é recalculado na rolagem |
| `prefers-reduced-motion` | Sem transição na troca de fundo |

## 7. Como conferir

O projeto não tem testes automáticos e esta onda não cria essa estrutura.

1. `npm run build` e `npm run lint` passando.
2. Com o app rodando e logado, no PC e em 375x812:
   - trocar as 6 fotos, a cor (lista e seletor livre), o automático e os dois controles;
   - enviar uma foto própria;
   - recarregar e conferir que o fundo continua;
   - abrir em outra aba e ver o mesmo fundo;
   - passar por Calendário, Finanças, Tarefas, Senhas, Sugestões e Perfil com a foto atrás.
3. No Supabase: a coluna existe, a pasta `backgrounds` tem as quatro regras e
   um usuário não consegue gravar na pasta de outro.

## 8. Fora desta onda

- Redesenho das outras telas no estilo do Dashboard.
- Tema claro.
- Controle do vidro dos cards pelo usuário.

## 9. Ajuste pós-entrega (07/12/2026, aprovado pelo dono)

| Decisão | Por quê | Descartado |
|---|---|---|
| Padrão do fundo passa a ser **escurecer 60%** e **desfoque 3px** (antes 38% e 0px) | O dono viu no app e prefere a foto mais escura e levemente desfocada, que deixa os cards mais legíveis | Manter 38/0 |
| Vale para usuário novo e para quem nunca mexeu no fundo (`appearance = '{}'` ou campo ausente); quem já salvou valores fica com eles | Não sobrescrever escolha feita | Migração reescrevendo os valores de todo mundo |
| **Sai a opção "Automático pela hora"** (painel Fundo e Perfil) | O dono não quer a opção | Manter escondida |
| Campo `auto` sai do tipo e do schema; um `auto: true` já salvo no banco é ignorado e vale o `preset` salvo | Leitura tolerante já descarta chaves desconhecidas | Migração para apagar a chave |
| Sai a lógica de hora do fundo (`autoPreset`, prop `hour` do `BackgroundLayer`, timer de 5 min) | Sem o automático ela não tem uso | Deixar código morto |

Plano: (1) `schema.ts` sem `auto` e com `DEFAULT_APPEARANCE` 60/3; (2) `resolve.ts` sem `autoPreset` e sem `hour`; (3) `BackgroundLayer` sem hora; layout sem `spHour`; (4) picker sem a caixa "Automático pela hora" e sem `auto` nos `setAppearance`; provider e `uploadBackground` sem `auto`; (5) `npm run build`, conferência no app, HANDOFF.
