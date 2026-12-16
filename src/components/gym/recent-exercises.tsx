"use client";

import type { ReactNode } from "react";
import type { GymExercise } from "@/types/gym";
import { SectionTitle } from "./exercise-library";

/** Grupo "Recentes" no topo do seletor: exercícios feitos nos últimos treinos. */
export function RecentExercises({
  ids,
  visible,
  row,
}: {
  ids: number[];
  visible: GymExercise[];
  row: (e: GymExercise) => ReactNode;
}) {
  const byId = new Map(visible.map((e) => [e.id, e]));
  const list = ids.map((id) => byId.get(id)).filter((e): e is GymExercise => Boolean(e)).slice(0, 8);
  if (list.length === 0) return null;
  return (
    <div>
      <SectionTitle>Recentes</SectionTitle>
      {list.map(row)}
    </div>
  );
}
