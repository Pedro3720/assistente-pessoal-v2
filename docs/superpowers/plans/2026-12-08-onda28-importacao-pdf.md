# Onda 28: importação de PDF e categoria pelo histórico, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** importar extrato e fatura em PDF do Bradesco e do Inter (além de OFX e CSV), com categoria pelas regras e pelo histórico do dono e com o que precisa de atenção indo para "Para revisar".

**Architecture:** o PDF é lido no navegador pelo pdf.js e vira linhas de texto com posição; um leitor por modelo transforma as linhas em lançamentos. Módulos puros classificam cada linha (categoria, transferência, pagamento de fatura, parcela) e acham duplicados; uma server action grava tudo num insert só. A janela "Importar extrato" é reescrita para mostrar a origem da categoria e os duplicados.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind v4, Supabase, zod 3, `pdfjs-dist` 4.10.38 (novo), testes com `node --test` (Node 26 tira os tipos sozinho).

**Spec:** `docs/superpowers/specs/2026-12-08-onda28-importacao-pdf-design.md`. Branch: `onda28-importacao-pdf`.

## Global Constraints

- Nunca escreva "—" (travessão) nem "–" em código, texto de UI, comentário ou commit. Validar: `rg "—|–" src scripts` sem ocorrência nova.
- Textos visíveis em pt-BR.
- Módulos puros (`src/lib/parsers/pdf/*` exceto o uso de `pdfjs-dist` dentro de `extractPdfLines`, `src/lib/finance/{merchant-key,categorize,own-transfer,import-plan,import-rows}.ts`) não importam React, Next nem Supabase, para rodarem em `node --test`.
- Testes só com dados inventados. Os PDFs reais do dono (pasta `D:\Downloads`) nunca entram no repositório e nunca são importados de verdade: a conferência manual vai só até a tela de revisão.
- Nada de migração de banco: o que vem de arquivo grava `source = 'ofx'`.
- Dependência nova permitida: só `pdfjs-dist@4.10.38`.
- Comando de testes: `node --import ./scripts/ts-hooks.mjs --test scripts/*.test.mjs` (o `scripts/dates.test.mjs` antigo também roda com ele).
- Validação de cada task: os testes acima e, nas tasks que mexem em app (5, 6 e 7) e na Task 1, `npm run build`.
- Commit: `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit`, mensagem em pt-BR terminando com uma linha em branco e `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Mapa de arquivos

| Arquivo | Task | Papel |
|---|---|---|
| `scripts/ts-hooks.mjs` | 1 | Resolve imports sem extensão e `@/` para o `node --test`. |
| `scripts/copy-pdf-worker.mjs` | 1 | Copia o worker do pdf.js para `public/`. |
| `src/lib/parsers/pdf/types.ts` | 1 | Tipos `PdfCell`, `PdfLine`, `RawItem`, `StatementTx`, `ParsedStatement`. |
| `src/lib/parsers/pdf/text.ts` | 1 | `groupLines`, `lineText`, `textBetween`, `parseBRL`, `monthFromName`, `isoDate`, `brDate`. |
| `src/lib/parsers/pdf/extract.ts` | 1 | `indexOfPdfHeader`, `extractPdfLines` (pdf.js). |
| `scripts/fixtures/import-fixtures.mjs` | 1 a 4 | Linhas inventadas e categorias de teste. |
| `src/lib/parsers/pdf/bradesco-conta.ts`, `inter-conta.ts` | 2 | Leitores de extrato. |
| `src/lib/parsers/pdf/bradesco-cartao.ts`, `inter-cartao.ts`, `detect.ts` | 3 | Leitores de fatura e escolha do modelo. |
| `src/lib/finance/merchant-key.ts`, `categorize.ts`, `own-transfer.ts` | 4 | Chave da loja, categoria sugerida, histórico, Pix próprio. |
| `src/lib/validation/finance.ts` (acréscimo), `src/lib/finance/import-plan.ts`, `import-rows.ts` | 5 | Payload validado, datas de parcela, duplicados, linhas da revisão. |
| `src/lib/actions/import.ts`, `src/lib/actions/review.ts` | 6 | Servidor: contexto, duplicados, gravação; revisão propaga categoria ao grupo de parcelas. |
| `src/components/finance/import-modal.tsx`, `transactions-view.tsx`, `src/components/immersive/glass-sheet.tsx` (tamanho `xl`), `src/lib/actions/finance.ts` | 7 | Janela reescrita; `?filtro=revisar` abre "Para revisar"; sai `bulkCreateTransactions`. |

---

### Task 1: fundação do leitor de PDF (pdf.js, linhas e valores)

**Files:**
- Create: `scripts/ts-hooks.mjs`, `scripts/copy-pdf-worker.mjs`, `src/lib/parsers/pdf/types.ts`, `src/lib/parsers/pdf/text.ts`, `src/lib/parsers/pdf/extract.ts`, `scripts/fixtures/import-fixtures.mjs`
- Modify: `package.json` (dependência e scripts), `.gitignore`
- Test: `scripts/pdf-base.test.mjs`

**Interfaces:**
- Produces: `groupLines(items: RawItem[]): PdfLine[]`, `lineText(l)`, `textBetween(l, min, max)`, `parseBRL(raw): number | null`, `monthFromName(name): number | null`, `isoDate(y, m, d)`, `brDate(s): string | null`, `indexOfPdfHeader(buf: Uint8Array): number`, `extractPdfLines(file: File): Promise<PdfLine[]>`, constantes `PASSWORD_ERROR`, `SCANNED_ERROR`, `OPEN_ERROR`; fixture `L(page, ...rows)`.

- [ ] **Step 1: instalar o pdf.js e preparar o worker**

Run: `npm install pdfjs-dist@4.10.38 --save-exact`

Em `package.json`, dentro de `"scripts"`, acrescente (mantendo os que existem):

```json
"predev": "node scripts/copy-pdf-worker.mjs",
"prebuild": "node scripts/copy-pdf-worker.mjs",
"test": "node --import ./scripts/ts-hooks.mjs --test scripts/*.test.mjs"
```

No fim do `.gitignore`, acrescente:

```
# worker do pdf.js, copiado de node_modules por scripts/copy-pdf-worker.mjs
/public/pdf.worker.min.mjs
```

Crie `scripts/copy-pdf-worker.mjs`:

```js
// Copia o worker do pdf.js para public/, onde o navegador o carrega (/pdf.worker.min.mjs).
// Roda sozinho antes de dev e build (scripts predev e prebuild do package.json).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const src = path.join(path.dirname(require.resolve("pdfjs-dist/package.json")), "build", "pdf.worker.min.mjs");
mkdirSync("public", { recursive: true });
copyFileSync(src, path.join("public", "pdf.worker.min.mjs"));
console.log("pdf.worker.min.mjs copiado para public/");
```

Crie `scripts/ts-hooks.mjs`:

```js
// Permite que `node --test` rode os módulos TypeScript puros do projeto, que importam sem extensão
// ("./text") e com o atalho "@/". O Node já remove os tipos sozinho; aqui só resolvemos o caminho.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = null;
    if (specifier.startsWith("@/")) target = path.join(SRC, specifier.slice(2));
    else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:"))
      target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    if (target && !path.extname(target)) {
      for (const ext of [".ts", ".tsx", "/index.ts"]) {
        if (existsSync(target + ext)) return nextResolve(pathToFileURL(target + ext).href, context);
      }
    }
    if (target && specifier.startsWith("@/")) return nextResolve(pathToFileURL(target).href, context);
    return nextResolve(specifier, context);
  },
});
```

- [ ] **Step 2: escrever o teste que falha**

Crie `scripts/fixtures/import-fixtures.mjs`:

```js
// Dados inventados para os testes da importação (nunca dados reais do dono).

/** Monta PdfLine[] a partir de "texto@x | texto@x", uma string por linha. */
export function L(page, ...rows) {
  return rows.map((r) => ({
    page,
    cells: r.split(" | ").map((p) => {
      const at = p.lastIndexOf("@");
      return { s: p.slice(0, at), x: Number(p.slice(at + 1)) };
    }),
  }));
}
```

Crie `scripts/pdf-base.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-base.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLines, parseBRL, monthFromName } from "../src/lib/parsers/pdf/text.ts";
import { indexOfPdfHeader } from "../src/lib/parsers/pdf/extract.ts";

test("parseBRL entende os formatos dos bancos", () => {
  assert.equal(parseBRL("1.330,28"), 1330.28);
  assert.equal(parseBRL("R$ 26,00"), 26);
  assert.equal(parseBRL("-R$ 1.330,28"), -1330.28);
  assert.equal(parseBRL("+ R$ 1.798,92"), 1798.92);
  assert.equal(parseBRL("1.225,59 -"), -1225.59);
  assert.equal(parseBRL("0652033"), null);
  assert.equal(parseBRL("09/10"), null);
});

test("monthFromName aceita nome e abreviação", () => {
  assert.equal(monthFromName("Dezembro"), 12);
  assert.equal(monthFromName("jul."), 7);
  assert.equal(monthFromName("Março"), 3);
  assert.equal(monthFromName("Saldo"), null);
});

test("groupLines junta pela altura e ordena por x", () => {
  const lines = groupLines([
    { page: 1, x: 300, y: 700, s: "B" },
    { page: 1, x: 40, y: 701.5, s: "A" },
    { page: 1, x: 40, y: 680, s: "C" },
    { page: 1, x: 90, y: 680, s: "  " },
    { page: 2, x: 10, y: 800, s: "D" },
  ]);
  assert.deepEqual(lines, [
    { page: 1, cells: [{ x: 40, s: "A" }, { x: 300, s: "B" }] },
    { page: 1, cells: [{ x: 40, s: "C" }] },
    { page: 2, cells: [{ x: 10, s: "D" }] },
  ]);
});

