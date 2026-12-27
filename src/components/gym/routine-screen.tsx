"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Dumbbell, Edit3, MoreHorizontal, Play, Plus, Repeat, Trash2 } from "lucide-react";
import { Link } from "next-view-transitions";
import { toast } from "sonner";
import { PageHero, HeroAction, GlassCard, GlassEmpty, GLASS_FIELD, useConfirm } from "@/components/immersive";
import { saveRoutine } from "@/lib/actions/gym";
import { routineChanged, toDraft } from "@/lib/gym/routine";
import { cn } from "@/lib/utils";
import type { GymExercise, GymFolder, GymRoutine, RoutineDraft, RoutineExercise } from "@/types/gym";
import { ActionSheet } from "./action-sheet";
import { ExerciseAvatar } from "./chips";
import { ExercisePicker } from "./exercise-picker";
import { SetTable } from "./set-table";
import { useDraft } from "@/hooks/use-draft";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

type Item = RoutineExercise & { _k: number };
let nextKey = 1;
const withKeys = (list: RoutineExercise[]): Item[] => list.map((e) => ({ ...e, _k: nextKey++ }));
const DEFAULT_SETS = () => [
  { weight_kg: null, reps: null },
  { weight_kg: null, reps: null },
  { weight_kg: null, reps: null },
];

/**
 * Ficha: modo ver (padrão) e modo editar (Cancelar/Salvar). `routine` null = ficha nova (já abre editando).
 * `startSlot` recebe o botão "Começar treino" (Etapa 2).
 */
export function RoutineScreen({
  routine,
  folders,
  exercises,
  startEditing,
  defaultFolderId = null,
  startSlot,
}: {
  routine: GymRoutine | null;
  folders: GymFolder[];
  exercises: GymExercise[];
  startEditing: boolean;
  defaultFolderId?: number | null;
  startSlot?: ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(startEditing || routine === null);
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  if (!editing && routine) {
    return <RoutineView routine={routine} folders={folders} byId={byId} onEdit={() => setEditing(true)} startSlot={startSlot} />;
  }
  return (
    <RoutineEditor
      routine={routine}
      folders={folders}
      exercises={exercises}
      byId={byId}
      defaultFolderId={defaultFolderId}
      onDone={() => {
        setEditing(false);
        // tira o ?editar=1 da URL para recarregar no modo ver
        if (startEditing && routine) router.replace(`/academia/fichas/${routine.id}`);
      }}
    />
  );
}

function RoutineView({
  routine,
  folders,
  byId,
  onEdit,
  startSlot,
}: {
  routine: GymRoutine;
  folders: GymFolder[];
  byId: Map<number, GymExercise>;
  onEdit: () => void;
  startSlot?: ReactNode;
}) {
  const folder = folders.find((f) => f.id === routine.folder_id);
  const totalSets = routine.exercises.reduce((s, e) => s + e.sets.length, 0);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        eyebrow={folder ? `Academia, ${folder.name}` : "Academia"}
        title={routine.name}
        status={`${routine.exercises.length === 1 ? "1 exercício" : `${routine.exercises.length} exercícios`}, ${totalSets === 1 ? "1 série" : `${totalSets} séries`}`}
        actions={
          <>
            <HeroAction icon={ArrowLeft} href="/academia">Voltar</HeroAction>
            <HeroAction icon={Edit3} onClick={onEdit} keepLabel>Editar</HeroAction>
          </>
        }
      />
      {startSlot ?? (
        <Link
          href={`/academia/treino?ficha=${routine.id}`}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#0B1220] shadow-lg transition-colors hover:bg-white/90"
        >
          <Play className="h-4 w-4" /> Começar treino
        </Link>
      )}
      {routine.notes && (
        <GlassCard body="padded">
          <p className="whitespace-pre-wrap text-sm text-white/85">{routine.notes}</p>
        </GlassCard>
      )}
      {routine.exercises.length === 0 ? (
        <GlassCard body="none">
          <GlassEmpty icon={<Dumbbell className="h-6 w-6" />} text="Esta ficha ainda não tem exercícios." action={<HeroAction icon={Plus} variant="solid" onClick={onEdit} keepLabel>Adicionar exercícios</HeroAction>} />
        </GlassCard>
      ) : (
        routine.exercises.map((e, i) => {
          const ex = byId.get(e.exercise_id);
          return (
            <GlassCard key={i} body="padded">
              <div className="mb-3 flex items-center gap-3">
                <ExerciseAvatar exercise={ex} />
                <Link href={`/academia/exercicios/${e.exercise_id}`} className="min-w-0 flex-1 truncate font-display text-base font-bold hover:underline">
                  {ex?.name ?? "Exercício removido"}
                </Link>
              </div>
              {e.notes && <p className="mb-3 rounded-xl bg-white/[0.06] px-3 py-2 text-sm text-white/80">{e.notes}</p>}
              <SetTable sets={e.sets} kind={ex?.kind ?? "weight_reps"} />
            </GlassCard>
          );
        })
      )}
    </div>
  );
}

