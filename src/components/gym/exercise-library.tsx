"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { SearchField } from "@/components/immersive";
import { EQUIPMENT_LABEL, EQUIPMENT_ORDER, MUSCLE_LABEL, MUSCLE_ORDER } from "@/lib/gym/constants";
import { filterExercises, groupExercises } from "@/lib/gym/search";
import { cn } from "@/lib/utils";
import type { Equipment, GymExercise, Muscle } from "@/types/gym";
import { Chips, ExerciseAvatar } from "./chips";

/**
 * Lista da biblioteca: busca (sem acento, palavras em qualquer ordem), filtros de grupo e de
 * equipamento, "Meus exercícios" antes de "Todos". `selected` liga as marcas do modo seletor.
 * `top` entra antes dos "Meus" (Etapa 2: "Recentes").
 */
export function ExerciseList({
  exercises,
  selected,
  onPick,
  onCreate,
  top,
}: {
  exercises: GymExercise[];
  selected?: Set<number>;
  onPick: (e: GymExercise) => void;
  onCreate?: () => void;
  top?: (visible: GymExercise[], row: (e: GymExercise) => React.ReactNode) => React.ReactNode;
}) {
  const [text, setText] = useState("");
  const query = useDeferredValue(text); // digitar vem antes de filtrar
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [filter, setFilter] = useState<"muscle" | "equipment" | null>(null);

  const visible = useMemo(() => filterExercises(exercises, { text: query, muscles, equipment }), [exercises, query, muscles, equipment]);
  const groups = useMemo(() => groupExercises(visible), [visible]);
  const filtering = text.trim() !== "" || muscles.length > 0 || equipment.length > 0;

  const row = (e: GymExercise) => {
    const on = selected?.has(e.id) ?? false;
    return (
      <button
        key={`${e.id}`}
        type="button"
        onClick={() => onPick(e)}
        aria-pressed={selected ? on : undefined}
        className={cn(
          "flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left text-white transition-colors hover:bg-white/10",
          on && "bg-white/10"
        )}
      >
        <span className={cn("h-8 w-1 shrink-0 rounded-full", on ? "bg-white" : "bg-transparent")} aria-hidden />
        <ExerciseAvatar exercise={e} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{e.name}</span>
          <span className="block truncate text-xs text-white/60">
            {MUSCLE_LABEL[e.primary_muscle]}
            {e.user_id !== null && <span className="ml-2 rounded-full bg-white/12 px-1.5 py-0.5 text-[10px] text-white/80">Personalizado</span>}
          </span>
        </span>
        {on && <Check className="h-4 w-4 shrink-0 text-white" />}
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <SearchField value={text} onChange={(e) => setText(e.target.value)} placeholder="Buscar exercício" aria-label="Buscar exercício" />
      <div className="flex flex-wrap gap-2">
        <FilterButton
          label={muscles.length === 0 ? "Todos os grupos" : muscles.length === 1 ? MUSCLE_LABEL[muscles[0]!] : `${muscles.length} grupos`}
          active={muscles.length > 0}
          onClick={() => setFilter((f) => (f === "muscle" ? null : "muscle"))}
        />
        <FilterButton
          label={equipment.length === 0 ? "Todo equipamento" : equipment.length === 1 ? EQUIPMENT_LABEL[equipment[0]!] : `${equipment.length} equipamentos`}
          active={equipment.length > 0}
          onClick={() => setFilter((f) => (f === "equipment" ? null : "equipment"))}
        />
        {onCreate && (
          <button
            type="button"
            onClick={onCreate}
            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-sm font-medium text-white hover:bg-white/20"
          >
            <Plus className="h-4 w-4" /> Criar
          </button>
        )}
      </div>

      {filter && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3">
          {filter === "muscle" ? (
            <Chips multi options={MUSCLE_ORDER} labels={MUSCLE_LABEL} selected={muscles} onToggle={(m) => setMuscles((s) => toggle(s, m))} />
          ) : (
            <Chips multi options={EQUIPMENT_ORDER} labels={EQUIPMENT_LABEL} selected={equipment} onToggle={(m) => setEquipment((s) => toggle(s, m))} />
          )}
          <div className="mt-3 flex justify-end gap-2 text-sm">
            <button type="button" onClick={() => (filter === "muscle" ? setMuscles([]) : setEquipment([]))} className="rounded-full px-3 py-1.5 text-white/70 hover:bg-white/10 hover:text-white">
              Limpar
            </button>
            <button type="button" onClick={() => setFilter(null)} className="rounded-full bg-white px-3 py-1.5 font-semibold text-[#0B1220] hover:bg-white/90">
              Pronto
            </button>
          </div>
        </div>
      )}

      {!filtering && top?.(visible, row)}

      {visible.length === 0 ? (
        <p className="px-2 py-8 text-center text-sm text-white/60">Nenhum exercício encontrado.</p>
      ) : (
        <>
          {groups.mine.length > 0 && (
            <div>
              <SectionTitle>Meus exercícios</SectionTitle>
              {groups.mine.map(row)}
            </div>
          )}
          {groups.base.length > 0 && (
            <div>
              <SectionTitle>{groups.mine.length > 0 ? "Todos" : "Exercícios"}</SectionTitle>
              {groups.base.map(row)}
            </div>
          )}
        </>
      )}

    </div>
  );
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function FilterButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors",
        active ? "border-white bg-white font-semibold text-[#0B1220]" : "border-white/15 bg-white/10 text-white hover:bg-white/20"
      )}
    >
      {label}
      <ChevronDown className="h-3.5 w-3.5" />
    </button>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="px-2 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-white/50">{children}</p>;
}