test("indexOfPdfHeader acha o começo depois de lixo", () => {
  const junk = new Uint8Array([0, 0, 0, 0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
  assert.equal(indexOfPdfHeader(junk), 3);
  assert.equal(indexOfPdfHeader(new TextEncoder().encode("%PDF-1.7")), 0);
  assert.equal(indexOfPdfHeader(new Uint8Array([1, 2, 3])), -1);
});
```

- [ ] **Step 3: rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/pdf-base.test.mjs`
Expected: FAIL (módulo `src/lib/parsers/pdf/text.ts` não encontrado).

- [ ] **Step 4: implementar**

Crie `src/lib/parsers/pdf/types.ts`:

```ts
/** Um pedaço de texto do PDF e a posição horizontal dele (pontos, arredondado). */
export type PdfCell = { x: number; s: string };

/** Uma linha do PDF: pedaços na mesma altura, da esquerda para a direita. */
export type PdfLine = { page: number; cells: PdfCell[] };

/** Pedaço cru vindo do pdf.js, antes de agrupar em linhas. */
export type RawItem = { page: number; x: number; y: number; s: string };

export type StatementLayout = "bradesco-conta" | "inter-conta" | "bradesco-cartao" | "inter-cartao";

/** Um lançamento lido. `amount` positivo é entrada (ou crédito no cartão), negativo é saída (ou compra). */
export type StatementTx = {
  id: string;
  date: string; // AAAA-MM-DD
  description: string;
  amount: number;
  installment: { no: number; total: number } | null;
};

export type ParsedStatement = {
  layout: StatementLayout | "arquivo";
  kind: "conta" | "cartao";
  bank: "Bradesco" | "Inter" | null;
  holder: string | null;
  cardLast4: string[];
  dueDate: string | null;
  total: number | null;
  txs: StatementTx[];
};
```

Crie `src/lib/parsers/pdf/text.ts`:

```ts
import type { PdfLine, RawItem } from "./types";

/**
 * Agrupa os pedaços do pdf.js em linhas: mesma página e altura com até 2 pontos de diferença.
 * Linhas de cima para baixo, pedaços da esquerda para a direita. Pedaços vazios somem.
 */
export function groupLines(items: RawItem[]): PdfLine[] {
  const pages = [...new Set(items.map((i) => i.page))].sort((a, b) => a - b);
  const out: PdfLine[] = [];
  for (const page of pages) {
    const rows: { y: number; cells: { x: number; s: string }[] }[] = [];
    for (const it of items) {
      if (it.page !== page || !it.s.trim()) continue;
      let row = rows.find((r) => Math.abs(r.y - it.y) <= 2);
      if (!row) {
        row = { y: it.y, cells: [] };
        rows.push(row);
      }
      row.cells.push({ x: Math.round(it.x), s: it.s.trim() });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) out.push({ page, cells: r.cells.sort((a, b) => a.x - b.x) });
  }
  return out;
}

/** Texto da linha inteira, pedaços separados por espaço. */
export function lineText(l: PdfLine): string {
  return l.cells.map((c) => c.s).join(" ");
}

/** Texto dos pedaços com x dentro de [min, max). */
export function textBetween(l: PdfLine, min: number, max: number): string {
  return l.cells
    .filter((c) => c.x >= min && c.x < max)
    .map((c) => c.s)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Valor em reais no formato brasileiro. Aceita "1.330,28", "R$ 26,00", "-R$ 26,00", "+ R$ 1.798,92" e
 * "1.225,59 -" (crédito do Bradesco). Devolve null quando o texto não é um valor.
 */
export function parseBRL(raw: string): number | null {
  const t = raw.replace(/\s+/g, " ").trim();
  const m = /^([+-])?\s*(?:R\$)?\s*([+-])?\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s*(-)?$/.exec(t);
  if (!m) return null;
  const v = Number(m[3].replace(/\./g, "").replace(",", "."));
  return m[1] === "-" || m[2] === "-" || m[4] === "-" ? -v : v;
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Número do mês (1 a 12) pelo nome ou abreviação em português ("Dezembro", "jul.", "Março"); null se não for mês. */
export function monthFromName(name: string): number | null {
  const k = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .slice(0, 3);
  const i = MESES.indexOf(k);
  return i === -1 ? null : i + 1;
}

/** "AAAA-MM-DD" a partir de números. */
export function isoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "dd/mm/aaaa" para "AAAA-MM-DD"; null se não for data. */
export function brDate(s: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim());
  return m ? isoDate(Number(m[3]), Number(m[2]), Number(m[1])) : null;
}
```

Crie `src/lib/parsers/pdf/extract.ts`:

```ts
import type { PdfLine, RawItem } from "./types";
import { groupLines } from "./text";

export const PASSWORD_ERROR = "Este PDF tem senha. Abra no app do banco e salve sem senha.";
export const SCANNED_ERROR = "Este PDF é uma imagem (escaneado) e não dá para ler.";
export const OPEN_ERROR = "Não foi possível abrir este PDF.";

/**
 * Onde começa o PDF de verdade ("%PDF-"). Alguns downloads chegam com lixo antes (uma fatura do Inter
 * veio com 450 KB de zeros), e o pdf.js não abre assim. -1 quando não acha nos primeiros 2 MB.
 */
export function indexOfPdfHeader(buf: Uint8Array): number {
  const limit = Math.min(buf.length - 5, 2 * 1024 * 1024);
  for (let i = 0; i <= limit; i++) {
    if (buf[i] === 0x25 && buf[i + 1] === 0x50 && buf[i + 2] === 0x44 && buf[i + 3] === 0x46 && buf[i + 4] === 0x2d) return i;
  }
  return -1;
}

/** Lê o PDF no navegador com o pdf.js e devolve as linhas de texto. Só roda no cliente. */
export async function extractPdfLines(file: File): Promise<PdfLine[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const buf = new Uint8Array(await file.arrayBuffer());
  const start = indexOfPdfHeader(buf);
  if (start === -1) throw new Error(OPEN_ERROR);
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: buf.subarray(start), isEvalSupported: false, verbosity: 0 }).promise;
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException") throw new Error(PASSWORD_ERROR);
    throw new Error(OPEN_ERROR);
  }
  const items: RawItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    for (const it of content.items) {
      if ("str" in it && it.str.trim()) items.push({ page: p, x: it.transform[4], y: it.transform[5], s: it.str });
    }
  }
  await doc.destroy();
  if (items.length === 0) throw new Error(SCANNED_ERROR);
  return groupLines(items);
}
```

- [ ] **Step 5: rodar os testes e o build**

Run: `npm test`
Expected: PASS em todos (os 4 deste arquivo e os de `dates.test.mjs`).

Run: `npm run build`
Expected: "pdf.worker.min.mjs copiado para public/" e "✓ Compiled successfully". Se o TypeScript reclamar do tipo de `doc` em `extract.ts`, tipe como `Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>`.

- [ ] **Step 6: commit**

```bash
git add package.json package-lock.json .gitignore scripts/ts-hooks.mjs scripts/copy-pdf-worker.mjs scripts/pdf-base.test.mjs scripts/fixtures/import-fixtures.mjs src/lib/parsers/pdf
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): base do leitor de PDF com pdf.js

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: leitores de extrato (conta Bradesco e conta Inter)

**Files:**
- Create: `src/lib/parsers/pdf/bradesco-conta.ts`, `src/lib/parsers/pdf/inter-conta.ts`
- Modify: `scripts/fixtures/import-fixtures.mjs` (acrescentar no fim)
- Test: `scripts/pdf-conta.test.mjs`

**Interfaces:**
- Consumes: `PdfLine`, `ParsedStatement`, `StatementTx` (types.ts); `brDate`, `isoDate`, `lineText`, `monthFromName`, `parseBRL`, `textBetween` (text.ts).
- Produces: `parseBradescoConta(lines: PdfLine[]): ParsedStatement`, `parseInterConta(lines: PdfLine[]): ParsedStatement`, `cleanInterDescription(s: string): string`; fixtures `BRADESCO_CONTA`, `INTER_CONTA`.

Regras de cada modelo: seção "Os quatro modelos" do spec.

- [ ] **Step 1: escrever o teste que falha**

Acrescente no fim de `scripts/fixtures/import-fixtures.mjs`:

```js
export const BRADESCO_CONTA = L(1,
  "Bradesco Celular@200",
  "Nome: MARIA TITULAR DA CONTA SILVA@200",
  "Extrato de: Agência: 1234 | Conta: 99999-9@46 | Folha: 1/1@518",
  "Data@46 | Histórico@111 | Docto.@305 | Crédito (R$)@385 | Débito (R$)@452 | Saldo (R$)@520",
  "PIX RECEBIDO@110",
  "09/11/2026@46 | 0652033@303 | 725,00@405 | 725,00@529",
  "REM: Fulano de Tal 09/11@110",
  "PIX ENVIADO@110",
  "0653297@303 | 725,00@469 | 0,00@537",
  "DES: MARIA TITULAR DA CO 09/11@110",
  "PAGTO ELETRON COBRANCA@110",
  "23/11/2026@46 | 0000016@303 | 2.310,68@463 | 3.372,32@523",
  "ADMINISTRADORA EXEMPLO@110",
  "PIX ENVIADO@110",
  "2247524@303 | 1.235,00@463 | 1.109,19@523",
  "DES: Beltrano Souza 22/11@110",
  "26/11/2026@46 | RENTAB.INVEST FACILCRED*@110 | 9937606@303 | 0,01@413 | 1.109,20@523",
  "Total@46 | 725,01@399 | 4.270,68@463 | 25,00@533",
);


export const INTER_CONTA = L(1,
  "Solicitado em:@457 | 08/12/2026 - 12h11@500",
  "MARIA TITULAR DA CONTA SILVA@39",
  "CPF/CNPJ:@39 | 000.000.000-00@81 | ,@137 | Instituição:@141 | Banco Inter@178",
  "Período:@39 | 01/12/2026 a 08/12/2026@69",
  "R$ 632,73@39 | R$ 632,73@120 | R$ 0,00@201",
  "1 de Dezembro de 2026@42 | Saldo do dia:@128 | R$ 996,38@172 | Valor@435 | Saldo por transação@479",
  'Pix enviado: "Cp :90400888-Fulano de Tal"@44 | -R$ 26,00@421 | R$ 996,38@518',
  "4 de Dezembro de 2026@42 | Saldo do dia:@128 | R$ 657,98@172",
  'Pagamento de Titulo: "BANCO BRADESCO S.A."@44 | -R$ 1.330,28@411 | -R$ 529,12@515',
  'Pix recebido: "Cp :02843443-EMPRESA EXEMPLO"@44 | R$ 2.246,00@413 | R$ 657,98@518',
  "SAC:@38 | 0800 940 9999@57 | De@385 | ciência@397",
);
```

Crie `scripts/pdf-conta.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-conta.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBradescoConta } from "../src/lib/parsers/pdf/bradesco-conta.ts";
import { parseInterConta, cleanInterDescription } from "../src/lib/parsers/pdf/inter-conta.ts";
import { BRADESCO_CONTA, INTER_CONTA } from "./fixtures/import-fixtures.mjs";

test("conta Bradesco: várias linhas, data herdada, crédito e débito pela coluna", () => {
  const st = parseBradescoConta(BRADESCO_CONTA);
  assert.equal(st.layout, "bradesco-conta");
  assert.equal(st.kind, "conta");
  assert.equal(st.holder, "MARIA TITULAR DA CONTA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description]),
    [
      ["2026-11-09", 725, "PIX RECEBIDO: Fulano de Tal"],
      ["2026-11-09", -725, "PIX ENVIADO: MARIA TITULAR DA CO"],
      ["2026-11-23", -2310.68, "PAGTO ELETRON COBRANCA: ADMINISTRADORA EXEMPLO"],
      ["2026-11-23", -1235, "PIX ENVIADO: Beltrano Souza"],
      ["2026-11-26", 0.01, "RENTAB.INVEST FACILCRED*"],
    ]
  );
});

test("conta Inter: data pelo cabeçalho do dia, sinal pelo -R$, saldo ignorado", () => {
  const st = parseInterConta(INTER_CONTA);
  assert.equal(st.layout, "inter-conta");
  assert.equal(st.holder, "MARIA TITULAR DA CONTA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description]),
    [
      ["2026-12-01", -26, "Pix enviado: Fulano de Tal"],
      ["2026-12-04", -1330.28, "Pagamento de Titulo: BANCO BRADESCO S.A."],
      ["2026-12-04", 2246, "Pix recebido: EMPRESA EXEMPLO"],
    ]
  );
  assert.equal(cleanInterDescription('Pix enviado: "Cp :123-Ana"'), "Pix enviado: Ana");
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/pdf-conta.test.mjs`
Expected: FAIL (módulo `bradesco-conta.ts` não encontrado).

- [ ] **Step 3: implementar**

Crie `src/lib/parsers/pdf/bradesco-conta.ts`:

```ts
import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { brDate, lineText, parseBRL, textBetween } from "./text";

const DOC = /^\d{5,}$/;
const DOC_MIN = 290;
const DOC_MAX = 335;

/** Linha de lançamento: tem número de documento na coluna "Docto.". */
function isTxLine(l: PdfLine | undefined): boolean {
  return !!l && l.cells.some((c) => c.x >= DOC_MIN && c.x < DOC_MAX && DOC.test(c.s));
}

/** Linha só de texto (tipo do lançamento ou "REM:/DES:"), sem documento nem valor. */
function isTextLine(l: PdfLine | undefined): boolean {
  return !!l && !isTxLine(l) && !l.cells.some((c) => parseBRL(c.s) !== null) && !brDate(l.cells[0]?.s ?? "");
}

const isRemDes = (l: PdfLine) => /^(REM|DES):/i.test(l.cells[0]?.s ?? "");

/**
 * Extrato da conta do Bradesco (app Bradesco Celular). Cada lançamento ocupa de 1 a 3 linhas: o tipo
 * ("PIX ENVIADO") na linha de cima, a linha com documento e valor, e "REM:/DES:" (ou o nome do
 * favorecido) na de baixo. A data só aparece no primeiro lançamento do dia.
 */
export function parseBradescoConta(lines: PdfLine[]): ParsedStatement {
  const head = lines.findIndex((l) => l.cells.some((c) => c.s.startsWith("Crédito")) && l.cells.some((c) => c.s.startsWith("Débito")));
  if (head === -1) throw new Error("Extrato do Bradesco sem o cabeçalho de colunas.");
  const col = (prefix: string) => lines[head].cells.find((c) => c.s.startsWith(prefix))?.x ?? -1;
  const cols = [
    { kind: "credit" as const, x: col("Crédito") },
    { kind: "debit" as const, x: col("Débito") },
    { kind: "balance" as const, x: col("Saldo") },
  ].filter((c) => c.x >= 0);

  const holderLine = lines.find((l) => /^Nome:/i.test(l.cells[0]?.s ?? ""));
  const holder = holderLine ? lineText(holderLine).replace(/^Nome:\s*/i, "").trim() || null : null;

  const txs: StatementTx[] = [];
  const used = new Set<number>();
  let date: string | null = null;

  for (let i = head + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^Total$/i.test(l.cells[0]?.s ?? "")) break;
    const d = brDate(l.cells[0]?.s ?? "");
    if (d && l.cells[0].x < 100) date = d;
    if (!isTxLine(l) || !date) continue;

    let amount: number | null = null;
    for (const c of l.cells) {
      if (c.x < DOC_MAX) continue;
      const v = parseBRL(c.s);
      if (v === null) continue;
      const nearest = cols.reduce((a, b) => (Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a));
      if (nearest.kind === "credit") amount = Math.abs(v);
      else if (nearest.kind === "debit") amount = -Math.abs(v);
    }
    if (amount === null) continue;

    const parts: string[] = [];
    const prev = lines[i - 1];
    if (i - 1 > head && !used.has(i - 1) && isTextLine(prev) && !isRemDes(prev)) {
      parts.push(lineText(prev));
      used.add(i - 1);
    }
    const inline = textBetween(l, 100, DOC_MIN);
    if (inline) parts.push(inline);
    let detail = "";
    const next = lines[i + 1];
    if (isTextLine(next) && !/^Total$/i.test(next.cells[0]?.s ?? "") && (isRemDes(next) || !isTxLine(lines[i + 2]))) {
      detail = lineText(next)
        .replace(/^(REM|DES):\s*/i, "")
        .replace(/\s+\d{2}\/\d{2}$/, "")
        .trim();
      used.add(i + 1);
    }
    const main = parts.join(" ").replace(/\s+/g, " ").trim();
    const description = main && detail ? `${main}: ${detail}` : main || detail || "Sem descrição";
    txs.push({ id: `bradesco-conta-${txs.length}`, date, description, amount, installment: null });
  }

  return { layout: "bradesco-conta", kind: "conta", bank: "Bradesco", holder, cardLast4: [], dueDate: null, total: null, txs };
}
```

Crie `src/lib/parsers/pdf/inter-conta.ts`:

```ts
import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { isoDate, lineText, monthFromName, parseBRL, textBetween } from "./text";

const DAY = /^(\d{1,2}) de ([A-Za-zÀ-ú]+) de (\d{4})$/;

/** Tira as aspas e o "Cp :12345678-" que o Inter põe antes do nome no Pix. */
export function cleanInterDescription(s: string): string {
  return s
    .replace(/["“”]/g, "")
    .replace(/Cp\s*:\s*\d+-/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extrato da conta do Inter. Um cabeçalho por dia ("4 de Dezembro de 2026 | Saldo do dia") e uma linha
 * por lançamento: descrição, valor (com "-" na saída) e saldo por transação, que é ignorado.
 */
export function parseInterConta(lines: PdfLine[]): ParsedStatement {
  const cpf = lines.findIndex((l) => /^CPF\/CNPJ/i.test(l.cells[0]?.s ?? ""));
  const holder = cpf > 0 ? lineText(lines[cpf - 1]).trim() || null : null;

  const txs: StatementTx[] = [];
  let date: string | null = null;
  for (const l of lines) {
    const first = l.cells[0];
    if (!first) continue;
    const day = DAY.exec(first.s);
    if (day) {
      const m = monthFromName(day[2]);
      if (m) date = isoDate(Number(day[3]), m, Number(day[1]));
      continue;
    }
    if (!date || first.x >= 100) continue;
    const valueCell = l.cells.find((c) => c.x >= 380 && c.x < 470 && parseBRL(c.s) !== null);
    if (!valueCell) continue;
    const amount = parseBRL(valueCell.s)!;
    const description = cleanInterDescription(textBetween(l, 0, 380)) || "Sem descrição";
    txs.push({ id: `inter-conta-${txs.length}`, date, description, amount, installment: null });
  }

  return { layout: "inter-conta", kind: "conta", bank: "Inter", holder, cardLast4: [], dueDate: null, total: null, txs };
}
```

- [ ] **Step 4: rodar e ver passar**

Run: `npm test`
Expected: PASS em todos.

- [ ] **Step 5: commit**

```bash
git add scripts/fixtures/import-fixtures.mjs scripts/pdf-conta.test.mjs src/lib/parsers/pdf/bradesco-conta.ts src/lib/parsers/pdf/inter-conta.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): leitores de extrato do Bradesco e do Inter em PDF

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: leitores de fatura e escolha do modelo

**Files:**
- Create: `src/lib/parsers/pdf/bradesco-cartao.ts`, `src/lib/parsers/pdf/inter-cartao.ts`, `src/lib/parsers/pdf/detect.ts`
- Modify: `scripts/fixtures/import-fixtures.mjs` (acrescentar no fim)
- Test: `scripts/pdf-cartao.test.mjs`

**Interfaces:**
- Consumes: os leitores de conta da Task 2 e os utilitários da Task 1.
- Produces: `parseBradescoCartao`, `parseInterCartao`, `splitTrailingInstallment(desc)`, `parseStatementLines(lines: PdfLine[]): ParsedStatement`, `UNKNOWN_FORMAT`; fixtures `BRADESCO_CARTAO`, `INTER_CARTAO`.

- [ ] **Step 1: escrever o teste que falha**

Acrescente no fim de `scripts/fixtures/import-fixtures.mjs`:

```js
export const BRADESCO_CARTAO = [
  ...L(1,
    "Fatura Mensal@54",
    "Total de fatura@50 | Vencimento@177 | Limite de compras@285",
    "R$ 517,15@65 | 08/01/2027@180 | R$ 8.300,00@307",
  ),
  ...L(2,
    "Número do Cartão@40 | 4532 XXXX XXXX 1111@130",
    "Data@45 | Histórico de Lançamentos@67 | Cidade@204 | US$@253 | R$@332 | Limites@365",
    "06/12@45 | PAG BOLETO BANCARIO@74 | 1.225,59 -@321 | Total@401",
    "MARIA TITULAR@45 | Cartão@210 | 4532 XXXX XXXX 1111@232",
    "04/03@45 | LOJA EXEMPLO@67 | 09/10@115 | JOINVILLE@205 | 298,95@326 | Compras@364 | R$ 8.300,00@401",
    "31/12@45 | CEA MODAS 0247 RIO G01/02@67 | DE DO SUL@205 | 65,00@329",
    "02/01@45 | 99@67 | SAO PAULO@205 | 7,20@332",
    "Total para MARIA TITULAR@45 | 371,15@318",
    "MARIA TITULAR@45 | Cartão@210 | 4532 XXXX XXXX 2222@232",
    "01/10@45 | LOJA DOIS 02/06@67 | JOINVILLE@205 | 146,00@326",
    "Total da fatura em real@45 | 517,15@317",
  ),
];


export const INTER_CARTAO = [
  ...L(1,
    "Resumo da fatura@336",
    "Data de Vencimento@328",
    "Este é o valor que você precisa pagar nesse mês@52 | 12/12/2026@328",
  ),
  ...L(3,
    "Fatura atual@30 | R$@373 | 382,89@385",
    "MARIA TITULAR DA SILVA@208",
    "2306****1111@256 | 12/12/2026@328 | R$@387 | 382,89@395",
    "Despesas da fatura@18",
    "CARTÃO@24 | 2306****1111@57",
    "08 de jul. 2026@24 | LOJA EXEMPLO@77 | (Parcela 05 de 12)@138 | -@300 | R$ 185,69@392",
    "11 de nov. 2026@24 | PAGAMENTO ON LINE@77 | -@300 | + R$ 1.798,92@380",
    "Total CARTÃO@24 | 2306****1111@64 | R$@392 | 185,69@401",
    "CARTÃO@24 | 2306****2222@57",
    "05 de nov. 2026@24 | DL *UberRides@77 | -@300 | R$ 5,32@400",
    "01 de dez. 2026@24 | IFD*IFOOD CLUB@77 | -@300 | R$ 191,88@396",
  ),
  ...L(6,
    "Próxima fatura@237",
    "08 de jan. 2027@24 | NAO ENTRA@77 | R$ 10,00@392",
  ),
];
```

Crie `scripts/pdf-cartao.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-cartao.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStatementLines, UNKNOWN_FORMAT } from "../src/lib/parsers/pdf/detect.ts";
import { splitTrailingInstallment } from "../src/lib/parsers/pdf/bradesco-cartao.ts";
import { L, BRADESCO_CONTA, INTER_CONTA, BRADESCO_CARTAO, INTER_CARTAO } from "./fixtures/import-fixtures.mjs";

test("fatura Bradesco: ano pelo vencimento, parcela separada e grudada, crédito marcado", () => {
  const st = parseStatementLines(BRADESCO_CARTAO);
  assert.equal(st.layout, "bradesco-cartao");
  assert.equal(st.kind, "cartao");
  assert.equal(st.dueDate, "2027-01-08");
  assert.equal(st.total, 517.15);
  assert.deepEqual(st.cardLast4, ["1111", "2222"]);
  assert.equal(st.holder, "MARIA TITULAR");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description, t.installment]),
    [
      ["2026-12-06", 1225.59, "PAG BOLETO BANCARIO", null],
      ["2026-03-04", -298.95, "LOJA EXEMPLO", { no: 9, total: 10 }],
      ["2026-12-31", -65, "CEA MODAS 0247 RIO G", { no: 1, total: 2 }],
      ["2027-01-02", -7.2, "99", null],
      ["2026-10-01", -146, "LOJA DOIS", { no: 2, total: 6 }],
    ]
  );
  assert.deepEqual(splitTrailingInstallment("LOJA 13/12"), { description: "LOJA 13/12", installment: null });
});

test("fatura Inter: só Despesas da fatura, parcela entre parênteses, + R$ é crédito", () => {
  const st = parseStatementLines(INTER_CARTAO);
  assert.equal(st.layout, "inter-cartao");
  assert.equal(st.dueDate, "2026-12-12");
  assert.equal(st.total, 382.89);
  assert.deepEqual(st.cardLast4, ["1111", "2222"]);
  assert.equal(st.holder, "MARIA TITULAR DA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description, t.installment]),
    [
      ["2026-07-08", -185.69, "LOJA EXEMPLO", { no: 5, total: 12 }],
      ["2026-11-11", 1798.92, "PAGAMENTO ON LINE", null],
      ["2026-11-05", -5.32, "DL *UberRides", null],
      ["2026-12-01", -191.88, "IFD*IFOOD CLUB", null],
    ]
  );
});

test("detect escolhe o modelo certo e recusa o desconhecido", () => {
  assert.equal(parseStatementLines(BRADESCO_CONTA).layout, "bradesco-conta");
  assert.equal(parseStatementLines(INTER_CONTA).layout, "inter-conta");
  assert.equal(parseStatementLines(BRADESCO_CARTAO).layout, "bradesco-cartao");
  assert.equal(parseStatementLines(INTER_CARTAO).layout, "inter-cartao");
  assert.throws(() => parseStatementLines(L(1, "Banco Qualquer@10", "Extrato@10")), { message: UNKNOWN_FORMAT });
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/pdf-cartao.test.mjs`
Expected: FAIL (módulo `detect.ts` não encontrado).

- [ ] **Step 3: implementar**

Crie `src/lib/parsers/pdf/bradesco-cartao.ts`:

```ts
import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { brDate, isoDate, parseBRL, textBetween } from "./text";

const SHORT_DATE = /^(\d{2})\/(\d{2})$/;
const CARD = /^\d{4} XXXX XXXX (\d{4})$/;

/** Separa "kk/nn" do fim da descrição, mesmo grudado ("RIO G01/02"). */
export function splitTrailingInstallment(desc: string): { description: string; installment: { no: number; total: number } | null } {
  const m = /\s*(\d{2})\/(\d{2})$/.exec(desc);
  if (m) {
    const no = Number(m[1]);
    const total = Number(m[2]);
    if (total >= 2 && no >= 1 && no <= total) {
      return { description: desc.slice(0, m.index).trim(), installment: { no, total } };
    }
  }
  return { description: desc.trim(), installment: null };
}

/** Valor abaixo do rótulo (mesma coluna, até 2 linhas depois). */
function valueBelow(lines: PdfLine[], label: string, pick: (s: string) => string | null): string | null {
  for (let i = 0; i < lines.length; i++) {
    const cell = lines[i].cells.find((c) => c.s === label);
    if (!cell) continue;
    for (const l of lines.slice(i + 1, i + 3)) {
      const near = l.cells.filter((c) => Math.abs(c.x - cell.x) <= 30);
      for (const c of near) {
        const v = pick(c.s);
        if (v !== null) return v;
      }
    }
  }
  return null;
}

/**
 * Fatura do cartão Bradesco. Lançamentos com "dd/mm" (sem ano), descrição, cidade e valor; crédito com
 * " -" no fim. Tudo à direita de x = 360 é o quadro de limites e taxas, ignorado.
 */
export function parseBradescoCartao(lines: PdfLine[]): ParsedStatement {
  const dueDate = valueBelow(lines, "Vencimento", (s) => brDate(s));
  const totalText = valueBelow(lines, "Total de fatura", (s) => (parseBRL(s) !== null ? s : null));
  const total = totalText ? parseBRL(totalText) : null;

  const cardLast4: string[] = [];
  let holder: string | null = null;
  for (const l of lines) {
    for (const c of l.cells) {
      const m = CARD.exec(c.s);
      if (m && !cardLast4.includes(m[1])) cardLast4.push(m[1]);
    }
    if (!holder && l.cells.some((c) => c.s === "Cartão") && l.cells.some((c) => CARD.test(c.s))) {
      holder = l.cells[0].s;
    }
  }

  const [dy, dm] = dueDate ? dueDate.split("-").map(Number) : [new Date().getFullYear(), 12];
  const txs: StatementTx[] = [];
  for (const l of lines) {
    const first = l.cells[0];
    const d = first && first.x < 60 ? SHORT_DATE.exec(first.s) : null;
    if (!d) continue;
    const valueCell = l.cells.find((c) => c.x >= 300 && c.x < 350 && parseBRL(c.s) !== null);
    if (!valueCell) continue;
    const v = parseBRL(valueCell.s)!;
    const day = Number(d[1]);
    const month = Number(d[2]);
    const year = month > dm ? dy - 1 : dy;
    const raw = textBetween(l, 60, 195);
    const { description, installment } = splitTrailingInstallment(raw);
    txs.push({
      id: `bradesco-cartao-${txs.length}`,
      date: isoDate(year, month, day),
      description: description || "Sem descrição",
      // compra é saída (negativa); o crédito ("1.225,59 -") chega negativo do parseBRL e vira entrada
      amount: v < 0 ? Math.abs(v) : -v,
      installment,
    });
  }

  return { layout: "bradesco-cartao", kind: "cartao", bank: "Bradesco", holder, cardLast4, dueDate, total, txs };
}
```

Crie `src/lib/parsers/pdf/inter-cartao.ts`:

```ts
import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { brDate, isoDate, lineText, monthFromName, parseBRL, textBetween } from "./text";

const DATE = /^(\d{1,2}) de ([A-Za-zÀ-ú]+)\.? (\d{4})$/;
const CARD = /^\d{4}\*{4}(\d{4})$/;
const PARCELA = /\(\s*Parcela\s+(\d+)\s+de\s+(\d+)\s*\)/i;

/**
 * Fatura do cartão Inter. Só as páginas de "Despesas da fatura": data "08 de jul. 2026", descrição com
 * "(Parcela 05 de 12)" quando parcelada, coluna "Beneficiário" ("-") e valor "R$ 185,69" (crédito com
 * "+ R$"). A seção "Próxima fatura" é ignorada.
 */
export function parseInterCartao(lines: PdfLine[]): ParsedStatement {
  let dueDate: string | null = null;
  for (let i = 0; i < lines.length && !dueDate; i++) {
    const label = lines[i].cells.find((c) => c.s === "Data de Vencimento");
    if (!label) continue;
    for (const l of lines.slice(i, i + 3)) {
      const c = l.cells.find((c) => Math.abs(c.x - label.x) <= 30 && brDate(c.s));
      if (c) {
        dueDate = brDate(c.s);
        break;
      }
    }
  }

  const totalLine = lines.find((l) => l.cells[0]?.s === "Fatura atual");
  const total = totalLine ? parseBRL(totalLine.cells.slice(1).map((c) => c.s).join(" ")) : null;

  const cardLast4: string[] = [];
  let holder: string | null = null;
  lines.forEach((l, i) => {
    if (/^CARTÃO$/i.test(l.cells[0]?.s ?? "")) {
      const m = CARD.exec(l.cells[1]?.s ?? "");
      if (m && !cardLast4.includes(m[1])) cardLast4.push(m[1]);
    }
    // cabeçalho de página: nome do titular numa linha, cartão e vencimento na seguinte
    if (!holder && i > 0 && CARD.test(l.cells[0]?.s ?? "") && l.cells.some((c) => brDate(c.s))) {
      const name = lineText(lines[i - 1]).trim();
      if (/^[A-ZÀ-Ú ]{5,}$/.test(name)) holder = name;
    }
  });

  const txs: StatementTx[] = [];
  let inSection = false;
  for (const l of lines) {
    const text = lineText(l);
    if (text.includes("Despesas da fatura")) inSection = true;
    if (text.includes("Próxima fatura")) inSection = false;
    if (!inSection) continue;
    const first = l.cells[0];
    const d = first && first.x < 60 ? DATE.exec(first.s) : null;
    if (!d) continue;
    const month = monthFromName(d[2]);
    const valueCell = l.cells.find((c) => c.x >= 370 && parseBRL(c.s) !== null);
    if (!month || !valueCell) continue;
    const v = parseBRL(valueCell.s)!;
    let description = textBetween(l, 60, 290);
    let installment: StatementTx["installment"] = null;
    const p = PARCELA.exec(description);
    if (p) {
      installment = { no: Number(p[1]), total: Number(p[2]) };
      description = description.replace(PARCELA, "").replace(/\s+/g, " ").trim();
    }
    const isCredit = /^\+/.test(valueCell.s.trim());
    txs.push({
      id: `inter-cartao-${txs.length}`,
      date: isoDate(Number(d[3]), month, Number(d[1])),
      description: description || "Sem descrição",
      amount: isCredit ? Math.abs(v) : -Math.abs(v),
      installment,
    });
  }

  return { layout: "inter-cartao", kind: "cartao", bank: "Inter", holder, cardLast4, dueDate, total, txs };
}
```

Crie `src/lib/parsers/pdf/detect.ts`:

```ts
import type { ParsedStatement, PdfLine } from "./types";
import { lineText } from "./text";
import { parseBradescoConta } from "./bradesco-conta";
import { parseInterConta } from "./inter-conta";
import { parseBradescoCartao } from "./bradesco-cartao";
import { parseInterCartao } from "./inter-cartao";

export const UNKNOWN_FORMAT =
  "Formato não reconhecido. Aceitos: extrato e fatura do Bradesco e do Inter em PDF, ou OFX e CSV de qualquer banco.";

/** Descobre qual dos quatro modelos é o PDF e lê os lançamentos. */
export function parseStatementLines(lines: PdfLine[]): ParsedStatement {
  const all = lines.map(lineText).join("\n");
  const has = (s: string) => all.includes(s);
  if (has("Fatura Mensal") && has("Histórico de Lançamentos")) return parseBradescoCartao(lines);
  if (has("Despesas da fatura") && has("Resumo da fatura")) return parseInterCartao(lines);
  if (has("Extrato de:") && has("Histórico") && has("Docto.")) return parseBradescoConta(lines);
  if (has("Banco Inter") && has("Saldo do dia")) return parseInterConta(lines);
  throw new Error(UNKNOWN_FORMAT);
}
```

- [ ] **Step 4: rodar e ver passar**

Run: `npm test`
Expected: PASS em todos.

- [ ] **Step 5: commit**

```bash
git add scripts/fixtures/import-fixtures.mjs scripts/pdf-cartao.test.mjs src/lib/parsers/pdf/bradesco-cartao.ts src/lib/parsers/pdf/inter-cartao.ts src/lib/parsers/pdf/detect.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): leitores de fatura do Bradesco e do Inter e escolha do modelo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: categoria pelo histórico, regras e Pix próprio

**Files:**
- Create: `src/lib/finance/merchant-key.ts`, `src/lib/finance/categorize.ts`, `src/lib/finance/own-transfer.ts`
- Modify: `scripts/fixtures/import-fixtures.mjs` (acrescentar no fim)
- Test: `scripts/categorize.test.mjs`

**Interfaces:**
- Consumes: `normalizeText` (`src/lib/finance/text.ts`), `matchRule` (`src/lib/finance/rules.ts`), ambos existentes.
- Produces: `merchantKey(desc): string`; `type CategorySource = "rule" | "history" | "keyword" | "none"`; `type HistoryEntry = { categoryId; type; count; last }`; `type CategorizeContext = { rules; history; categories }`; `suggestCategory(desc, type, ctx): { categoryId: number | null; source: CategorySource }`; `isCardPaymentText(desc): boolean`; `buildHistory(rows): Record<string, HistoryEntry[]>`; `isOwnTransfer(desc, holder): boolean`; fixture `CATS`.

A lista fixa de palavras sai de `import-modal.tsx` (a Task 7 apaga a cópia antiga) e muda em três pontos: sem "Outros" e "Outras Receitas" de reserva, "99" vira "99app" e "99 pop", e entra "rentab" (rendimento do Bradesco).

- [ ] **Step 1: escrever o teste que falha**

Acrescente no fim de `scripts/fixtures/import-fixtures.mjs`:

```js
export const CATS = [
  { id: 1, name: "Alimentação", kind: "expense" },
  { id: 2, name: "Transporte", kind: "expense" },
  { id: 3, name: "Lazer", kind: "expense" },
  { id: 4, name: "Outras Receitas", kind: "income" },
];
```

Crie `scripts/categorize.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/categorize.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { merchantKey } from "../src/lib/finance/merchant-key.ts";
import { suggestCategory, isCardPaymentText, buildHistory } from "../src/lib/finance/categorize.ts";
import { isOwnTransfer } from "../src/lib/finance/own-transfer.ts";
import { CATS } from "./fixtures/import-fixtures.mjs";

test("merchantKey junta variações da mesma loja", () => {
  assert.equal(merchantKey("DL *UberRides"), "uberrides");
  assert.equal(merchantKey("DL*UberRides"), "uberrides");
  assert.equal(merchantKey("PIX RECEBIDO: DANIELLE DE LIMA VIAN"), "danielle lima");
  assert.equal(merchantKey("Pix recebido: Danielle de Lima Viana"), "danielle lima");
  assert.equal(merchantKey("IFD*IFOOD CLUB"), "ifood club");
  assert.equal(merchantKey("JIM.COM* DANIELLE DE (Parcela 05 de 12)"), "danielle");
  assert.equal(merchantKey("99"), "99");
});


test("suggestCategory: regra, histórico, palavra, nenhuma", () => {
  const ctx = {
    rules: [{ pattern: "barzin", category_id: 3 }],
    history: {
      uberrides: [
        { categoryId: 2, type: "expense", count: 5, last: "2026-11-01" },
        { categoryId: 3, type: "expense", count: 5, last: "2026-11-20" },
      ],
    },
    categories: CATS,
  };
  assert.deepEqual(suggestCategory("BARZIN RJ CHOPERIA", "expense", ctx), { categoryId: 3, source: "rule" });
  // empate no histórico: vence a usada por último
  assert.deepEqual(suggestCategory("DL *UberRides", "expense", ctx), { categoryId: 3, source: "history" });
  assert.deepEqual(suggestCategory("Uber UBER *TRIP", "expense", ctx), { categoryId: 2, source: "keyword" });
  assert.deepEqual(suggestCategory("LOJA DESCONHECIDA", "expense", ctx), { categoryId: null, source: "none" });
  // histórico de despesa não vale para receita
  assert.deepEqual(suggestCategory("DL *UberRides", "income", ctx), { categoryId: null, source: "none" });
  assert.equal(isCardPaymentText("PAGTO FATURA CARTAO"), true);
  assert.equal(isCardPaymentText("PIX ENVIADO"), false);
});

test("isOwnTransfer reconhece o titular com nome cortado", () => {
  const h = "MARIA TITULAR DA CONTA SILVA";
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA TITULAR DA CO", h), true);
  assert.equal(isOwnTransfer("Pix recebido: Maria Titular da Conta Silva", h), true);
  assert.equal(isOwnTransfer("PIX ENVIADO: Fulano de Tal", h), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA", h), false);
  assert.equal(isOwnTransfer("PAGTO ELETRON COBRANCA: MARIA TITULAR DA CO", h), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA TITULAR DA CO", null), false);
});

test("buildHistory conta usos por loja e tipo", () => {
  const h = buildHistory([
    { description: "DL *UberRides", type: "expense", category_id: 2, occurred_on: "2026-11-01" },
    { description: "DL*UberRides", type: "expense", category_id: 2, occurred_on: "2026-11-09" },
    { description: "Loja (5/12)", type: "expense", category_id: 3, occurred_on: "2026-10-01" },
    { description: "Sem cat", type: "expense", category_id: null, occurred_on: "2026-10-01" },
  ]);
  assert.deepEqual(h.uberrides, [{ categoryId: 2, type: "expense", count: 2, last: "2026-11-09" }]);
  assert.deepEqual(h.loja, [{ categoryId: 3, type: "expense", count: 1, last: "2026-10-01" }]);
  assert.equal(h["sem cat"], undefined);
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/categorize.test.mjs`
Expected: FAIL (módulo `merchant-key.ts` não encontrado).

- [ ] **Step 3: implementar**

Crie `src/lib/finance/merchant-key.ts`:

```ts
import { normalizeText } from "./text";

/** Palavras que não identificam a loja: prefixos de adquirente, tipo de Pix e ligação. */
const IGNORE = new Set([
  "dl", "ifd", "ebn", "pg", "pag", "mp", "jim", "com", "infpay",
  "pix", "enviado", "recebido", "rem", "des", "cp", "ted", "doc",
  "de", "da", "do", "dos", "das", "e",
]);

/**
 * Chave da loja ou pessoa de uma descrição, para achar o mesmo estabelecimento no histórico:
 * as duas primeiras palavras que importam, sem parcela, números soltos e prefixos de adquirente.
 * "DL *UberRides" e "DL*UberRides" viram "uberrides"; "PIX RECEBIDO: DANIELLE DE LIMA VIAN" e
 * "Pix recebido: Danielle de Lima Viana" viram "danielle lima". Sobrando só número ("99"), fica ele.
 */
export function merchantKey(description: string): string {
  const base = normalizeText(description)
    .replace(/\bparcela \d+ de \d+\b/g, " ")
    .replace(/\b\d{2} \d{2}$/, " ")
    .trim();
  const words = base.split(" ").filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !IGNORE.has(w));
  if (words.length > 0) return words.slice(0, 2).join(" ");
  return base.split(" ").filter(Boolean).slice(0, 2).join(" ");
}
```

Crie `src/lib/finance/categorize.ts`:

```ts
import { normalizeText } from "./text";
import { matchRule } from "./rules";
import { merchantKey } from "./merchant-key";

type Kind = "income" | "expense";

export type CategorySource = "rule" | "history" | "keyword" | "none";

/** Uso de uma categoria para uma chave de loja no histórico. */
export type HistoryEntry = { categoryId: number; type: Kind; count: number; last: string };

export type CategorizeContext = {
  rules: { pattern: string; category_id: number }[];
  /** chave de `merchantKey` para os usos de categoria daquela loja */
  history: Record<string, HistoryEntry[]>;
  categories: { id: number; name: string; kind: Kind }[];
};

/** Palavras da lista fixa: última tentativa, sempre tratada como sugestão a revisar. */
const KEYWORDS: [keyword: string, category: string, type: Kind][] = [
  ["supermercado", "Alimentação", "expense"],
  ["mercado", "Alimentação", "expense"],
  ["padaria", "Alimentação", "expense"],
  ["restaurante", "Alimentação", "expense"],
  ["lanchonete", "Alimentação", "expense"],
  ["ifood", "Alimentação", "expense"],
  ["rappi", "Alimentação", "expense"],
  ["acougue", "Alimentação", "expense"],
  ["hortifruti", "Alimentação", "expense"],
  ["uber", "Transporte", "expense"],
  ["99app", "Transporte", "expense"],
  ["99 pop", "Transporte", "expense"],
  ["cabify", "Transporte", "expense"],
  ["posto", "Transporte", "expense"],
  ["gasolina", "Transporte", "expense"],
  ["combustivel", "Transporte", "expense"],
  ["estacionamento", "Transporte", "expense"],
  ["pedagio", "Transporte", "expense"],
  ["aluguel", "Moradia", "expense"],
  ["condominio", "Moradia", "expense"],
  ["iptu", "Moradia", "expense"],
  ["energia", "Moradia", "expense"],
  ["enel", "Moradia", "expense"],
  ["internet", "Moradia", "expense"],
  ["vivo", "Moradia", "expense"],
  ["claro", "Moradia", "expense"],
  ["farmacia", "Saúde", "expense"],
  ["drogaria", "Saúde", "expense"],
  ["hospital", "Saúde", "expense"],
  ["clinica", "Saúde", "expense"],
  ["unimed", "Saúde", "expense"],
  ["academia", "Saúde", "expense"],
  ["faculdade", "Educação", "expense"],
  ["escola", "Educação", "expense"],
  ["mensalidade", "Educação", "expense"],
  ["curso", "Educação", "expense"],
  ["cinema", "Lazer", "expense"],
  ["shopping", "Lazer", "expense"],
  ["netflix", "Assinaturas", "expense"],
  ["spotify", "Assinaturas", "expense"],
  ["amazon prime", "Assinaturas", "expense"],
  ["disney", "Assinaturas", "expense"],
  ["salario", "Salário", "income"],
  ["vencimento", "Salário", "income"],
  ["rendimento", "Investimentos", "income"],
  ["rentab", "Investimentos", "income"],
  ["dividendo", "Investimentos", "income"],
  ["resgate", "Investimentos", "income"],
];

const CARD_PAYMENT = ["pagamento de fatura", "pagto fatura", "pagamento cartao", "pag cartao", "fatura cartao"];

/** A palavra aparece no começo de alguma palavra da descrição ("uber" bate em "UberRides"). */
function hasWord(desc: string, keyword: string): boolean {
  return ` ${normalizeText(desc)}`.includes(` ${normalizeText(keyword)}`);
}

/** Texto de pagamento de fatura de cartão ("PAGTO FATURA", "Pagamento cartão"...). */
export function isCardPaymentText(desc: string): boolean {
  return CARD_PAYMENT.some((k) => hasWord(desc, k));
}

/**
 * Categoria sugerida e de onde ela veio, em ordem de certeza: regra do usuário, histórico (categoria do
 * mesmo tipo mais usada para a mesma loja; empate vai para a usada por último), lista fixa de palavras.
 * Sem nada, `{ categoryId: null, source: "none" }`.
 */
export function suggestCategory(desc: string, type: Kind, ctx: CategorizeContext): { categoryId: number | null; source: CategorySource } {
  const kindOf = (id: number) => ctx.categories.find((c) => c.id === id)?.kind;

  const ruled = matchRule(desc, ctx.rules.filter((r) => kindOf(r.category_id) === type));
  if (ruled !== null) return { categoryId: ruled, source: "rule" };

  const uses = (ctx.history[merchantKey(desc)] ?? []).filter((h) => h.type === type);
  if (uses.length > 0) {
    const best = [...uses].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))[0];
    return { categoryId: best.categoryId, source: "history" };
  }

  for (const [kw, name, kwType] of KEYWORDS) {
    if (kwType !== type || !hasWord(desc, kw)) continue;
    const cat = ctx.categories.find((c) => c.kind === type && c.name === name);
    if (cat) return { categoryId: cat.id, source: "keyword" };
  }
  return { categoryId: null, source: "none" };
}

/**
 * Histórico por loja a partir de lançamentos já categorizados: para cada `merchantKey`, quantas vezes
 * cada categoria foi usada (por tipo) e a data mais recente.
 */
export function buildHistory(
  rows: { description: string; type: Kind; category_id: number | null; occurred_on: string }[]
): Record<string, HistoryEntry[]> {
  const out: Record<string, HistoryEntry[]> = {};
  for (const r of rows) {
    if (r.category_id === null) continue;
    const key = merchantKey(r.description);
    if (!key) continue;
    const list = (out[key] ??= []);
    const e = list.find((h) => h.categoryId === r.category_id && h.type === r.type);
    if (e) {
      e.count += 1;
      if (r.occurred_on > e.last) e.last = r.occurred_on;
    } else {
      list.push({ categoryId: r.category_id, type: r.type, count: 1, last: r.occurred_on });
    }
  }
  return out;
}
```

Crie `src/lib/finance/own-transfer.ts`:

```ts
import { normalizeText } from "./text";

/**
 * Pix (ou TED) para o próprio titular: o nome depois do último ":" bate com o titular lido no PDF.
 * O Bradesco corta o nome em 20 caracteres ("PEDRO VICTOR VIANA PI"), então vale prefixo nos dois
 * sentidos, comparando sem espaços, com no mínimo 12 letras.
 */
export function isOwnTransfer(desc: string, holder: string | null): boolean {
  if (!holder || !/\b(pix|ted|doc|transf)/i.test(desc)) return false;
  const idx = desc.lastIndexOf(":");
  if (idx === -1) return false;
  const name = normalizeText(desc.slice(idx + 1)).replace(/ /g, "");
  const own = normalizeText(holder).replace(/ /g, "");
  const shorter = Math.min(name.length, own.length);
  return shorter >= 12 && (own.startsWith(name) || name.startsWith(own));
}
```

- [ ] **Step 4: rodar e ver passar**

Run: `npm test`
Expected: PASS em todos.

- [ ] **Step 5: commit**

```bash
git add scripts/fixtures/import-fixtures.mjs scripts/categorize.test.mjs src/lib/finance/merchant-key.ts src/lib/finance/categorize.ts src/lib/finance/own-transfer.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): categoria sugerida por regra, histórico e palavras

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: linhas da revisão, parcelas e duplicados

**Files:**
- Create: `src/lib/finance/import-plan.ts`, `src/lib/finance/import-rows.ts`
- Modify: `src/lib/validation/finance.ts` (acrescentar no fim)
- Test: `scripts/import-plan.test.mjs`

**Interfaces:**
- Consumes: Tasks 1 a 4; `shiftMonth` (`src/lib/dates.ts`) e `cycleWindow` (`src/lib/finance/billing-cycle.ts`), existentes; `txTypeSchema` (já em `validation/finance.ts`).
- Produces: `importRowInput`, `type ImportRowInput`, `importStatementInput`, `importRangeInput` (zod); `installmentDates(card, dueDate, no, total): string[]`; `type ExistingTx`; `type DupCandidate`; `findDuplicateIds(rows, existing): Set<string>`; `type RowKind`; `type ImportRow`; `isInvoicePaymentText`; `defaultBankId(st, banks)`; `defaultCardId(st, cards, banks)`; `classifyRows(st, ctx, banks, cards): ImportRow[]`; `isConfident(source)`; `isPending(row)`; `dupCandidates(rows)`; `toPayloadRows(rows, defaultOtherBankId): { rows: ImportRowInput[]; error: string | null }`.

Regra da data das parcelas (spec, Fluxo, item 5): cada parcela j cai no fechamento da fatura que vence j - k meses depois do vencimento lido; cartão sem ciclo usa o dia 1, como `createInstallmentPurchase`.

- [ ] **Step 1: escrever o teste que falha**

Crie `scripts/import-plan.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/import-plan.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { installmentDates, findDuplicateIds } from "../src/lib/finance/import-plan.ts";
import { classifyRows, defaultBankId, defaultCardId, isPending, toPayloadRows } from "../src/lib/finance/import-rows.ts";
import { CATS } from "./fixtures/import-fixtures.mjs";

test("installmentDates: fechamento de cada fatura, ou dia 1 sem ciclo", () => {
  // fecha dia 29, vence dia 8: a fatura que vence em 08/12 fecha em 29/11
  assert.deepEqual(installmentDates({ closing_day: 29, due_day: 8 }, "2026-12-08", 9, 10), ["2026-11-29", "2026-12-29"]);
  // fecha dia 5, vence dia 12 (mesmo mês)
  assert.deepEqual(installmentDates({ closing_day: 5, due_day: 12 }, "2026-12-12", 11, 12), ["2026-12-05", "2027-01-05"]);
  assert.deepEqual(installmentDates({ closing_day: null, due_day: null }, "2026-12-12", 1, 2), ["2026-12-01", "2027-01-01"]);
});

test("findDuplicateIds: valor, tipo, 1 dia, parcela e um para um", () => {
  const existing = [
    { id: 1, amount: 26, type: "expense", occurred_on: "2026-12-02", is_transfer: false, installments: 1, installment_no: 1 },
    { id: 2, amount: 185.69, type: "expense", occurred_on: "2026-11-05", is_transfer: false, installments: 12, installment_no: 5 },
    { id: 3, amount: 725, type: "income", occurred_on: "2026-11-09", is_transfer: true, installments: 1, installment_no: 1 },
  ];
  const rows = [
    { id: "a", amount: 26, type: "expense", date: "2026-12-01", installment: null, transfer: false },
    { id: "b", amount: 26, type: "expense", date: "2026-12-01", installment: null, transfer: false },
    { id: "c", amount: 185.69, type: "expense", date: "2026-07-08", installment: { no: 5, total: 12 }, transfer: false },
    { id: "d", amount: 185.69, type: "expense", date: "2026-07-08", installment: { no: 6, total: 12 }, transfer: false },
    { id: "e", amount: 725, type: "income", date: "2026-11-09", installment: null, transfer: true },
    { id: "f", amount: 26, type: "income", date: "2026-12-02", installment: null, transfer: false },
  ];
  assert.deepEqual([...findDuplicateIds(rows, existing)].sort(), ["a", "c", "e"]);
});

const BANKS = [{ id: 10, name: "Bradesco" }, { id: 20, name: "Inter" }];
const CARDS = [
  { id: 7, name: "Visa Bradesco", bank_id: 10, last4: "1111" },
  { id: 8, name: "Inter Black", bank_id: 20, last4: null },
];
const CTX = { rules: [], history: { uberrides: [{ categoryId: 2, type: "expense", count: 3, last: "2026-11-01" }] }, categories: CATS };

test("classifyRows: conta com Pix próprio, boleto de fatura e categoria", () => {
  const st = {
    layout: "inter-conta", kind: "conta", bank: "Inter", holder: "MARIA TITULAR DA CONTA SILVA", cardLast4: [], dueDate: null, total: null,
    txs: [
      { id: "a", date: "2026-12-01", description: "Pix recebido: MARIA TITULAR DA CONTA SILVA", amount: 500, installment: null },
      { id: "b", date: "2026-12-04", description: "Pagamento de Titulo: BANCO BRADESCO S.A.", amount: -1330.28, installment: null },
      { id: "c", date: "2026-12-05", description: "Pix enviado: Fulano", amount: -25.25, installment: null },
      { id: "d", date: "2026-12-05", description: "Compra DL *UberRides", amount: -9, installment: null },
    ],
  };
  const rows = classifyRows(st, CTX, BANKS, CARDS);
  assert.deepEqual(rows.map((r) => [r.kind, r.type, r.amount, r.cardId, r.categoryId, r.source]), [
    ["transfer", "income", 500, null, null, "none"],
    ["card_payment", "expense", 1330.28, 7, null, "none"],
    ["normal", "expense", 25.25, null, null, "none"],
    ["normal", "expense", 9, null, 2, "keyword"],
  ]);
  assert.equal(defaultBankId(st, BANKS), 20);
});

test("classifyRows: fatura com pagamento anterior fora e parcela", () => {
  const st = {
    layout: "bradesco-cartao", kind: "cartao", bank: "Bradesco", holder: null, cardLast4: ["9999", "1111"], dueDate: "2026-12-08", total: 300,
    txs: [
      { id: "a", date: "2026-11-06", description: "PAG BOLETO BANCARIO", amount: 1225.59, installment: null },
      { id: "b", date: "2026-03-04", description: "LOJA EXEMPLO", amount: -298.95, installment: { no: 9, total: 10 } },
      { id: "c", date: "2026-11-05", description: "DL *UberRides", amount: -1.05, installment: null },
      { id: "d", date: "2026-11-06", description: "ESTORNO LOJA", amount: 10, installment: null },
    ],
  };
  const rows = classifyRows(st, CTX, BANKS, CARDS);
  assert.deepEqual(rows.map((r) => [r.kind, r.skip, r.source]), [
    ["invoice_payment", true, "none"],
    ["installment", false, "none"],
    ["normal", false, "history"],
    ["normal", false, "none"],
  ]);
  assert.equal(defaultCardId(st, CARDS, BANKS), 7);
  assert.equal(isPending(rows[1]), true);
  assert.equal(isPending(rows[2]), false);
});

test("toPayloadRows monta o envio e cobra o que falta escolher", () => {
  const base = { date: "2026-12-01", description: "X", amount: 10, type: "expense", installment: null, categoryId: null, source: "none", otherBankId: null, cardId: null, skip: false, duplicate: false };
  const ok = toPayloadRows([
    { ...base, id: "1", kind: "normal", categoryId: 3, source: "manual" },
    { ...base, id: "2", kind: "installment", installment: { no: 2, total: 3 } },
    { ...base, id: "3", kind: "transfer" },
    { ...base, id: "4", kind: "card_payment", cardId: 7 },
    { ...base, id: "5", kind: "invoice_payment", skip: true },
    { ...base, id: "6", kind: "normal", skip: true },
  ], 20);
  assert.equal(ok.error, null);
  assert.deepEqual(ok.rows, [
    { kind: "normal", description: "X", amount: 10, type: "expense", date: "2026-12-01", categoryId: 3, reviewed: true },
    { kind: "installment", description: "X", amount: 10, date: "2026-12-01", categoryId: null, reviewed: false, no: 2, total: 3 },
    { kind: "transfer", amount: 10, date: "2026-12-01", direction: "out", otherBankId: 20 },
    { kind: "card_payment", description: "X", amount: 10, date: "2026-12-01", cardId: 7 },
  ]);
  assert.equal(toPayloadRows([{ ...base, id: "3", kind: "transfer" }], null).error, "Escolha a outra conta das transferências.");
  assert.equal(toPayloadRows([{ ...base, id: "4", kind: "card_payment" }], null).error, "Escolha o cartão dos pagamentos de fatura.");
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/import-plan.test.mjs`
Expected: FAIL (módulo `import-plan.ts` não encontrado).

- [ ] **Step 3: implementar**

Acrescente no fim de `src/lib/validation/finance.ts` (o arquivo já importa `z` e define `txTypeSchema`):

```ts
// ─── Importação de extrato e fatura (Onda 28) ────────────
const importDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
const importDesc = z.string().trim().min(1, "Descrição obrigatória").max(200);
const importMoney = z.number().positive("O valor deve ser maior que zero").max(9999999999.99);
const importCat = z.number().int().positive().nullable();
const importId = z.number().int().positive();

/** Uma linha da importação. Ver `importStatement` em `src/lib/actions/import.ts`. */
export const importRowInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("normal"), description: importDesc, amount: importMoney, type: txTypeSchema, date: importDate, categoryId: importCat, reviewed: z.boolean() }),
  z.object({
    kind: z.literal("installment"),
    description: importDesc,
    amount: importMoney,
    date: importDate,
    categoryId: importCat,
    reviewed: z.boolean(),
    no: z.number().int().min(1).max(99),
    total: z.number().int().min(1).max(99),
  }),
  z.object({ kind: z.literal("transfer"), amount: importMoney, date: importDate, direction: z.enum(["out", "in"]), otherBankId: importId }),
  z.object({ kind: z.literal("card_payment"), description: importDesc, amount: importMoney, date: importDate, cardId: importId }),
]);
export type ImportRowInput = z.infer<typeof importRowInput>;

export const importStatementInput = z.object({
  bankId: importId.nullable(),
  cardId: importId.nullable(),
  dueDate: importDate.nullable(),
  rows: z.array(importRowInput).min(1, "Nada para importar").max(500),
});

export const importRangeInput = z.object({
  bankId: importId.nullable(),
  cardId: importId.nullable(),
  from: importDate,
  to: importDate,
});
```

Crie `src/lib/finance/import-plan.ts`:

```ts
import { shiftMonth } from "@/lib/dates";
import { cycleWindow } from "./billing-cycle";

type Kind = "income" | "expense";

/**
 * Datas das parcelas `no` até `total` de uma compra lida na fatura que vence em `dueDate`.
 * Cada parcela cai no fechamento da fatura que vence (j - no) meses depois, então fica com certeza
 * dentro da janela da fatura certa. Cartão sem ciclo: dia 1 do mês, como `createInstallmentPurchase`.
 */
export function installmentDates(
  card: { closing_day: number | null; due_day: number | null },
  dueDate: string,
  no: number,
  total: number
): string[] {
  const [y, m] = dueDate.split("-").map(Number);
  const out: string[] = [];
  for (let j = no; j <= total; j++) {
    const t = shiftMonth(y, m, j - no);
    const w = cycleWindow(card.closing_day, card.due_day, t.year, t.month);
    out.push(w ? w.end : `${t.year}-${String(t.month).padStart(2, "0")}-01`);
  }
  return out;
}

/** Transação já gravada no destino (conta ou cartão), só com o que a comparação usa. */
export type ExistingTx = {
  id: number;
  amount: number;
  type: Kind;
  occurred_on: string;
  is_transfer: boolean;
  installments: number;
  installment_no: number;
};

/** Linha lida, do jeito que a comparação precisa. `amount` sempre positivo. */
export type DupCandidate = {
  id: string;
  amount: number;
  type: Kind;
  date: string;
  installment: { no: number; total: number } | null;
  transfer: boolean;
};

const cents = (v: number) => Math.round(Math.abs(v) * 100);
const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/**
 * Ids das linhas que já existem no destino. Mesmo valor (em centavos) e mesmo tipo, e ainda:
 * parcela com mesmo número e total de parcelas; transferência só contra transferência; o resto com
 * até 1 dia de diferença. Um para um: cada transação gravada cobre uma linha só.
 */
export function findDuplicateIds(rows: DupCandidate[], existing: ExistingTx[]): Set<string> {
  const free = [...existing];
  const dup = new Set<string>();
  for (const r of rows) {
    const i = free.findIndex((e) => {
      if (cents(e.amount) !== cents(r.amount) || e.type !== r.type) return false;
      if (r.installment) return e.installments === r.installment.total && e.installment_no === r.installment.no;
      if (r.transfer && !e.is_transfer) return false;
      return dayDiff(e.occurred_on, r.date) <= 1;
    });
    if (i !== -1) {
      dup.add(r.id);
      free.splice(i, 1);
    }
  }
  return dup;
}
```

Crie `src/lib/finance/import-rows.ts`:

```ts
import type { ParsedStatement } from "@/lib/parsers/pdf/types";
import type { ImportRowInput } from "@/lib/validation/finance";
import { normalizeText } from "./text";
import { suggestCategory, isCardPaymentText, type CategorizeContext, type CategorySource } from "./categorize";
import { isOwnTransfer } from "./own-transfer";
import type { DupCandidate } from "./import-plan";

type Kind = "income" | "expense";

/**
 * normal: lançamento comum; installment: parcela da fatura (cria as próximas); transfer: Pix entre as
 * próprias contas; card_payment: pagamento de fatura pela conta; invoice_payment: o pagamento da fatura
 * anterior que aparece dentro da fatura (fica de fora).
 */
export type RowKind = "normal" | "installment" | "transfer" | "card_payment" | "invoice_payment";

/** Linha da tela de revisão. `amount` sempre positivo; o sentido está em `type`. */
export type ImportRow = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: Kind;
  kind: RowKind;
  installment: { no: number; total: number } | null;
  categoryId: number | null;
  source: CategorySource | "manual";
  /** outra ponta da transferência; null usa a conta padrão */
  otherBankId: number | null;
  /** cartão do pagamento de fatura */
  cardId: number | null;
  skip: boolean;
  duplicate: boolean;
};

type BankLite = { id: number; name: string };
type CardLite = { id: number; name: string; bank_id: number | null; last4: string | null };

const INVOICE_PAYMENT = ["pag boleto bancario", "pagamento on line", "pagamento online", "pagamento recebido", "pagamento efetuado"];

/** Crédito da fatura que é o pagamento da fatura anterior. */
export function isInvoicePaymentText(desc: string): boolean {
  const n = normalizeText(desc);
  return INVOICE_PAYMENT.some((k) => n.startsWith(k));
}

const contains = (hay: string, needle: string) => normalizeText(hay).includes(normalizeText(needle));

/** Conta pré-selecionada: a que tem o nome do banco do PDF; com uma conta só, ela. */
export function defaultBankId(st: ParsedStatement, banks: BankLite[]): number | null {
  const byName = st.bank ? banks.find((b) => contains(b.name, st.bank!)) : undefined;
  return byName?.id ?? (banks.length === 1 ? banks[0].id : null);
}

/** Cartão pré-selecionado: pelos 4 últimos dígitos, depois pelo banco, depois o único cartão. */
export function defaultCardId(st: ParsedStatement, cards: CardLite[], banks: BankLite[]): number | null {
  const byLast4 = cards.find((c) => c.last4 && st.cardLast4.includes(c.last4));
  if (byLast4) return byLast4.id;
  if (st.bank) {
    const bankIds = banks.filter((b) => contains(b.name, st.bank!)).map((b) => b.id);
    const byBank = cards.filter((c) => (c.bank_id !== null && bankIds.includes(c.bank_id)) || contains(c.name, st.bank!));
    if (byBank.length === 1) return byBank[0].id;
  }
  return cards.length === 1 ? cards[0].id : null;
}

/** "Pagamento de Titulo: BANCO BRADESCO S.A." paga a fatura do cartão cujo banco é o Bradesco. */
function cardForBoleto(desc: string, cards: CardLite[], banks: BankLite[]): number | null {
  if (!normalizeText(desc).startsWith("pagamento de titulo")) return null;
  const beneficiary = desc.slice(desc.indexOf(":") + 1);
  for (const c of cards) {
    const bank = banks.find((b) => b.id === c.bank_id);
    if (bank && contains(beneficiary, bank.name)) return c.id;
  }
  return null;
}

/** Transforma o que foi lido em linhas da revisão, já com tipo e categoria sugerida. */
export function classifyRows(st: ParsedStatement, ctx: CategorizeContext, banks: BankLite[], cards: CardLite[]): ImportRow[] {
  return st.txs.map((t) => {
    const type: Kind = t.amount >= 0 ? "income" : "expense";
    const base = {
      id: t.id,
      date: t.date,
      description: t.description,
      amount: Math.abs(t.amount),
      type,
      installment: null,
      categoryId: null,
      source: "none" as CategorySource | "manual",
      otherBankId: null,
      cardId: null,
      skip: false,
      duplicate: false,
    };
    if (st.kind === "cartao") {
      if (type === "income" && isInvoicePaymentText(t.description)) return { ...base, kind: "invoice_payment", skip: true };
      const cat = suggestCategory(t.description, type, ctx);
      if (t.installment && type === "expense") return { ...base, kind: "installment", installment: t.installment, ...cat };
      return { ...base, kind: "normal", ...cat };
    }
    if (isOwnTransfer(t.description, st.holder)) return { ...base, kind: "transfer" };
    if (type === "expense") {
      const boletoCard = cardForBoleto(t.description, cards, banks);
      if (boletoCard !== null || isCardPaymentText(t.description)) return { ...base, kind: "card_payment", cardId: boletoCard };
    }
    return { ...base, kind: "normal", ...suggestCategory(t.description, type, ctx) };
  });
}

/** Categoria com certeza (entra revisada): regra, histórico ou escolhida na tela. */
export function isConfident(source: ImportRow["source"]): boolean {
  return source === "rule" || source === "history" || source === "manual";
}

/** A linha vai para "Para revisar" depois de importada. */
export function isPending(r: ImportRow): boolean {
  if (r.kind === "card_payment") return true;
  return (r.kind === "normal" || r.kind === "installment") && !isConfident(r.source);
}

/** Linhas no formato que `findDuplicateIds` compara. */
export function dupCandidates(rows: ImportRow[]): DupCandidate[] {
  return rows
    .filter((r) => r.kind !== "invoice_payment")
    .map((r) => ({ id: r.id, amount: r.amount, type: r.type, date: r.date, installment: r.installment, transfer: r.kind === "transfer" }));
}

/** Linhas marcadas no formato do servidor, ou a mensagem do que falta escolher. */
export function toPayloadRows(rows: ImportRow[], defaultOtherBankId: number | null): { rows: ImportRowInput[]; error: string | null } {
  const out: ImportRowInput[] = [];
  for (const r of rows) {
    if (r.skip || r.kind === "invoice_payment") continue;
    const reviewed = isConfident(r.source);
    if (r.kind === "normal") {
      out.push({ kind: "normal", description: r.description, amount: r.amount, type: r.type, date: r.date, categoryId: r.categoryId, reviewed });
    } else if (r.kind === "installment" && r.installment) {
      out.push({ kind: "installment", description: r.description, amount: r.amount, date: r.date, categoryId: r.categoryId, reviewed, no: r.installment.no, total: r.installment.total });
    } else if (r.kind === "transfer") {
      const other = r.otherBankId ?? defaultOtherBankId;
      if (other === null) return { rows: [], error: "Escolha a outra conta das transferências." };
      out.push({ kind: "transfer", amount: r.amount, date: r.date, direction: r.type === "expense" ? "out" : "in", otherBankId: other });
    } else if (r.kind === "card_payment") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos pagamentos de fatura." };
      out.push({ kind: "card_payment", description: r.description, amount: r.amount, date: r.date, cardId: r.cardId });
    }
  }
  return { rows: out, error: null };
}
```

- [ ] **Step 4: rodar testes e build**

Run: `npm test`
Expected: PASS em todos.

Run: `npm run build`
Expected: "✓ Compiled successfully".

- [ ] **Step 5: commit**

```bash
git add scripts/import-plan.test.mjs src/lib/validation/finance.ts src/lib/finance/import-plan.ts src/lib/finance/import-rows.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): linhas da revisão, datas das parcelas e duplicados da importação

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: servidor da importação

**Files:**
- Create: `src/lib/actions/import.ts`
- Modify: `src/lib/actions/review.ts` (`reviewTransaction`)

**Interfaces:**
- Consumes: `importRangeInput`, `importStatementInput` (Task 5); `buildHistory`, `HistoryEntry` (Task 4); `installmentDates`, `ExistingTx` (Task 5); `autoLinkBills(supabase, userId, ids)` (`src/lib/finance/bill-link.ts`), `requireUser`, `enforceRate`, `addDaysISO`, `todayISO`, existentes.
- Produces (server actions): `loadImportContext(): Promise<ImportContext>`; `findImportDuplicates(raw: { bankId; cardId; from; to }): Promise<ExistingTx[]>`; `importStatement(raw: { bankId; cardId; dueDate; rows: ImportRowInput[] }): Promise<ImportResult>`; tipos `ImportContext`, `ImportResult = { imported; pending; transfers; installmentsCreated }`.

Server action não tem teste automático neste projeto: a validação é o build e a conferência da Task 7.

- [ ] **Step 1: criar `src/lib/actions/import.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { importRangeInput, importStatementInput } from "@/lib/validation/finance";
import { buildHistory, type HistoryEntry } from "@/lib/finance/categorize";
import { installmentDates, type ExistingTx } from "@/lib/finance/import-plan";
import { autoLinkBills } from "@/lib/finance/bill-link";
import { addDaysISO, todayISO } from "@/lib/dates";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

export type ImportContext = {
  rules: { pattern: string; category_id: number }[];
  history: Record<string, HistoryEntry[]>;
};

/**
 * Regras do usuário e histórico de categorias por loja (lançamentos revisados dos últimos 12 meses),
 * para a tela de importação sugerir a categoria.
 */
export async function loadImportContext(): Promise<ImportContext> {
  const { supabase } = await requireUser();
  const from = addDaysISO(todayISO(), -365);
  const [rulesRes, txRes] = await Promise.all([
    supabase.from("category_rules").select("pattern,category_id"),
    supabase
      .from("transactions")
      .select("description,type,category_id,occurred_on")
      .not("category_id", "is", null)
      .eq("reviewed", true)
      .eq("is_transfer", false)
      .gte("occurred_on", from)
      .order("occurred_on", { ascending: false })
      .limit(5000),
  ]);
  if (rulesRes.error) throw new Error(rulesRes.error.message);
  if (txRes.error) throw new Error(txRes.error.message);
  return {
    rules: (rulesRes.data ?? []) as ImportContext["rules"],
    history: buildHistory((txRes.data ?? []) as Parameters<typeof buildHistory>[0]),
  };
}

/** Lançamentos já gravados no destino e no período, para marcar "Já existe" na revisão. */
export async function findImportDuplicates(raw: unknown): Promise<ExistingTx[]> {
  const { bankId, cardId, from, to } = importRangeInput.parse(raw);
  if ((bankId === null) === (cardId === null)) throw new Error("Escolha a conta ou o cartão de destino.");
  const { supabase } = await requireUser();
  let q = supabase
    .from("transactions")
    .select("id,amount,type,occurred_on,is_transfer,installments,installment_no")
    .gte("occurred_on", from)
    .lte("occurred_on", to)
    .limit(2000);
  q = cardId !== null ? q.eq("card_id", cardId).eq("is_card_payment", false) : q.eq("bank_id", bankId as number);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id as number,
    amount: Number(r.amount),
    type: r.type as ExistingTx["type"],
    occurred_on: r.occurred_on as string,
    is_transfer: Boolean(r.is_transfer),
    installments: Number(r.installments) || 1,
    installment_no: Number(r.installment_no) || 1,
  }));
}

export type ImportResult = { imported: number; pending: number; transfers: number; installmentsCreated: number };

/**
 * Grava as linhas marcadas na revisão, num insert só (ou entra tudo, ou nada):
 *  • normal: um lançamento, revisado conforme a certeza da categoria;
 *  • installment: a parcela lida e as seguintes até a última, cada uma no fechamento da sua fatura;
 *    só a parcela lida carrega o "para revisar";
 *  • transfer: par de transferência entre a conta do extrato e a outra conta;
 *  • card_payment: pagamento de fatura saindo da conta, sempre para revisar.
 * O que vem de arquivo grava `source = 'ofx'` (a restrição do banco só aceita manual, ofx e pluggy).
 */
export async function importStatement(raw: unknown): Promise<ImportResult> {
  const { bankId, cardId, dueDate, rows } = importStatementInput.parse(raw);
  if ((bankId === null) === (cardId === null)) throw new Error("Escolha a conta ou o cartão de destino.");
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");

  const { data: bankRows, error: bankErr } = await supabase.from("banks").select("id,name");
  if (bankErr) throw new Error(bankErr.message);
  const bankName = (id: number) => ((bankRows ?? []).find((b) => b.id === id)?.name as string | undefined) ?? "outra conta";

  let card: { closing_day: number | null; due_day: number | null } | null = null;
  if (cardId !== null) {
    const { data, error } = await supabase.from("credit_cards").select("closing_day,due_day").eq("id", cardId).single();
    if (error || !data) throw new Error("Cartão não encontrado.");
    card = data as typeof card;
  }

  const blank = {
    category_id: null as number | null,
    bank_id: bankId,
    card_id: cardId,
    is_card_payment: false,
    is_transfer: false,
    transfer_group: null as string | null,
    purchase_group: null as string | null,
    installments: 1,
    installment_no: 1,
    reviewed: true,
    source: "ofx" as const,
    user_id: userId,
  };
  const inserts: Record<string, unknown>[] = [];
  const result: ImportResult = { imported: 0, pending: 0, transfers: 0, installmentsCreated: 0 };

  for (const r of rows) {
    if (r.kind === "normal") {
      inserts.push({ ...blank, description: r.description, amount: r.amount, type: r.type, category_id: r.categoryId, occurred_on: r.date, reviewed: r.reviewed });
      result.imported += 1;
      if (!r.reviewed) result.pending += 1;
    } else if (r.kind === "installment") {
      if (!card || !dueDate) throw new Error("Parcelas só entram pela fatura do cartão, com vencimento.");
      if (r.no > r.total) throw new Error("Parcela inválida.");
      const dates = installmentDates(card, dueDate, r.no, r.total);
      const group = randomUUID();
      dates.forEach((date, i) => {
        const j = r.no + i;
        inserts.push({
          ...blank,
          description: `${r.description} (${j}/${r.total})`,
          amount: r.amount,
          type: "expense",
          category_id: r.categoryId,
          occurred_on: date,
          purchase_group: group,
          installments: r.total,
          installment_no: j,
          reviewed: i === 0 ? r.reviewed : true,
        });
      });
      result.imported += 1;
      if (!r.reviewed) result.pending += 1;
      result.installmentsCreated += dates.length - 1;
    } else if (r.kind === "transfer") {
      if (bankId === null) throw new Error("Transferência só entra pelo extrato de uma conta.");
      if (r.otherBankId === bankId) throw new Error("A transferência precisa ir para outra conta.");
      const from = r.direction === "out" ? bankId : r.otherBankId;
      const to = r.direction === "out" ? r.otherBankId : bankId;
      const t = {
        ...blank,
        card_id: null,
        description: `Transferência: ${bankName(from)} para ${bankName(to)}`,
        amount: r.amount,
        occurred_on: r.date,
        is_transfer: true,
        transfer_group: randomUUID(),
      };
      inserts.push({ ...t, type: "expense", bank_id: from }, { ...t, type: "income", bank_id: to });
      result.imported += 1;
      result.transfers += 1;
    } else {
      if (bankId === null) throw new Error("Pagamento de fatura só entra pelo extrato de uma conta.");
      inserts.push({ ...blank, description: r.description, amount: r.amount, type: "expense", card_id: r.cardId, is_card_payment: true, occurred_on: r.date, reviewed: false });
      result.imported += 1;
      result.pending += 1;
    }
  }

  const { data, error } = await supabase.from("transactions").insert(inserts).select("id");
  if (error) throw new Error(error.message);
  await autoLinkBills(supabase, userId, (data ?? []).map((x) => x.id as number));
  revalidate();
  return result;
}
```

- [ ] **Step 2: revisão propaga a categoria para as parcelas da mesma compra**

Em `src/lib/actions/review.ts`, dentro de `reviewTransaction`, logo depois do bloco que faz `.update({ category_id: catId, reviewed: true }).eq("id", rowId)` e do `if (error) throw ...`, acrescente:

```ts
  // Parcela importada: as parcelas futuras da mesma compra ficam com a mesma categoria.
  const { data: own } = await supabase.from("transactions").select("purchase_group").eq("id", rowId).single();
  const group = (own?.purchase_group as string | null) ?? null;
  if (group) {
    const { error: groupErr } = await supabase
      .from("transactions")
      .update({ category_id: catId })
      .eq("purchase_group", group)
      .neq("id", rowId);
    if (groupErr) throw new Error(groupErr.message);
  }
```

- [ ] **Step 3: build**

Run: `npm run build`
Expected: "✓ Compiled successfully".

- [ ] **Step 4: commit**

```bash
git add src/lib/actions/import.ts src/lib/actions/review.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): server actions da importação e categoria nas parcelas revisadas

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: janela "Importar extrato" reescrita

**Files:**
- Modify: `src/components/finance/import-modal.tsx` (substituir o arquivo inteiro), `src/components/immersive/glass-sheet.tsx`, `src/components/finance/transactions-view.tsx`, `src/lib/actions/finance.ts`

**Interfaces:**
- Consumes: tudo das Tasks 1 a 6. Props do `ImportModal` não mudam (`banks`, `cards`, `categories`, `onClose`), então `finance-header.tsx` e `accounts-view.tsx` ficam como estão.
- Produces: a janela; `/financas?aba=lancamentos&filtro=revisar` abre "Lançamentos" no filtro "Para revisar".

Antes de escrever, invoque o skill `frontend-design:frontend-design` (regra do projeto para mudança visual) e siga o visual aprovado no navegador (`.superpowers/brainstorm/onda28/content/onda28-previa.html`).

- [ ] **Step 1: substituir `src/components/finance/import-modal.tsx` inteiro por:**

```tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, ChevronRight, Check, AlertCircle, AlertTriangle, RefreshCw } from "lucide-react";
import { parseFile } from "@/lib/parsers/ofx";
import type { ParsedStatement } from "@/lib/parsers/pdf/types";
import { findImportDuplicates, importStatement, loadImportContext, type ImportResult } from "@/lib/actions/import";
import { classifyRows, defaultBankId, defaultCardId, dupCandidates, isPending, toPayloadRows, type ImportRow } from "@/lib/finance/import-rows";
import { findDuplicateIds } from "@/lib/finance/import-plan";
import type { CategorizeContext } from "@/lib/finance/categorize";
import { addDaysISO, formatDateBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SelectMenu } from "@/components/ui/select-menu";
import { GlassCheckbox } from "@/components/ui/glass-checkbox";
import { GlassSheet, PillTabs, SheetFooter, useSheetClose } from "@/components/immersive";
import { cardLabel } from "@/lib/finance/card-label";
import { financeHref } from "./finance-tabs";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category } from "@/types/finance";

type Step = "upload" | "categorize" | "done";
type Filter = "all" | "pending" | "dup";
type Tone = "ok" | "warn" | "info" | "muted";

const LAYOUT_LABEL: Record<ParsedStatement["layout"], string> = {
  "bradesco-conta": "Extrato Bradesco",
  "inter-conta": "Extrato Inter",
  "bradesco-cartao": "Fatura Bradesco",
  "inter-cartao": "Fatura Inter",
  arquivo: "Extrato",
};

const TONE: Record<Tone, string> = {
  ok: "bg-emerald-400/15 text-emerald-200",
  warn: "bg-amber-400/15 text-amber-200",
  info: "bg-sky-400/15 text-sky-200",
  muted: "bg-white/10 text-white/70",
};

/** Lê PDF (Bradesco e Inter) ou OFX/CSV e devolve no mesmo formato. */
async function readStatement(file: File): Promise<ParsedStatement> {
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    const { extractPdfLines } = await import("@/lib/parsers/pdf/extract");
    const { parseStatementLines } = await import("@/lib/parsers/pdf/detect");
    const st = parseStatementLines(await extractPdfLines(file));
    if (st.txs.length === 0) throw new Error("Nenhum lançamento encontrado neste PDF.");
    return st;
  }
  const parsed = await parseFile(file);
  if (parsed.length === 0) throw new Error("Nenhuma transação encontrada. Verifique se é um OFX ou CSV válido do seu banco.");
  return {
    layout: "arquivo",
    kind: "conta",
    bank: null,
    holder: null,
    cardLast4: [],
    dueDate: null,
    total: null,
    txs: parsed.map((t) => ({ ...t, installment: null })),
  };
}

function summary(st: ParsedStatement, fileName: string): string {
  const parts = [st.layout === "arquivo" ? `Extrato "${fileName}"` : LAYOUT_LABEL[st.layout]];
  if (st.dueDate) parts.push(`vencimento ${formatDateBR(st.dueDate)}`);
  else {
    const ds = st.txs.map((t) => t.date).sort();
    parts.push(`${formatDateBR(ds[0])} a ${formatDateBR(ds[ds.length - 1])}`);
  }
  parts.push(`${st.txs.length} lançamento${st.txs.length === 1 ? "" : "s"}`);
  if (st.total !== null) parts.push(`total ${formatBRL(st.total)}`);
  return parts.join(" · ");
}

/** Selos da linha: o que ela é e de onde veio a categoria. */
function badges(r: ImportRow): { label: string; tone: Tone }[] {
  const out: { label: string; tone: Tone }[] = [];
  if (r.duplicate) out.push({ label: r.installment ? "Já lançada" : "Já existe", tone: "muted" });
  if (r.kind === "invoice_payment") return [...out, { label: "Pagamento da fatura anterior", tone: "muted" }];
  if (r.kind === "transfer") return [...out, { label: "Transferência", tone: "info" }];
  if (r.kind === "card_payment") return [...out, { label: "Pagamento de fatura", tone: "warn" }];
  if (r.installment) out.push({ label: `Parcela ${r.installment.no} de ${r.installment.total}`, tone: "info" });
  const src: Record<ImportRow["source"], { label: string; tone: Tone }> = {
    rule: { label: "Regra", tone: "ok" },
    history: { label: "Histórico", tone: "ok" },
    manual: { label: "Escolhida", tone: "ok" },
    keyword: { label: "Sugestão", tone: "warn" },
    none: { label: "Sem categoria", tone: "warn" },
  };
  out.push(src[r.source]);
  return out;
}

export function ImportModal({
  banks,
  cards,
  categories,
  onClose,
}: {
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [st, setSt] = useState<ParsedStatement | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [bankId, setBankId] = useState<number | null>(null);
  const [cardId, setCardId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importBusy = useRef(false);

  const isCard = st?.kind === "cartao";
  const otherBanks = banks.filter((b) => b.id !== bankId);
  const defaultOther = otherBanks.length === 1 ? otherBanks[0].id : null;

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      setFileName(file.name);
      setReading(true);
      try {
        const [statement, server] = await Promise.all([readStatement(file), loadImportContext()]);
        const ctx: CategorizeContext = { ...server, categories };
        setSt(statement);
        setRows(classifyRows(statement, ctx, banks, cards));
        if (statement.kind === "cartao") {
          setCardId(defaultCardId(statement, cards, banks));
          setBankId(null);
        } else {
          setBankId(defaultBankId(statement, banks));
          setCardId(null);
        }
        setFilter("all");
        setStep("categorize");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erro ao ler o arquivo.");
      } finally {
        setReading(false);
      }
    },
    [banks, cards, categories]
  );

  // Marca "Já existe" contra o que está gravado no destino escolhido.
  useEffect(() => {
    if (step !== "categorize" || !st) return;
    const target = st.kind === "cartao" ? cardId : bankId;
    if (target === null) return;
    const dates = st.txs.map((t) => t.date).concat(st.dueDate ? [st.dueDate] : []).sort();
    let alive = true;
    findImportDuplicates({
      bankId: st.kind === "cartao" ? null : bankId,
      cardId: st.kind === "cartao" ? cardId : null,
      from: addDaysISO(dates[0], -1),
      to: addDaysISO(dates[dates.length - 1], 45),
    })
      .then((existing) => {
        if (!alive) return;
        setRows((prev) => {
          const dup = findDuplicateIds(dupCandidates(prev), existing);
          return prev.map((r) => {
            const d = dup.has(r.id);
            return d === r.duplicate ? r : { ...r, duplicate: d, skip: d || r.kind === "invoice_payment" };
          });
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [step, st, bankId, cardId]);

  const update = useCallback((id: string, changes: Partial<ImportRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }, []);

  const selectable = rows.filter((r) => r.kind !== "invoice_payment");
  const selected = selectable.filter((r) => !r.skip);
  const pendingCount = selected.filter(isPending).length;
  const dupCount = rows.filter((r) => r.duplicate).length;
  const visible = rows.filter((r) => (filter === "pending" ? !r.skip && isPending(r) : filter === "dup" ? r.duplicate : true));

  const mismatch = useMemo(() => {
    if (!st || st.kind !== "cartao" || st.total === null) return null;
    const read = rows.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);
    return Math.abs(read - st.total) > 0.05 ? read : null;
  }, [rows, st]);

  const handleImport = useCallback(async () => {
    if (!st || importBusy.current) return;
    if (isCard ? cardId === null : bankId === null) {
      setError(isCard ? "Escolha o cartão desta fatura." : "Escolha a conta deste extrato.");
      return;
    }
    const payload = toPayloadRows(rows, defaultOther);
    if (payload.error) {
      setError(payload.error);
      return;
    }
    if (payload.rows.length === 0) return;
    importBusy.current = true;
    setImporting(true);
    setError(null);
    try {
      const res = await importStatement({
        bankId: isCard ? null : bankId,
        cardId: isCard ? cardId : null,
        dueDate: st.dueDate,
        rows: payload.rows,
      });
      setResult(res);
      setStep("done");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao importar.");
    } finally {
      importBusy.current = false;
      setImporting(false);
    }
  }, [st, isCard, cardId, bankId, rows, defaultOther, router]);

  const STEPS: Step[] = ["upload", "categorize", "done"];
  const LABELS: Record<Step, string> = { upload: "Arquivo", categorize: "Revisar", done: "Concluído" };
  const stepIdx = STEPS.indexOf(step);

  const footer =
    step === "categorize" ? (
      <div className="space-y-2">
        {error && (
          <p className="flex items-center gap-1 text-xs text-red-300">
            <AlertCircle className="h-3 w-3" />
            {error}
          </p>
        )}
        <SheetFooter
          secondary={{ label: "Trocar arquivo", onClick: () => { setStep("upload"); setRows([]); setSt(null); setError(null); } }}
          primary={{
            label: importing ? "Importando..." : `Importar ${selected.length}`,
            icon: importing ? RefreshCw : Check,
            onClick: handleImport,
            disabled: importing || selected.length === 0,
          }}
        />
      </div>
    ) : step === "done" && result ? (
      <DoneFooter pending={result.pending} onReview={() => router.push(financeHref("lancamentos", 0, { filtro: "revisar" }))} />
    ) : undefined;

  return (
    <GlassSheet title="Importar extrato" size="xl" onClose={onClose} footer={footer}>
      <div className="space-y-4">
        <div className="flex items-center gap-1">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-1.5">
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                  i < stepIdx ? "bg-emerald-400 text-[#0B1220]" : i === stepIdx ? "bg-white text-[#0B1220]" : "bg-white/12 text-white/60"
                }`}
              >
                {i < stepIdx ? <Check className="h-3 w-3" /> : i + 1}
              </div>
              <span className={`text-xs ${i === stepIdx ? "font-medium text-white" : "text-white/60"}`}>{LABELS[s]}</span>
              {i < STEPS.length - 1 && <ChevronRight className="mx-1 h-3 w-3 text-white/40" />}
            </div>
          ))}
        </div>

        {step === "upload" && (
          <div className="flex flex-col items-center gap-5">
            <p className="self-start text-sm text-white/65">
              Fatura ou extrato em PDF do Bradesco e do Inter, ou OFX e CSV de qualquer banco.
            </p>
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              onClick={() => !reading && fileRef.current?.click()}
              className={`flex w-full max-w-md cursor-pointer flex-col items-center gap-5 rounded-2xl border-2 border-dashed p-10 transition-colors ${
                isDragging ? "border-white/60 bg-white/10" : "border-white/25 bg-white/5 hover:bg-white/10"
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
                {reading ? <RefreshCw className="h-7 w-7 animate-spin text-white/80" /> : <Upload className="h-7 w-7 text-white/80" />}
              </div>
              <div className="text-center">
                <p className="font-medium text-white">{reading ? "Lendo o arquivo..." : "Arraste o arquivo aqui"}</p>
                <p className="mt-1 text-sm text-white/60">{reading ? fileName : "ou clique para selecionar"}</p>
              </div>
              <div className="flex gap-2">
                {[".pdf", ".ofx", ".csv"].map((ext) => (
                  <span key={ext} className="rounded-md bg-white/10 px-2 py-1 font-mono text-xs text-white/70">{ext}</span>
                ))}
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.ofx,.ofc,.csv,.txt"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); e.target.value = ""; }}
            />
            {error && (
              <div className="flex max-w-md items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}

        {step === "categorize" && st && (
          <>
            <p className="text-sm text-white/80">{summary(st, fileName)}</p>

            {mismatch !== null && st.total !== null && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  A soma lida ({formatBRL(mismatch)}) não bate com o total da fatura ({formatBRL(st.total)}). Confira as linhas.
                </span>
              </div>
            )}

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <span className="text-sm font-medium text-white/85">{isCard ? "Cartão desta fatura:" : "Conta deste extrato:"}</span>
              {isCard ? (
                <SelectMenu
                  value={cardId === null ? "" : String(cardId)}
                  onChange={(v) => setCardId(v === "" ? null : Number(v))}
                  placeholder="Escolha o cartão"
                  className="md:w-56"
                  options={cards.map((c) => ({ value: String(c.id), label: cardLabel(c.name), icon: "credit-card" }))}
                />
              ) : (
                <SelectMenu
                  value={bankId === null ? "" : String(bankId)}
                  onChange={(v) => setBankId(v === "" ? null : Number(v))}
                  placeholder="Escolha a conta"
                  className="md:w-56"
                  options={banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }))}
                />
              )}
              <span className="num text-xs text-white/60 md:ml-auto">
                {selected.length}/{selectable.length} selecionados
              </span>
            </div>

            <PillTabs<Filter>
              label="Filtro da importação"
              value={filter}
              onChange={setFilter}
              items={[
                { value: "all", label: "Todos" },
                { value: "pending", label: "Para revisar", count: pendingCount },
                { value: "dup", label: "Já existem", count: dupCount },
              ]}
            />

            <ul className="space-y-2">
              {visible.map((r) => (
                <li
                  key={r.id}
                  className={cn(
                    "flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 md:flex-row md:items-center md:gap-3",
                    r.skip && "opacity-45"
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <GlassCheckbox
                      aria-label={`Importar ${r.description}`}
                      checked={!r.skip}
                      disabled={r.kind === "invoice_payment"}
                      onChange={(c) => update(r.id, { skip: !c })}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-white" title={r.description}>{r.description}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-white/55">
                        <span className="num">{formatDateBR(r.date)}</span>
                        {badges(r).map((b) => (
                          <span key={b.label} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", TONE[b.tone])}>{b.label}</span>
                        ))}
                      </div>
                    </div>
                    <span className={cn("num shrink-0 text-sm font-semibold", r.type === "income" ? "text-emerald-300" : "text-white")}>
                      {r.type === "income" ? "+" : "-"}{formatBRL(r.amount)}
                    </span>
                  </div>
                  <div className="pl-8 md:w-56 md:pl-0">
                    {(r.kind === "normal" || r.kind === "installment") && (
                      <CategorySelect
                        value={r.categoryId}
                        categories={categories.filter((c) => c.kind === r.type)}
                        kind={r.type}
                        disabled={r.skip}
                        onChange={(id) => update(r.id, { categoryId: id, source: id === null ? "none" : "manual" })}
                      />
                    )}
                    {r.kind === "transfer" && (
                      <SelectMenu
                        value={String(r.otherBankId ?? defaultOther ?? "")}
                        disabled={r.skip}
                        placeholder={r.type === "expense" ? "Para qual conta?" : "De qual conta?"}
                        onChange={(v) => update(r.id, { otherBankId: v === "" ? null : Number(v) })}
                        options={otherBanks.map((b) => ({ value: String(b.id), label: `${r.type === "expense" ? "Para" : "De"} ${b.name}`, icon: b.icon }))}
                      />
                    )}
                    {r.kind === "card_payment" && (
                      <SelectMenu
                        value={r.cardId === null ? "" : String(r.cardId)}
                        disabled={r.skip}
                        placeholder="Fatura de qual cartão?"
                        onChange={(v) => update(r.id, { cardId: v === "" ? null : Number(v) })}
                        options={cards.map((c) => ({ value: String(c.id), label: cardLabel(c.name), icon: "credit-card" }))}
                      />
                    )}
                    {r.kind === "invoice_payment" && <p className="text-xs text-white/50">Fica de fora: já entra pelo extrato da conta.</p>}
                  </div>
                </li>
              ))}
              {visible.length === 0 && <li className="py-6 text-center text-sm text-white/55">Nada neste filtro.</li>}
            </ul>
          </>
        )}

        {step === "done" && result && (
          <div className="flex flex-col items-center justify-center gap-4 py-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/15">
              <Check className="h-8 w-8 text-emerald-300" />
            </div>
            <div className="space-y-1 text-center">
              <p className="text-base font-semibold text-white">Importação concluída</p>
              <p className="text-sm text-white/70">
                {result.imported} lançamento{result.imported === 1 ? "" : "s"} importado{result.imported === 1 ? "" : "s"}
                {result.pending > 0 ? `, ${result.pending} para revisar` : ""}.
              </p>
              {result.installmentsCreated > 0 && (
                <p className="text-sm text-white/60">
                  {result.installmentsCreated} parcela{result.installmentsCreated === 1 ? "" : "s"} futura{result.installmentsCreated === 1 ? "" : "s"} já criada{result.installmentsCreated === 1 ? "" : "s"} nas próximas faturas.
                </p>
              )}
              {result.transfers > 0 && (
                <p className="text-sm text-white/60">
                  {result.transfers} transferência{result.transfers === 1 ? "" : "s"} entre as suas contas.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </GlassSheet>
  );
}

function DoneFooter({ pending, onReview }: { pending: number; onReview: () => void }) {
  const close = useSheetClose();
  if (pending === 0) return <SheetFooter primary={{ label: "Fechar", onClick: close }} />;
  return (
    <SheetFooter
      secondary={{ label: "Fechar", onClick: close }}
      primary={{ label: "Ver para revisar", onClick: () => { onReview(); close(); } }}
    />
  );
}
```

- [ ] **Step 2: janela mais larga no PC**

Em `src/components/immersive/glass-sheet.tsx`, o tipo da prop passa a ser `size?: "md" | "lg" | "xl";` e a classe de largura do `DesktopSheet` (hoje `size === "lg" ? "max-w-lg" : "max-w-md"`) passa a ser:

```ts
size === "xl" ? "max-w-3xl" : size === "lg" ? "max-w-lg" : "max-w-md"
```

No celular nada muda (a folha já ocupa a largura toda).

- [ ] **Step 2b: `?filtro=revisar` abre "Para revisar"**

Em `src/components/finance/transactions-view.tsx`:
- troque `import { useRouter } from "next/navigation";` por `import { useRouter, useSearchParams } from "next/navigation";`
- troque a linha do estado do filtro por:

```ts
  const searchParams = useSearchParams();
  const [pill, setPill] = useState<Pill>(
    searchParams.get("filtro") === "revisar" || (pending.length > 0 && transactions.length === 0) ? "review" : "all"
  );
```

- [ ] **Step 3: apagar `bulkCreateTransactions`**

Em `src/lib/actions/finance.ts`, apague a função `bulkCreateTransactions` inteira, com o comentário `/** Importação em lote (OFX/CSV). */` acima dela. Rode `rg "bulkCreateTransactions" src` (esperado: nada). Se `matchRule` ou outro import de `finance.ts` ficar sem uso, apague o import.

- [ ] **Step 4: testes, build e varredura**

Run: `npm test` → PASS em todos.
Run: `npm run build` → "✓ Compiled successfully".
Run: `rg "—|–" src scripts` → nenhuma ocorrência nova em relação à `main`.

- [ ] **Step 5: conferência no navegador, sem importar nada**

Suba o preview ("zenite"), entre em Finanças, abra "Importar" e, para cada um dos 4 PDFs de `D:\Downloads` ("Extrato Bradesco.pdf", "Extrato Inter.pdf", "Extrato Cartão Bradesco.pdf", "Extrato Cartão Inter.pdf"), confira **só a tela de revisão** e clique em "Trocar arquivo" no fim (nunca em "Importar"):
- cabeçalho com o modelo certo e, nas faturas, vencimento e total (Bradesco R$ 1.330,28 em 08/12/2026; Inter R$ 1.662,64 em 12/12/2026) e sem o aviso de soma;
- Bradesco conta: 13 linhas, os Pix para o próprio nome como "Transferência";
- Inter conta: 8 linhas, "Pagamento de Titulo: BANCO BRADESCO S.A." como "Pagamento de fatura" se houver cartão do Bradesco cadastrado;
- faturas: "PAG BOLETO BANCARIO" e "PAGAMENTO ON LINE" desmarcados como "Pagamento da fatura anterior", parcelas com o selo "Parcela k de n";
- filtro "Para revisar" e selos de origem coerentes; layout ok em 375px.
O arquivo "Extrato Cartão Inter.pdf" tem lixo no começo: precisa abrir mesmo assim.

- [ ] **Step 6: commit**

```bash
git add src/components/finance/import-modal.tsx src/components/immersive/glass-sheet.tsx src/components/finance/transactions-view.tsx src/lib/actions/finance.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): janela de importação com PDF, origem da categoria e duplicados

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: documentação

**Files:**
- Modify: `HANDOFF.md`

- [ ] **Step 1:** em `HANDOFF.md`, atualize a data do topo e o "Estado atual", e acrescente a seção "3.32 Onda 28: importação de PDF e categoria pelo histórico" com: o que mudou e por quê (4 modelos, pdf.js local, parcelas futuras, Pix próprio, revisão por certeza), arquivos, dependência nova e worker em `public/` (gerado no `predev`/`prebuild`), `npm test`, nenhuma migração, pendências e commits.
- [ ] **Step 2:** commit `docs: HANDOFF da Onda 28` com a linha Co-Authored-By.
