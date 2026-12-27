"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, ChevronRight, Check, AlertCircle, AlertTriangle, RefreshCw, ClipboardPaste } from "lucide-react";
import { parseFile } from "@/lib/parsers/ofx";
import type { ParsedStatement } from "@/lib/parsers/pdf/types";
import { parseReading } from "@/lib/parsers/claude/reading";
import { findImportDuplicates, importStatement, loadImportContext, loadReconcile, type ImportResult } from "@/lib/actions/import";
import { cardSideCandidates, classifyRows, cycleChange, defaultBankId, defaultCardId, dupCandidates, isPending, toPayloadRows, type ImportRow } from "@/lib/finance/import-rows";
import { balanceEffect, compareReconcile, invoiceEffect, invoiceWindowFor, latestBalance, type Reconcile } from "@/lib/finance/reconcile";
import { findOldInstallmentDups, inferDueDate, markOldInstallments } from "@/lib/finance/old-installment";
import { findDuplicateIds, findNearDuplicates } from "@/lib/finance/import-plan";
import type { CategorizeContext } from "@/lib/finance/categorize";
import { addDaysISO, formatDateBR, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SelectMenu } from "@/components/ui/select-menu";
import { GlassCheckbox } from "@/components/ui/glass-checkbox";
import { GlassSheet, PillTabs, SheetFooter, useSheetClose } from "@/components/immersive";
import { cardLabel } from "@/lib/finance/card-label";
import { financeHref } from "./finance-tabs";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category } from "@/types/finance";
import { errorText } from "@/lib/errors";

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