function RoutineEditor({
  routine,
  folders,
  exercises,
  byId,
  defaultFolderId,
  onDone,
}: {
  routine: GymRoutine | null;
  folders: GymFolder[];
  exercises: GymExercise[];
  byId: Map<number, GymExercise>;
  defaultFolderId: number | null;
  onDone: () => void;
}) {
  const desktopFocus = useDesktopAutofocus();
  const router = useRouter();
  const confirm = useConfirm();
  const original = useRef<RoutineDraft>(
    routine ? toDraft(routine) : { name: "", notes: "", folder_id: defaultFolderId, exercises: [] }
  );
  const [name, setName] = useState(original.current.name);
  const [notes, setNotes] = useState(original.current.notes);
  const [folderId, setFolderId] = useState<number | null>(original.current.folder_id);
  const [items, setItems] = useState<Item[]>(() => withKeys(original.current.exercises));
  const [picker, setPicker] = useState<{ mode: "multi" } | { mode: "single"; key: number } | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const draft: RoutineDraft = { name, notes, folder_id: folderId, exercises: items };
  const dirty = routineChanged(original.current, draft);
  const draftName = `ficha:${routine?.id ?? "nova"}`;
  const kept = useDraft(
    draftName,
    routine ? JSON.stringify(toDraft(routine)) : "",
    { name, notes, folderId, exercises: items.map(({ exercise_id, notes: n, sets }) => ({ exercise_id, notes: n, sets })) },
    (d) => {
      if (d.name !== undefined) setName(d.name);
      if (d.notes !== undefined) setNotes(d.notes);
      if (d.folderId !== undefined) setFolderId(d.folderId);
      if (d.exercises) setItems(withKeys(d.exercises));
    }
  );

  // aviso do navegador ao fechar a aba com alterações
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  async function cancel() {
    if (dirty && !(await confirm({ title: "Descartar alterações?", message: "O que você mudou nesta ficha vai ser perdido.", confirmLabel: "Descartar", tone: "danger" }))) return;
    kept.done();
    if (routine) onDone();
    else router.push("/academia");
  }

  async function save() {
    if (!name.trim()) {
      toast.error("Dê um nome à ficha");
      return;
    }
    setSaving(true);
    try {
      const id = await saveRoutine({
        id: routine?.id,
        name,
        notes: notes || null,
        folder_id: folderId,
        exercises: items.map(({ exercise_id, notes: n, sets }) => ({ exercise_id, notes: n || null, sets })),
      });
      kept.done();
      toast.success(routine ? "Ficha salva" : "Ficha criada");
      if (routine) {
        original.current = draft;
        onDone();
      } else router.replace(`/academia/fichas/${id}`);
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar a ficha"));
    } finally {
      setSaving(false);
    }
  }

  function patch(key: number, p: Partial<RoutineExercise>) {
    setItems((list) => list.map((it) => (it._k === key ? { ...it, ...p } : it)));
  }
  function move(key: number, dir: -1 | 1) {
    setItems((list) => {
      const i = list.findIndex((it) => it._k === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  }

  const menuIndex = items.findIndex((it) => it._k === menuFor);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-10">
      {/* barra do modo editar: fica presa no topo ao rolar */}
      <div className="imm-glass-strong sticky top-2 z-30 flex items-center gap-2 rounded-full p-1.5 text-white md:top-4">
        <button type="button" onClick={cancel} className="h-9 rounded-full px-4 text-sm font-medium text-white/85 hover:bg-white/10">
          Cancelar
        </button>
        <p className="min-w-0 flex-1 truncate text-center font-display text-sm font-bold">{routine ? "Editar ficha" : "Nova ficha"}</p>
        <button
          type="button"
          onClick={save}
          disabled={saving || !name.trim() || (routine !== null && !dirty)}
          className="h-9 rounded-full bg-white px-4 text-sm font-semibold text-[#0B1220] hover:bg-white/90 disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>

      <GlassCard body="padded">
        <div className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="routine-name" className="text-sm font-medium text-white/85">Nome da ficha</label>
            <input
              id="routine-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              autoFocus={desktopFocus && !routine}
              placeholder="Ex.: Peito e tríceps"
              className={GLASS_FIELD}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-white/85">Pasta</p>
            <div className="flex flex-wrap gap-2">
              {[...folders.map((f) => ({ id: f.id as number | null, name: f.name })), { id: null, name: "Sem pasta" }].map((f) => (
                <button
                  key={f.id ?? "none"}
                  type="button"
                  onClick={() => setFolderId(f.id)}
                  aria-pressed={folderId === f.id}
                  className={cn(
                    "h-9 rounded-full border px-3.5 text-sm transition-colors",
                    folderId === f.id ? "border-white bg-white font-semibold text-[#0B1220]" : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                  )}
                >
                  {f.name}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="routine-notes" className="text-sm font-medium text-white/85">Observações (opcional)</label>
            <textarea
              id="routine-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Ex.: descanso de 2 min nos compostos"
              className={cn(GLASS_FIELD, "resize-none")}
            />
          </div>
        </div>
      </GlassCard>

      {items.map((it, i) => {
        const ex = byId.get(it.exercise_id);
        return (
          <GlassCard key={it._k} body="padded">
            <div className="mb-3 flex items-center gap-3">
              <span className="w-5 text-center text-sm font-bold text-white/50">{i + 1}</span>
              <ExerciseAvatar exercise={ex} />
              <h2 className="min-w-0 flex-1 truncate font-display text-base font-bold">{ex?.name ?? "Exercício"}</h2>
              <button
                type="button"
                onClick={() => setMenuFor(it._k)}
                aria-label={`Ações de ${ex?.name ?? "exercício"}`}
                className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
            <input
              value={it.notes ?? ""}
              onChange={(e) => patch(it._k, { notes: e.target.value })}
              maxLength={300}
              placeholder="Nota fixa do exercício (aparece em todo treino)"
              aria-label="Nota fixa do exercício"
              className={cn(GLASS_FIELD, "mb-3 py-2 text-[13px]")}
            />
            <SetTable sets={it.sets} kind={ex?.kind ?? "weight_reps"} onChange={(sets) => patch(it._k, { sets })} />
          </GlassCard>
        );
      })}

      <button
        type="button"
        onClick={() => setPicker({ mode: "multi" })}
        disabled={items.length >= 40}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#0B1220] shadow-lg hover:bg-white/90 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" /> Adicionar exercício
      </button>

      {menuFor !== null && menuIndex >= 0 && (
        <ActionSheet
          title={byId.get(items[menuIndex]!.exercise_id)?.name ?? "Exercício"}
          onClose={() => setMenuFor(null)}
          actions={[
            { label: "Trocar exercício", icon: Repeat, onClick: () => setPicker({ mode: "single", key: menuFor }) },
            ...(menuIndex > 0 ? [{ label: "Mover para cima", icon: ArrowUp, onClick: () => move(menuFor, -1) }] : []),
            ...(menuIndex < items.length - 1 ? [{ label: "Mover para baixo", icon: ArrowDown, onClick: () => move(menuFor, 1) }] : []),
            { label: "Remover da ficha", icon: Trash2, danger: true, onClick: () => setItems((l) => l.filter((x) => x._k !== menuFor)) },
          ]}
        />
      )}

      {picker && (
        <ExercisePicker
          exercises={exercises}
          mode={picker.mode}
          onClose={() => setPicker(null)}
          onPick={(ids) => {
            if (picker.mode === "single") patch(picker.key, { exercise_id: ids[0]! });
            else setItems((l) => [...l, ...withKeys(ids.map((exercise_id) => ({ exercise_id, notes: null, sets: DEFAULT_SETS() })))]);
          }}
        />
      )}
    </div>
  );
}
