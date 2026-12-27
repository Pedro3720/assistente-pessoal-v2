"use client";

import { ChartLine, Copy, Edit3, Trash2 } from "lucide-react";
import { Link } from "next-view-transitions";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, useConfirm } from "@/components/immersive";
import { deleteExercise } from "@/lib/actions/gym";
import { EQUIPMENT_LABEL, KIND_LABEL, MUSCLE_LABEL } from "@/lib/gym/constants";
import type { GymExercise } from "@/types/gym";
import { ExerciseAvatar } from "./chips";
import { errorText } from "@/lib/errors";

/** Detalhe do exercício: dados, e Editar/Excluir (próprio) ou "Duplicar e editar" (da base). */
export function ExerciseDetail({
  exercise,
  onClose,
  onEdit,
  onDuplicate,
}: {
  exercise: GymExercise;
  onClose: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
}) {
  const confirm = useConfirm();
  const mine = exercise.user_id !== null;

  async function remove() {
    if (!(await confirm({ title: `Excluir "${exercise.name}"?`, message: "Se ele estiver em alguma ficha ou treino, só sai da biblioteca e o nome continua onde já está.", confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      const r = await deleteExercise(exercise.id);
      toast.success(r === "archived" ? "Exercício arquivado (está em uso)" : "Exercício excluído");
      onClose();
    } catch (e) {
      toast.error(errorText(e, "Erro ao excluir o exercício"));
    }
  }

  return (
    <GlassSheet
      title="Exercício"
      onClose={onClose}
      footer={
        mine ? (
          <SheetFooter
            danger={{ label: "Excluir", icon: Trash2, onClick: remove }}
            primary={{ label: "Editar", icon: Edit3, onClick: () => { onClose(); onEdit(); } }}
          />
        ) : (
          <SheetFooter primary={{ label: "Duplicar e editar", icon: Copy, onClick: () => { onClose(); onDuplicate(); } }} />
        )
      }
    >
      <div className="flex items-center gap-3">
        <ExerciseAvatar exercise={exercise} size="lg" animate />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-tight">{exercise.name}</p>
          <p className="text-sm text-white/60">{mine ? "Personalizado" : "Lista base"}</p>
        </div>
      </div>
      <dl className="mt-5 divide-y divide-white/10 rounded-2xl bg-white/[0.05] text-sm">
        <Item label="Equipamento" value={EQUIPMENT_LABEL[exercise.equipment]} />
        <Item label="Grupo principal" value={MUSCLE_LABEL[exercise.primary_muscle]} />
        <Item
          label="Outros músculos"
          value={exercise.secondary_muscles.length ? exercise.secondary_muscles.map((m) => MUSCLE_LABEL[m]).join(", ") : "Nenhum"}
        />
        <Item label="Registro" value={KIND_LABEL[exercise.kind]} />
      </dl>
      <Link
        href={`/academia/exercicios/${exercise.id}`}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white/10 text-sm font-semibold text-white hover:bg-white/20"
      >
        <ChartLine className="h-4 w-4" /> Recordes e últimas vezes
      </Link>
      {!mine && <p className="mt-3 text-xs text-white/55">Exercícios da lista base não mudam. Para ajustar, duplique e edite a sua cópia.</p>}
    </GlassSheet>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <dt className="text-white/60">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
