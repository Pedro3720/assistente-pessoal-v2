"use client";

import { useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { PageHero, HeroAction, GlassCard } from "@/components/immersive";
import type { GymExercise } from "@/types/gym";
import { ExerciseDetail } from "./exercise-detail";
import { ExerciseForm } from "./exercise-form";
import { ExerciseList } from "./exercise-library";

type Form = { editing: GymExercise | null; seed: Partial<GymExercise> | null };

export function ExerciseLibraryView({ exercises }: { exercises: GymExercise[] }) {
  const [detail, setDetail] = useState<GymExercise | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const active = exercises.filter((e) => !e.archived);
  const mine = active.filter((e) => e.user_id !== null).length;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        eyebrow="Academia"
        title="Exercícios"
        status={`${active.length} na biblioteca${mine ? `, ${mine} ${mine === 1 ? "seu" : "seus"}` : ""}`}
        actions={
          <>
            <HeroAction icon={ArrowLeft} href="/academia">Voltar</HeroAction>
            <HeroAction icon={Plus} variant="solid" onClick={() => setForm({ editing: null, seed: null })}>
              Novo exercício
            </HeroAction>
          </>
        }
      />
      <GlassCard body="padded">
        <ExerciseList exercises={exercises} onPick={setDetail} />
      </GlassCard>

      {detail && (
        <ExerciseDetail
          exercise={detail}
          onClose={() => setDetail(null)}
          onEdit={() => setForm({ editing: detail, seed: null })}
          onDuplicate={() =>
            setForm({
              editing: null,
              seed: {
                name: `${detail.name} (cópia)`.slice(0, 80),
                equipment: detail.equipment,
                primary_muscle: detail.primary_muscle,
                secondary_muscles: detail.secondary_muscles,
                kind: detail.kind,
              },
            })
          }
        />
      )}
      {form && <ExerciseForm editing={form.editing} seed={form.seed} onClose={() => setForm(null)} />}
    </div>
  );
}
