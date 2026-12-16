"use client";

import { useState } from "react";
import { GlassSheet, SheetFooter } from "@/components/immersive";
import type { GymExercise } from "@/types/gym";
import { ExerciseForm } from "./exercise-form";
import { ExerciseList } from "./exercise-library";

/**
 * Seletor de exercícios em janela de vidro. "multi": marca vários e confirma ("Adicionar N");
 * "single": escolher já confirma (usado no "Trocar exercício").
 */
export function ExercisePicker({
  exercises,
  mode,
  title,
  onPick,
  onClose,
  top,
}: {
  exercises: GymExercise[];
  mode: "multi" | "single";
  title?: string;
  onPick: (ids: number[]) => void;
  onClose: () => void;
  top?: (visible: GymExercise[], row: (e: GymExercise) => React.ReactNode) => React.ReactNode;
}) {
  const [chosen, setChosen] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);

  function pick(e: GymExercise) {
    if (mode === "single") {
      onPick([e.id]);
      onClose();
      return;
    }
    setChosen((c) => (c.includes(e.id) ? c.filter((x) => x !== e.id) : [...c, e.id]));
  }

  return (
    <>
      {!creating && (
      <GlassSheet
        title={title ?? (mode === "single" ? "Trocar exercício" : "Adicionar exercícios")}
        onClose={onClose}
        size="lg"
        footer={
          mode === "multi" ? (
            <SheetFooter
              secondary={{ label: "Cancelar" }}
              primary={{
                label: chosen.length === 0 ? "Adicionar" : `Adicionar ${chosen.length}`,
                disabled: chosen.length === 0,
                onClick: () => {
                  onPick(chosen);
                  onClose();
                },
              }}
            />
          ) : undefined
        }
      >
        <ExerciseList exercises={exercises} selected={new Set(chosen)} onPick={pick} onCreate={() => setCreating(true)} top={top} />
      </GlassSheet>
      )}
      {creating && (
        <ExerciseForm
          onClose={() => setCreating(false)}
          /* o seletor some enquanto o formulário está aberto (uma janela de cada vez) */
          onSaved={(id) => {
            if (mode === "single") {
              onPick([id]);
              onClose();
            } else setChosen((c) => [...c, id]);
          }}
        />
      )}
    </>
  );
}
