"use client";

import { useState } from "react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { createExercise, updateExercise } from "@/lib/actions/gym";
import { EQUIPMENT_LABEL, EQUIPMENT_ORDER, KIND_LABEL, MUSCLE_LABEL, MUSCLE_ORDER } from "@/lib/gym/constants";
import type { Equipment, ExerciseKind, GymExercise, Muscle } from "@/types/gym";
import { Chips } from "./chips";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

/**
 * Criar ou editar exercício do usuário. `editing` com id de exercício próprio = editar;
 * `seed` (sem id) = pré-preenchido, como no "Duplicar e editar" de um exercício da base.
 */
export function ExerciseForm({
  editing,
  seed,
  onClose,
  onSaved,
}: {
  editing?: GymExercise | null;
  seed?: Partial<GymExercise> | null;
  onClose: () => void;
  onSaved?: (id: number) => void;
}) {
  const desktopFocus = useDesktopAutofocus();
  const start = editing ?? seed ?? {};
  const [name, setName] = useState(start.name ?? "");
  const [equipment, setEquipment] = useState<Equipment | null>(start.equipment ?? null);
  const [primary, setPrimary] = useState<Muscle | null>(start.primary_muscle ?? null);
  const [secondary, setSecondary] = useState<Muscle[]>(start.secondary_muscles ?? []);
  const [kind, setKind] = useState<ExerciseKind>(start.kind ?? "weight_reps");
  const [saving, setSaving] = useState(false);

  const ready = name.trim().length > 0 && equipment !== null && primary !== null;

  async function save() {
    if (!ready) return;
    setSaving(true);
    const payload = {
      name,
      equipment,
      primary_muscle: primary,
      secondary_muscles: secondary.filter((m) => m !== primary),
      kind,
    };
    try {
      let id: number;
      if (editing) {
        await updateExercise(editing.id, payload);
        id = editing.id;
      } else {
        id = await createExercise(payload);
      }
      toast.success(editing ? "Exercício atualizado" : "Exercício criado");
      onSaved?.(id);
      onClose();
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar o exercício"));
      setSaving(false);
    }
  }

  return (
    <GlassSheet
      title={editing ? "Editar exercício" : "Novo exercício"}
      onClose={onClose}
      size="lg"
      footer={
        <SheetFooter
          secondary={{ label: "Cancelar" }}
          primary={{ label: saving ? "Salvando..." : "Salvar", onClick: save, disabled: saving || !ready }}
        />
      }
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <label htmlFor="gym-ex-name" className="text-sm font-medium text-white/85">Nome</label>
          <input
            id="gym-ex-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            autoFocus={desktopFocus && !seed}
            placeholder="Ex.: Supino com pausa (Barra)"
            className={GLASS_FIELD}
          />
        </div>
        <Field label="Equipamento">
          <Chips options={EQUIPMENT_ORDER} labels={EQUIPMENT_LABEL} selected={equipment ? [equipment] : []} onToggle={setEquipment} />
        </Field>
        <Field label="Grupo muscular principal">
          <Chips options={MUSCLE_ORDER} labels={MUSCLE_LABEL} selected={primary ? [primary] : []} onToggle={setPrimary} />
        </Field>
        <Field label="Outros músculos (opcional)">
          <Chips
            multi
            options={MUSCLE_ORDER.filter((m) => m !== primary)}
            labels={MUSCLE_LABEL}
            selected={secondary}
            onToggle={(m) => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))}
          />
        </Field>
        <Field label="Como registrar">
          <Chips options={["weight_reps", "reps"] as ExerciseKind[]} labels={KIND_LABEL} selected={[kind]} onToggle={setKind} />
        </Field>
      </div>
    </GlassSheet>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-white/85">{label}</p>
      {children}
    </div>
  );
}