/** Lê PDF (Bradesco e Inter), OFX/CSV ou a leitura do Claude (.json) e devolve no mesmo formato, um item por bloco. */
async function readStatements(file: File): Promise<ParsedStatement[]> {
  if (/\.json$/i.test(file.name) || file.type === "application/json") return parseReading(await file.text(), todayISO());
  return [await readStatement(file)];
}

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
function badges(r: ImportRow, refund: boolean): { label: string; tone: Tone }[] {
  const out: { label: string; tone: Tone }[] = [];
  if (r.duplicate) out.push({ label: r.installment ? "Já lançada" : "Já existe", tone: "muted" });
  if (r.nearDup !== null) out.push({ label: `Possível duplicado (${formatBRL(r.nearDup)})`, tone: "warn" });
  if (r.pixCredit) out.push({ label: "Pix no crédito", tone: "info" });
  if (r.kind === "invoice_payment") return [...out, { label: "Pagamento da fatura anterior", tone: "muted" }];
  if (r.kind === "card_cash") return [...out, { label: "Pix no crédito", tone: "info" }];
  if (r.kind === "transfer") return [...out, { label: "Transferência", tone: "info" }];
  if (r.kind === "card_payment") return [...out, { label: "Pagamento de fatura", tone: "warn" }];
  if (r.pending) out.push({ label: "Pendente", tone: "warn" });
  if (refund) out.push({ label: "Estorno", tone: "info" });
  if (r.installment) out.push({ label: `Parcela ${r.installment.no} de ${r.installment.total}`, tone: "info" });
  if (r.kind === "old_installment") out.push({ label: "Parcela de compra antiga", tone: "warn" });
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

/** Texto do aviso de conferência: o valor do print contra o que o Zênite terá depois de importar. */
function reconcileText(r: Reconcile, st: ParsedStatement, date: string | null): string {
  const bank = st.bank ?? "banco";
  if (st.kind === "cartao") {
    if (r.status === "ok") return `Fatura confere: ${formatBRL(r.bank)}`;
    const head = `Fatura no ${bank}: ${formatBRL(r.bank)}. No Zênite depois de importar: ${formatBRL(r.zenite)}.`;
    return r.status === "missing"
      ? `${head} Faltam ${formatBRL(r.diff)}: mande os prints que faltam.`
      : `${head} Sobram ${formatBRL(r.diff)}: confira se algo entrou em dobro.`;
  }
  const day = date ? formatDateBR(date).slice(0, 5) : "";
  if (r.status === "ok") return `Saldo confere: ${formatBRL(r.bank)} em ${day}`;
  return `Saldo no ${bank} em ${day}: ${formatBRL(r.bank)}. No Zênite depois de importar: ${formatBRL(r.zenite)}. Diferença de ${formatBRL(r.diff)}: confira se faltou algum lançamento.`;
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
  // conferência de duplicados no destino: sem ela concluída, nada é importado
  const [dupState, setDupState] = useState<"idle" | "checking" | "ok" | "failed">("idle");
  const [dupTick, setDupTick] = useState(0);
  // leitura do Claude: vários blocos (uma tela cada), revisados e importados um de cada vez
  const [blocks, setBlocks] = useState<ParsedStatement[]>([]);
  const [blockIdx, setBlockIdx] = useState(0);
  const [doneBlocks, setDoneBlocks] = useState<number[]>([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  // fechamento e vencimento lidos no print da fatura, para gravar no cartão
  const [cycle, setCycle] = useState<{ closingDay: number; dueDay: number; checked: boolean } | null>(null);
  const ctxRef = useRef<CategorizeContext | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importBusy = useRef(false);

  const isCard = st?.kind === "cartao";
  /** Crédito na fatura do cartão que não é pagamento: estorno, com categoria de despesa. */
  const isRefund = (r: ImportRow) => isCard && r.kind === "normal" && r.type === "income";
  const otherBanks = banks.filter((b) => b.id !== bankId);
  const defaultOther = otherBanks.length === 1 ? otherBanks[0].id : null;

  /** Abre um bloco lido na revisão, com o destino padrão. */
  const openBlock = useCallback(
    (statement: ParsedStatement, ctx: CategorizeContext) => {
      // fatura sem vencimento na leitura: deduz pelo ciclo do cartão pré-selecionado (do print, se o cartão não tem)
      let eff = statement;
      if (statement.kind === "cartao" && !statement.dueDate) {
        const card = cards.find((c) => c.id === defaultCardId(statement, cards, banks));
        const closing = card?.closing_day ?? statement.cycle?.closingDay ?? null;
        const due = card?.due_day ?? statement.cycle?.dueDay ?? null;
        const inferred = inferDueDate(closing, due, statement.txs.map((t) => t.date));
        if (inferred) eff = { ...statement, dueDate: inferred };
      }
      setSt(eff);
      setRows(classifyRows(eff, ctx, banks, cards));
      if (statement.kind === "cartao") {
        setCardId(defaultCardId(statement, cards, banks));
        setBankId(null);
      } else {
        setBankId(defaultBankId(statement, banks));
        setCardId(null);
      }
      setError(null);
      setFilter("all");
      setStep("categorize");
    },
    [banks, cards]
  );

  /** Lê os blocos (arquivo ou texto colado) e abre o primeiro. */
  const load = useCallback(
    async (name: string, read: () => Promise<ParsedStatement[]>) => {
      setError(null);
      setFileName(name);
      setReading(true);
      try {
        const [list, server] = await Promise.all([read(), loadImportContext()]);
        const ctx: CategorizeContext = { ...server, categories };
        ctxRef.current = ctx;
        setBlocks(list);
        setBlockIdx(0);
        setDoneBlocks([]);
        openBlock(list[0], ctx);
      } catch (e) {
        setError(errorText(e, "Erro ao ler o arquivo."));
      } finally {
        setReading(false);
      }
    },
    [categories, openBlock]
  );

  const handleFile = useCallback((file: File) => load(file.name, () => readStatements(file)), [load]);
  const handlePaste = useCallback(() => {
    const text = pasteText;
    return load("leitura do Claude", async () => parseReading(text, todayISO()));
  }, [load, pasteText]);

  const switchBlock = useCallback(
    (i: number) => {
      if (!ctxRef.current || doneBlocks.includes(i)) return;
      setBlockIdx(i);
      setResult(null);
      openBlock(blocks[i], ctxRef.current);
    },
    [blocks, doneBlocks, openBlock]
  );
  const nextBlock = blocks.findIndex((_, i) => i !== blockIdx && !doneBlocks.includes(i));

  // Sugestão de ciclo do cartão lida no print da fatura.
  useEffect(() => {
    const card = st?.kind === "cartao" && cardId !== null ? cards.find((c) => c.id === cardId) : undefined;
    setCycle(card ? cycleChange(card, st?.cycle) : null);
  }, [st, cardId, cards]);

  // Período da fatura do cartão escolhido (com o ciclo do print, se marcado): define a parcela de compra antiga.
  const invoiceWindow = useMemo(() => {
    if (!st || st.kind !== "cartao" || !st.dueDate || cardId === null) return null;
    const card = cards.find((c) => c.id === cardId);
    const closing = cycle?.checked ? cycle.closingDay : card?.closing_day ?? null;
    const due = cycle?.checked ? cycle.dueDay : card?.due_day ?? null;
    return invoiceWindowFor(closing, due, st.dueDate);
  }, [st, cardId, cards, cycle]);
  useEffect(() => {
    setRows((prev) => markOldInstallments(prev, invoiceWindow));
  }, [invoiceWindow]);

  // cartão de cada linha que grava no cartão a partir do extrato da conta (muda quando o dono troca o cartão)
  const cardSideKey = rows
    .filter((r) => r.kind === "card_expense" || r.kind === "card_cash")
    .map((r) => `${r.id}:${r.cardId}`)
    .join(",");

  // Marca "Já existe" contra o que está gravado no destino escolhido.
  useEffect(() => {
    if (step !== "categorize" || !st) return;
    // destino novo: as marcas de "Já existe" do destino anterior não valem mais
    setRows((prev) =>
      prev.some((r) => r.duplicate || r.nearDup !== null)
        ? prev.map((r) => (r.duplicate || r.nearDup !== null ? { ...r, duplicate: false, nearDup: null, skip: r.kind === "invoice_payment" } : r))
        : prev
    );
    const target = st.kind === "cartao" ? cardId : bankId;
    if (target === null) {
      setDupState("idle");
      return;
    }
    setDupState("checking");
    const dates = st.txs.map((t) => t.date).concat(st.dueDate ? [st.dueDate] : []).sort();
    const from = addDaysISO(dates[0], -1);
    const to = addDaysISO(dates[dates.length - 1], 45);
    // no extrato da conta, o que vai para o cartão (Pix no crédito) também é conferido contra o cartão
    const sideCards = [...new Set(cardSideKey.split(",").map((x) => Number(x.split(":")[1])).filter((n) => Number.isInteger(n) && n > 0))];
    let alive = true;
    Promise.all([
      findImportDuplicates({ bankId: st.kind === "cartao" ? null : bankId, cardId: st.kind === "cartao" ? cardId : null, from, to }),
      Promise.all(sideCards.map((c) => findImportDuplicates({ bankId: null, cardId: c, from, to }).then((ex) => [c, ex] as const))),
    ])
      .then(([existing, side]) => {
        if (!alive) return;
        setRows((prev) => {
          const base = st.kind === "cartao" ? cards.find((c) => c.id === cardId) : undefined;
          // com o ciclo do print marcado, as parcelas ficam nas datas do ciclo novo
          const card = base && cycle?.checked ? { ...base, closing_day: cycle.closingDay, due_day: cycle.dueDay } : base;
          const plan = card && st.dueDate ? { card, dueDate: st.dueDate } : null;
          const dup = findDuplicateIds(dupCandidates(prev, plan), existing);
          // parcela de compra antiga: confere com as parcelas já gravadas perto do fechamento desta fatura
          const closingDate = prev.find((r) => r.kind === "old_installment")?.parcel?.closingDate;
          if (st.kind === "cartao" && closingDate) for (const id of findOldInstallmentDups(prev, existing, closingDate)) dup.add(id);
          for (const [c, ex] of side) for (const id of findDuplicateIds(cardSideCandidates(prev.filter((r) => r.cardId === c)), ex)) dup.add(id);
          // só na fatura: é lá que a compra pendente volta confirmada com outro valor
          const near = findNearDuplicates(
            st.kind !== "cartao" ? [] : prev.filter((r) => r.kind === "normal").map((r) => ({ id: r.id, amount: r.amount, type: r.type, date: r.date, description: r.description })),
            existing,
            dup
          );
          return prev.map((r) => {
            const d = dup.has(r.id);
            const n = near.get(r.id) ?? null;
            if (d === r.duplicate && n === r.nearDup) return r;
            return { ...r, duplicate: d, nearDup: n, skip: d || n !== null || r.kind === "invoice_payment" };
          });
        });
        setDupState("ok");
      })
      .catch(() => {
        if (alive) setDupState("failed");
      });
    return () => {
      alive = false;
    };
  }, [step, st, bankId, cardId, dupTick, cards, cycle, cardSideKey]);

  const update = useCallback((id: string, changes: Partial<ImportRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }, []);

  const selectable = rows.filter((r) => r.kind !== "invoice_payment");
  const selected = selectable.filter((r) => !r.skip);
  const pendingCount = selected.filter(isPending).length;
  const isDup = (r: ImportRow) => r.duplicate || r.nearDup !== null;
  const dupCount = rows.filter(isDup).length;
  const visible = rows.filter((r) => (filter === "pending" ? !r.skip && isPending(r) : filter === "dup" ? isDup(r) : true));

  // Conferência: o valor do print (total da fatura ou saldo do dia) e o que buscar no servidor para comparar.
  const reconRef = useMemo(() => {
    if (!st) return null;
    if (st.kind === "cartao") {
      const card = cards.find((c) => c.id === cardId);
      const closing = st.cycle?.closingDay ?? card?.closing_day ?? null;
      const due = st.cycle?.dueDay ?? card?.due_day ?? null;
      const window = closing && due && st.dueDate ? invoiceWindowFor(closing, due, st.dueDate) : null;
      if (st.total === null || !st.dueDate || cardId === null || !closing || !due || !window) return null;
      return { key: `card:${cardId}:${closing}:${due}:${st.dueDate}`, input: { kind: "card" as const, cardId, closingDay: closing, dueDay: due, dueDate: st.dueDate }, bank: st.total, window, date: null };
    }
    const last = latestBalance(st.balances);
    if (!last || bankId === null) return null;
    return { key: `bank:${bankId}:${last.date}`, input: { kind: "bank" as const, bankId, date: last.date }, bank: last.balance, window: null, date: last.date };
  }, [st, cards, cardId, bankId]);
  const [recon, setRecon] = useState<{ zenite: number | null; key: string } | null>(null);
  const reconKey = reconRef?.key ?? null;
  const reconInput = reconRef?.input ?? null;
  useEffect(() => {
    if (!reconKey || !reconInput) return;
    let alive = true;
    loadReconcile(reconInput)
      .then((z) => {
        if (alive) setRecon({ zenite: z, key: reconKey });
      })
      .catch(() => {
        if (alive) setRecon(null);
      });
    return () => {
      alive = false;
    };
    // a chave resume a entrada; dupTick: depois de um erro de importação o servidor pode ter mudado
  }, [reconKey, dupTick]);
  const reconcile = useMemo(() => {
    if (!reconRef || !recon || recon.key !== reconRef.key || recon.zenite === null) return null;
    const effect = reconRef.window ? invoiceEffect(rows, reconRef.window) : reconRef.date ? balanceEffect(rows, reconRef.date) : 0;
    return compareReconcile(reconRef.bank, Math.round((recon.zenite + effect) * 100) / 100);
  }, [reconRef, recon, rows]);

  const handleImport = useCallback(async () => {
    if (!st || importBusy.current || dupState !== "ok") return;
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
        cardCycle: isCard && cycle?.checked ? { closingDay: cycle.closingDay, dueDay: cycle.dueDay } : null,
      });
      setResult(res);
      setDoneBlocks((d) => [...d, blockIdx]);
      setStep("done");
      router.refresh();
    } catch (e) {
      setError(errorText(e, "Erro ao importar."));
      // a gravação pode ter dado certo e só a resposta se perdeu: confere os duplicados de novo antes de
      // deixar tentar outra vez
      setDupTick((t) => t + 1);
    } finally {
      importBusy.current = false;
      setImporting(false);
    }
  }, [st, isCard, cardId, bankId, rows, defaultOther, router, dupState, cycle, blockIdx]);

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
        {dupState === "checking" && <p className="text-xs text-white/60">Conferindo o que já existe neste destino...</p>}
        {dupState === "failed" && (
          <p className="flex flex-wrap items-center gap-1 text-xs text-red-300">
            <AlertCircle className="h-3 w-3" />
            Não deu para conferir o que já existe neste destino.
            <button type="button" className="underline underline-offset-2" onClick={() => setDupTick((t) => t + 1)}>
              Tentar de novo
            </button>
          </p>
        )}
        <SheetFooter
          secondary={{ label: "Trocar arquivo", onClick: () => { setStep("upload"); setRows([]); setSt(null); setBlocks([]); setDoneBlocks([]); setError(null); } }}
          primary={{
            label: importing ? "Importando..." : `Importar ${selected.length}`,
            icon: importing ? RefreshCw : Check,
            onClick: handleImport,
            disabled: importing || selected.length === 0 || dupState !== "ok" || (isCard ? cardId === null : bankId === null),
          }}
        />
      </div>
    ) : step === "done" && result ? (
      <DoneFooter
        pending={result.pending}
        onReview={() => router.push(financeHref("lancamentos", 0, { filtro: "revisar" }))}
        onNext={nextBlock === -1 ? null : () => switchBlock(nextBlock)}
      />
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
              Fatura ou extrato em PDF do Bradesco e do Inter, OFX e CSV de qualquer banco, ou a leitura do Claude dos seus prints.
            </p>
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f && !reading) handleFile(f); }}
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
                {[".pdf", ".ofx", ".csv", ".json"].map((ext) => (
                  <span key={ext} className="rounded-md bg-white/10 px-2 py-1 font-mono text-xs text-white/70">{ext}</span>
                ))}
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.ofx,.ofc,.csv,.txt,.json"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); e.target.value = ""; }}
            />
            <div className="w-full max-w-md">
              {!pasteOpen ? (
                <button
                  type="button"
                  onClick={() => setPasteOpen(true)}
                  disabled={reading}
                  className="mx-auto flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  Colar leitura do Claude
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="claude-reading" className="text-sm font-medium text-white">Colar leitura do Claude</label>
                    <span className="text-xs text-white/55">do Projeto no celular ou do comando no PC</span>
                  </div>
                  <textarea
                    id="claude-reading"
                    rows={8}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Cole aqui o texto que o Claude devolveu"
                    spellCheck={false}
                    className="w-full resize-y rounded-xl border border-white/15 bg-white/5 p-3 font-mono text-xs text-white placeholder:text-white/40 focus:border-white/35 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handlePaste}
                      disabled={reading || pasteText.trim() === ""}
                      className="flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0B1220] disabled:opacity-50"
                    >
                      {reading && <RefreshCw className="h-4 w-4 animate-spin" />}
                      Ler
                    </button>
                  </div>
                </div>
              )}
            </div>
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
            {blocks.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Blocos da leitura">
                {blocks.map((b, i) => {
                  const done = doneBlocks.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={done || i === blockIdx}
                      onClick={() => switchBlock(i)}
                      aria-current={i === blockIdx}
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium",
                        i === blockIdx ? "border-white bg-white text-[#0B1220]" : "border-white/15 bg-white/10 text-white/85 hover:bg-white/15",
                        done && "opacity-55"
                      )}
                    >
                      {done && <Check className="h-3 w-3" />}
                      {LAYOUT_LABEL[b.layout]} · <span className="num">{b.txs.length}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <p className="text-sm text-white/80">{summary(st, fileName)}</p>

            {reconcile && reconRef && (
              <div
                className={cn(
                  "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
                  reconcile.status === "ok" ? "border-emerald-300/30 bg-emerald-400/10 text-emerald-100" : "border-amber-300/30 bg-amber-400/10 text-amber-100"
                )}
              >
                {reconcile.status === "ok" ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
                <span>{reconcileText(reconcile, st, reconRef.date)}</span>
              </div>
            )}

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <span className="text-sm font-medium text-white/85">{isCard ? "Cartão desta fatura:" : "Conta deste extrato:"}</span>
              {isCard ? (
                <SelectMenu
                  value={cardId === null ? "" : String(cardId)}
                  onChange={(v) => { setError(null); setCardId(v === "" ? null : Number(v)); }}
                  placeholder="Escolha o cartão"
                  className="md:w-56"
                  options={cards.map((c) => ({ value: String(c.id), label: cardLabel(c.name), icon: "credit-card" }))}
                />
              ) : (
                <SelectMenu
                  value={bankId === null ? "" : String(bankId)}
                  onChange={(v) => { setError(null); setBankId(v === "" ? null : Number(v)); }}
                  placeholder="Escolha a conta"
                  className="md:w-56"
                  options={banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }))}
                />
              )}
              <span className="num text-xs text-white/60 md:ml-auto">
                {selected.length}/{selectable.length} selecionados
              </span>
            </div>

            {isCard && cycle && cardId !== null && (
              <div className="flex items-start gap-3 rounded-xl border border-sky-300/25 bg-sky-400/[0.08] px-4 py-3 text-sm text-sky-50">
                <GlassCheckbox
                  aria-label="Atualizar o ciclo do cartão"
                  checked={cycle.checked}
                  onChange={(c) => setCycle({ ...cycle, checked: c })}
                  className="mt-0.5"
                />
                <span>
                  <b className="font-semibold">
                    Atualizar {cardLabel(cards.find((c) => c.id === cardId)?.name ?? "")}: fecha dia {cycle.closingDay}, vence dia {cycle.dueDay}.
                  </b>
                  <span className="block text-sky-50/75">
                    {(() => {
                      const c = cards.find((x) => x.id === cardId);
                      return c?.closing_day && c?.due_day
                        ? `Hoje o cartão fecha dia ${c.closing_day} e vence dia ${c.due_day}. Lido no print da fatura.`
                        : "Lido no print da fatura. Assim cada compra cai na fatura certa.";
                    })()}
                  </span>
                </span>
              </div>
            )}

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
                        {badges(r, isRefund(r)).map((b) => (
                          <span key={b.label} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", TONE[b.tone])}>{b.label}</span>
                        ))}
                      </div>
                    </div>
                    <span className={cn("num shrink-0 text-sm font-semibold", r.type === "income" ? "text-emerald-300" : "text-white")}>
                      {r.type === "income" ? "+" : "-"}{formatBRL(r.amount)}
                    </span>
                  </div>
                  <div className="pl-8 md:w-56 md:pl-0">
                    {(r.kind === "normal" || r.kind === "installment" || r.kind === "card_expense" || r.kind === "old_installment") && (
                      <CategorySelect
                        value={r.categoryId}
                        categories={categories.filter((c) => c.kind === (isRefund(r) ? "expense" : r.type))}
                        kind={isRefund(r) ? "expense" : r.type}
                        disabled={r.skip}
                        onChange={(id) => update(r.id, { categoryId: id, source: id === null ? "none" : "manual" })}
                      />
                    )}
                    {r.kind === "old_installment" && r.parcel && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-white/60">
                        <span>Parcela</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={99}
                          aria-label={`Número da parcela de ${r.description}`}
                          value={r.parcel.no ?? ""}
                          disabled={r.skip}
                          onChange={(e) => update(r.id, { parcel: { ...r.parcel!, no: e.target.value === "" ? null : Number(e.target.value) } })}
                          className="num h-8 w-14 rounded-lg border border-white/15 bg-white/[0.06] px-2 text-center text-sm text-white outline-none focus:border-white/40 disabled:opacity-50"
                        />
                        <span>de</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={2}
                          max={99}
                          aria-label={`Total de parcelas de ${r.description}`}
                          value={r.parcel.total ?? ""}
                          disabled={r.skip}
                          onChange={(e) => update(r.id, { parcel: { ...r.parcel!, total: e.target.value === "" ? null : Number(e.target.value) } })}
                          className="num h-8 w-14 rounded-lg border border-white/15 bg-white/[0.06] px-2 text-center text-sm text-white outline-none focus:border-white/40 disabled:opacity-50"
                        />
                      </div>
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
                    {r.kind === "card_cash" && r.type === "income" && (
                      <SelectMenu
                        value={r.cardId === null ? "" : String(r.cardId)}
                        disabled={r.skip}
                        placeholder="De qual cartão?"
                        onChange={(v) => update(r.id, { cardId: v === "" ? null : Number(v) })}
                        options={cards.map((c) => ({ value: String(c.id), label: `De ${cardLabel(c.name)}`, icon: "credit-card" }))}
                      />
                    )}
                    {r.kind === "card_expense" && (
                      <SelectMenu
                        value={r.cardId === null ? "" : String(r.cardId)}
                        disabled={r.skip}
                        placeholder="Em qual cartão?"
                        className="mt-2"
                        onChange={(v) => update(r.id, { cardId: v === "" ? null : Number(v) })}
                        options={cards.map((c) => ({ value: String(c.id), label: `No ${cardLabel(c.name)}`, icon: "credit-card" }))}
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

function DoneFooter({ pending, onReview, onNext }: { pending: number; onReview: () => void; onNext: (() => void) | null }) {
  const close = useSheetClose();
  // ainda há bloco da leitura do Claude para revisar: ele vem primeiro
  if (onNext) return <SheetFooter secondary={{ label: "Fechar", onClick: close }} primary={{ label: "Próximo bloco", icon: ChevronRight, onClick: onNext }} />;
  if (pending === 0) return <SheetFooter primary={{ label: "Fechar", onClick: close }} />;
  return (
    <SheetFooter
      secondary={{ label: "Fechar", onClick: close }}
      primary={{ label: "Ver para revisar", onClick: () => { onReview(); close(); } }}
    />
  );
}
