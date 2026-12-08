"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, ChevronRight, Check, AlertCircle, RefreshCw } from "lucide-react";
import { parseFile, type ParsedTx } from "@/lib/parsers/ofx";
import { bulkCreateTransactions } from "@/lib/actions/finance";
import { formatBRL } from "@/lib/money";
import { SelectMenu } from "@/components/ui/select-menu";
import { GlassSheet, SheetFooter, useSheetClose } from "@/components/immersive";
import { cardLabel } from "@/lib/finance/card-label";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category, TxType } from "@/types/finance";

// ── Auto-categorização por palavra-chave ──────────────────────────────────
type Rule = [kw: string, category: string | null, type: TxType, cardPayment?: boolean];

const RULES: Rule[] = [
  ["pagamento de fatura", null, "expense", true],
  ["pagto fatura", null, "expense", true],
  ["pagamento cartao", null, "expense", true],
  ["pag cartao", null, "expense", true],
  ["fatura cartao", null, "expense", true],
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
  ["99", "Transporte", "expense"],
  ["cabify", "Transporte", "expense"],
  ["posto ", "Transporte", "expense"],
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
  ["vivo ", "Moradia", "expense"],
  ["claro ", "Moradia", "expense"],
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
  ["pix recebido", "Outras Receitas", "income"],
  ["transf recebida", "Outras Receitas", "income"],
  ["rendimento", "Investimentos", "income"],
  ["dividendo", "Investimentos", "income"],
  ["resgate", "Investimentos", "income"],
];

function autoCateg(desc: string, amount: number): { type: TxType; categoryName: string | null; isCardPayment: boolean } {
  const norm = desc.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const [kw, cat, type, cardPay] of RULES) {
    if (norm.includes(kw)) return { type, categoryName: cat, isCardPayment: !!cardPay };
  }
  return amount > 0
    ? { type: "income", categoryName: "Outras Receitas", isCardPayment: false }
    : { type: "expense", categoryName: "Outros", isCardPayment: false };
}

interface ImportRow extends ParsedTx {
  type: TxType;
  categoryId: number | null;
  isCardPayment: boolean;
  cardId: number | null;
  skip: boolean;
}

