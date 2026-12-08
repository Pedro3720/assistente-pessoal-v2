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
function badges(r: ImportRow, refund: boolean): { label: string; tone: Tone }[] {
  const out: { label: string; tone: Tone }[] = [];
  if (r.duplicate) out.push({ label: r.installment ? "Já lançada" : "Já existe", tone: "muted" });
  if (r.kind === "invoice_payment") return [...out, { label: "Pagamento da fatura anterior", tone: "muted" }];
  if (r.kind === "transfer") return [...out, { label: "Transferência", tone: "info" }];
  if (r.kind === "card_payment") return [...out, { label: "Pagamento de fatura", tone: "warn" }];
  if (refund) out.push({ label: "Estorno", tone: "info" });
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
  // conferência de duplicados no destino: sem ela concluída, nada é importado
  const [dupState, setDupState] = useState<"idle" | "checking" | "ok" | "failed">("idle");
  const [dupTick, setDupTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const importBusy = useRef(false);

  const isCard = st?.kind === "cartao";
  /** Crédito na fatura do cartão que não é pagamento: estorno, com categoria de despesa. */
  const isRefund = (r: ImportRow) => isCard && r.kind === "normal" && r.type === "income";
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
    // destino novo: as marcas de "Já existe" do destino anterior não valem mais
    setRows((prev) =>
      prev.some((r) => r.duplicate)
        ? prev.map((r) => (r.duplicate ? { ...r, duplicate: false, skip: r.kind === "invoice_payment" } : r))
        : prev
    );
    const target = st.kind === "cartao" ? cardId : bankId;
    if (target === null) {
      setDupState("idle");
      return;
    }
    setDupState("checking");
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
          const card = st.kind === "cartao" ? cards.find((c) => c.id === cardId) : undefined;
          const plan = card && st.dueDate ? { card, dueDate: st.dueDate } : null;
          const dup = findDuplicateIds(dupCandidates(prev, plan), existing);
          return prev.map((r) => {
            const d = dup.has(r.id);
            return d === r.duplicate ? r : { ...r, duplicate: d, skip: d || r.kind === "invoice_payment" };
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
  }, [step, st, bankId, cardId, dupTick, cards]);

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
    // compras menos créditos (estorno); o pagamento da fatura anterior não entra no total
    const read = rows
      .filter((r) => r.kind !== "invoice_payment")
      .reduce((s, r) => s + (r.type === "expense" ? r.amount : -r.amount), 0);
    return Math.abs(read - st.total) > 0.05 ? read : null;
  }, [rows, st]);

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
      });
      setResult(res);
      setStep("done");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao importar.");
      // a gravação pode ter dado certo e só a resposta se perdeu: confere os duplicados de novo antes de
      // deixar tentar outra vez
      setDupTick((t) => t + 1);
    } finally {
      importBusy.current = false;
      setImporting(false);
    }
  }, [st, isCard, cardId, bankId, rows, defaultOther, router, dupState]);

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
          secondary={{ label: "Trocar arquivo", onClick: () => { setStep("upload"); setRows([]); setSt(null); setError(null); } }}
          primary={{
            label: importing ? "Importando..." : `Importar ${selected.length}`,
            icon: importing ? RefreshCw : Check,
            onClick: handleImport,
            disabled: importing || selected.length === 0 || dupState !== "ok" || (isCard ? cardId === null : bankId === null),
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
                    {(r.kind === "normal" || r.kind === "installment") && (
                      <CategorySelect
                        value={r.categoryId}
                        categories={categories.filter((c) => c.kind === (isRefund(r) ? "expense" : r.type))}
                        kind={isRefund(r) ? "expense" : r.type}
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