type Step = "upload" | "categorize" | "done";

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
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [bankId, setBankId] = useState<number | null>(banks.length === 1 ? banks[0].id : null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importBusy = useRef(false);

  const resolveCat = useCallback(
    (name: string | null, type: TxType) =>
      name ? categories.find((c) => c.kind === type && c.name === name)?.id ?? null : null,
    [categories]
  );

  const handleFile = useCallback(
    async (file: File) => {
      setParseError(null);
      setFileName(file.name);
      try {
        const parsed = await parseFile(file);
        if (parsed.length === 0) {
          setParseError("Nenhuma transação encontrada. Verifique se é um OFX ou CSV válido do seu banco.");
          return;
        }
        const imported: ImportRow[] = parsed.map((tx) => {
          const { type, categoryName, isCardPayment } = autoCateg(tx.description, tx.amount);
          return {
            ...tx,
            type,
            categoryId: resolveCat(categoryName, type),
            isCardPayment,
            cardId: null,
            skip: false,
          };
        });
        setRows(imported);
        setStep("categorize");
      } catch (e) {
        setParseError(e instanceof Error ? e.message : "Erro ao processar o arquivo.");
      }
    },
    [resolveCat]
  );

  const update = useCallback((id: string, changes: Partial<ImportRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  }, []);

  const toImport = rows.filter((r) => !r.skip);

  const handleImport = useCallback(async () => {
    if (!toImport.length || importBusy.current) return;
    importBusy.current = true;
    setImporting(true);
    setParseError(null);
    try {
      await bulkCreateTransactions(
        toImport.map((r) => ({
          description: r.description,
          amount: Math.abs(r.amount),
          type: r.type,
          category_id: r.isCardPayment ? null : r.categoryId,
          bank_id: bankId,
          card_id: r.isCardPayment ? r.cardId : null,
          is_card_payment: r.isCardPayment,
          occurred_on: r.date,
        }))
      );
      setImportedCount(toImport.length);
      setStep("done");
      router.refresh();
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Erro ao importar.");
    } finally {
      importBusy.current = false;
      setImporting(false);
    }
  }, [toImport, bankId, router]);

  const STEPS: Step[] = ["upload", "categorize", "done"];
  const LABELS: Record<Step, string> = { upload: "Arquivo", categorize: "Revisar", done: "Concluído" };
  const stepIdx = STEPS.indexOf(step);

  const subtitle =
    step === "upload"
      ? "Selecione um arquivo OFX ou CSV do seu banco"
      : step === "categorize"
        ? `${rows.length} transações em "${fileName}": revise e importe`
        : `${importedCount} transações importadas`;

  const footer =
    step === "categorize" ? (
      <div className="space-y-2">
        {parseError && (
          <p className="flex items-center gap-1 text-xs text-red-300"><AlertCircle className="h-3 w-3" />{parseError}</p>
        )}
        <SheetFooter
          secondary={{ label: "Trocar arquivo", onClick: () => { setStep("upload"); setRows([]); } }}
          primary={{
            label: importing ? "Importando..." : `Importar ${toImport.length}`,
            icon: importing ? RefreshCw : Check,
            onClick: handleImport,
            disabled: importing || toImport.length === 0,
          }}
        />
      </div>
    ) : step === "done" ? (
      <DoneFooter />
    ) : undefined;

  return (
    <GlassSheet title="Importar extrato" size="lg" onClose={onClose} footer={footer}>
      <div className="space-y-4">
        <p className="text-sm text-white/65">{subtitle}</p>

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
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              onClick={() => fileRef.current?.click()}
              className={`flex w-full max-w-md cursor-pointer flex-col items-center gap-5 rounded-2xl border-2 border-dashed p-10 transition-colors ${
                isDragging ? "border-white/60 bg-white/10" : "border-white/25 bg-white/5 hover:bg-white/10"
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
                <Upload className="h-7 w-7 text-white/80" />
              </div>
              <div className="text-center">
                <p className="font-medium text-white">Arraste o arquivo aqui</p>
                <p className="mt-1 text-sm text-white/60">ou clique para selecionar</p>
              </div>
              <div className="flex gap-2">
                {[".ofx", ".csv", ".txt"].map((ext) => (
                  <span key={ext} className="rounded-md bg-white/10 px-2 py-1 font-mono text-xs text-white/70">{ext}</span>
                ))}
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".ofx,.ofc,.csv,.txt"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
            />
            {parseError && (
              <div className="flex max-w-md items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}
          </div>
        )}

        {step === "categorize" && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-white/85">Conta deste extrato:</span>
              <SelectMenu
                value={bankId === null ? "" : String(bankId)}
                onChange={(v) => setBankId(v === "" ? null : Number(v))}
                placeholder="Sem conta"
                className="w-44"
                options={[
                  { value: "", label: "Sem conta" },
                  ...banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon })),
                ]}
              />
              <span className="num ml-auto text-xs text-white/60">{toImport.length}/{rows.length} selecionadas</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-white">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="w-10 py-3 pl-2 text-left">
                      <input
                        type="checkbox"
                        aria-label="Selecionar todas"
                        checked={rows.every((r) => !r.skip)}
                        onChange={(e) => setRows((prev) => prev.map((r) => ({ ...r, skip: !e.target.checked })))}
                        className="h-4 w-4 accent-white"
                      />
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-white/60">Data</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-white/60">Descrição</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-white/60">Valor</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-white/60">Tipo</th>
                    <th className="px-3 py-3 text-left text-xs font-medium text-white/60">Categoria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {rows.map((row) => (
                    <tr key={row.id} className={`transition-colors hover:bg-white/5 ${row.skip ? "opacity-35" : ""}`}>
                      <td className="py-2.5 pl-2">
                        <input
                          type="checkbox"
                          aria-label="Importar esta linha"
                          checked={!row.skip}
                          onChange={(e) => update(row.id, { skip: !e.target.checked })}
                          className="h-4 w-4 accent-white"
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-white/60">
                        {new Date(row.date + "T00:00:00").toLocaleDateString("pt-BR")}
                      </td>
                      <td className="max-w-[220px] px-3 py-2.5">
                        <span className="block truncate text-xs text-white" title={row.description}>{row.description}</span>
                      </td>
                      <td className={`num whitespace-nowrap px-3 py-3 text-right text-xs font-semibold ${row.type === "income" ? "text-emerald-300" : "text-red-300"}`}>
                        {row.type === "income" ? "+" : "-"}{formatBRL(Math.abs(row.amount))}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          disabled={row.skip}
                          onClick={() => {
                            const type: TxType = row.type === "expense" ? "income" : "expense";
                            update(row.id, { type, categoryId: null, isCardPayment: false });
                          }}
                          title="Alternar entre despesa e receita"
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                            row.type === "income"
                              ? "bg-emerald-400/15 text-emerald-300 hover:bg-emerald-400/25"
                              : "bg-red-400/15 text-red-300 hover:bg-red-400/25"
                          }`}
                        >
                          {row.type === "income" ? "Receita" : "Despesa"}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        {row.isCardPayment ? (
                          <SelectMenu
                            value={row.cardId === null ? "" : String(row.cardId)}
                            disabled={row.skip}
                            placeholder="Fatura de qual cartão?"
                            className="w-44"
                            onChange={(v) => update(row.id, { cardId: v === "" ? null : Number(v) })}
                            options={cards.map((c) => ({ value: String(c.id), label: cardLabel(c.name), icon: "credit-card" }))}
                          />
                        ) : (
                          <CategorySelect
                            value={row.categoryId}
                            categories={categories.filter((c) => c.kind === row.type)}
                            kind={row.type}
                            disabled={row.skip}
                            onChange={(id) => update(row.id, { categoryId: id })}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {step === "done" && (
          <div className="flex flex-col items-center justify-center gap-4 py-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/15">
              <Check className="h-8 w-8 text-emerald-300" />
            </div>
            <div className="text-center">
              <p className="text-base font-semibold text-white">Importação concluída!</p>
              <p className="mt-1 text-sm text-white/60">
                {importedCount} transaç{importedCount !== 1 ? "ões adicionadas" : "ão adicionada"} com sucesso.
              </p>
            </div>
          </div>
        )}
      </div>
    </GlassSheet>
  );
}

function DoneFooter() {
  const close = useSheetClose();
  return <SheetFooter primary={{ label: "Fechar", onClick: close }} />;
}
