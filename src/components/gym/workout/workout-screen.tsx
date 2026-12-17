"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Check, ChevronDown, Dumbbell, Plus, Repeat, Timer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassEmpty, GlassSheet, GLASS_FIELD, HeroAction, SheetFooter, useConfirm } from "@/components/immersive";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { saveRoutine, saveWorkout } from "@/lib/actions/gym";
import { applyKey, type PadKey } from "@/lib/gym/keypad";
import { adjustRest, formatClock, restRemaining } from "@/lib/gym/rest-timer";
import { clearActive, pushPending } from "@/lib/gym/storage";
import {
  addExercises,
  addSet,
  differsFromRoutine,
  editNote,
  editSet,
  moveExercise,
  removeExercise,
  removeSet,
  replaceExercise,
  routineFromWorkout,
  setHint,
  startWorkout,
  summary,
  toPayload,
  toggleDone,
} from "@/lib/gym/workout-state";
import { cn } from "@/lib/utils";
import type { ActiveWorkout, GymExercise, GymRoutine } from "@/types/gym";
import type { WorkoutContext } from "@/lib/data/gym";
import { ActionSheet } from "../action-sheet";
import { ExercisePicker } from "../exercise-picker";
import { RecentExercises } from "../recent-exercises";
import { FinishSheet, formatVolume } from "./finish-sheet";
import { Keypad } from "./keypad";
import { RestSettingsSheet } from "./rest-settings-sheet";
import { useActiveWorkout, useBeep, useNow, useWakeLock } from "./use-workout";
import { WorkoutExerciseCard, type FieldRef } from "./workout-exercise-card";

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16)
  );
}

const isNetworkError = (e: unknown) =>
  (typeof navigator !== "undefined" && !navigator.onLine) ||
  (e instanceof Error && /fetch|network|failed to|load failed|connection/i.test(e.message));

export function WorkoutScreen({
  userId,
  context,
  routines,
}: {
  userId: string;
  context: WorkoutContext;
  /** todas as fichas; ?ficha=ID escolhe a que começa, ?livre=1 começa vazio */
  routines: GymRoutine[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const fichaId = Number(params.get("ficha"));
  const startRoutine = useMemo(() => routines.find((r) => r.id === fichaId) ?? null, [routines, fichaId]);
  const startFree = params.get("livre") === "1";
  const confirm = useConfirm();
  const isMobile = useIsMobile() === true;
  const { workout, update, replace } = useActiveWorkout(userId);
  const [finishing, setFinishing] = useState(false); // depois de salvar: não mostra "nenhum treino"
  const startHandled = useRef(false);

  const byId = useMemo(() => new Map(context.exercises.map((e) => [e.id, e])), [context.exercises]);
  const kinds = useMemo(() => new Map(context.exercises.map((e) => [e.id, e.kind])), [context.exercises]);

  // começar pela ficha ou livre (uma vez), perguntando se já houver outro treino
  useEffect(() => {
    if (workout === undefined || startHandled.current) return;
    if (!startRoutine && !startFree) return;
    startHandled.current = true;
    const begin = () =>
      replace(
        startWorkout({
          routine: startRoutine,
          kinds,
          history: context.history,
          rest_seconds: context.restSeconds,
          user_id: userId,
          client_id: uuid(),
          now: new Date().toISOString(),
        })
      );
    (async () => {
      if (!workout) begin();
      else if (startRoutine && workout.routine_id === startRoutine.id) {
        /* já é este treino: continua */
      } else if (
        await confirm({
          title: "Descartar o treino em andamento?",
          message: `Você está no treino "${workout.title}". Para começar outro, ele é descartado.`,
          confirmLabel: "Descartar e começar",
          tone: "danger",
        })
      ) {
        begin();
      }
      router.replace("/academia/treino");
    })();
  }, [workout, startRoutine, startFree, kinds, context, userId, replace, confirm, router]);

  if (workout === undefined || finishing || (!startHandled.current && (startRoutine || startFree) && !workout)) {
    return <p className="py-20 text-center text-sm text-white/60">Carregando treino...</p>;
  }
  if (!workout) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <GlassCard body="none">
          <GlassEmpty
            icon={<Dumbbell className="h-6 w-6" />}
            text="Nenhum treino em andamento."
            action={<HeroAction icon={Dumbbell} variant="solid" href="/academia" keepLabel>Ir para a Academia</HeroAction>}
          />
        </GlassCard>
      </div>
    );
  }
  return (
    <ActiveWorkoutView
      workout={workout}
      update={update}
      byId={byId}
      kinds={kinds}
      context={context}
      isMobile={isMobile}
      onDiscard={async () => {
        if (!(await confirm({ title: "Descartar este treino?", message: "Nada deste treino é salvo e ele não entra no histórico.", confirmLabel: "Descartar", tone: "danger" }))) return;
        setFinishing(true);
        clearActive(userId);
        router.push("/academia");
      }}
      onFinished={(path) => {
        setFinishing(true);
        clearActive(userId);
        router.push(path);
      }}
      userId={userId}
    />
  );
}

function ActiveWorkoutView({
  workout: w,
  update,
  byId,
  kinds,
  context,
  isMobile,
  onDiscard,
  onFinished,
  userId,
}: {
  workout: ActiveWorkout;
  update: (fn: (w: ActiveWorkout) => ActiveWorkout) => void;
  byId: Map<number, GymExercise>;
  kinds: Map<number, GymExercise["kind"]>;
  context: WorkoutContext;
  isMobile: boolean;
  onDiscard: () => void;
  onFinished: (path: string) => void;
  userId: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const now = useNow();
  const { unlock, beep } = useBeep();
  useWakeLock();

  const [field, setField] = useState<FieldRef | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [picker, setPicker] = useState<{ mode: "multi" } | { mode: "single"; key: number } | null>(null);
  const [restOpen, setRestOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asRoutine, setAsRoutine] = useState<{ id: number } | null>(null);

  const elapsed = Math.max(0, (now - new Date(w.started_at).getTime()) / 1000);
  const sum = summary(w);
  const remaining = w.rest_end ? restRemaining(w.rest_end, now) : 0;

  // fim do descanso: bipe e vibração (só se acabou agora, não ao reabrir muito depois)
  useEffect(() => {
    if (!w.rest_end || remaining > 0) return;
    if (now - w.rest_end < 4000) beep();
    update((x) => ({ ...x, rest_end: null }));
  }, [remaining, w.rest_end, now, beep, update]);

  // lista dos campos na ordem do → (kg → reps → kg da próxima série)
  const fields = useMemo(() => {
    const list: FieldRef[] = [];
    for (const e of w.exercises) {
      e.sets.forEach((_, i) => {
        if (e.kind === "weight_reps") list.push({ key: e.key, i, field: "weight" });
        list.push({ key: e.key, i, field: "reps" });
      });
    }
    return list;
  }, [w.exercises]);

  function toggle(key: number, i: number) {
    unlock();
    const r = toggleDone(w, key, i);
    if (r.error) {
      toast.error(r.error);
      return;
    }
    const nowDone = r.state.exercises.find((e) => e.key === key)?.sets[i]?.done;
    update(() =>
      nowDone ? { ...r.state, rest_end: Date.now() + r.state.rest_seconds * 1000, rest_total: r.state.rest_seconds } : r.state
    );
    if (r.record) {
      const name = byId.get(r.state.exercises.find((e) => e.key === key)!.exercise_id)?.name ?? "exercício";
      toast.success(`🏆 Recorde de ${r.record.weight ? "carga" : "repetições"} em ${name}`);
    }
  }

  function padKey(k: PadKey) {
    if (!field) return;
    const e = w.exercises.find((x) => x.key === field.key);
    const s = e?.sets[field.i];
    if (!e || !s) return;
    const hint = setHint(w, e, field.i);
    const text = field.field === "weight" ? s.weight : s.reps;
    const next = applyKey(text, k, {
      decimals: field.field === "weight",
      fallback: field.field === "weight" ? hint.weight_kg : hint.reps,
    });
    update((x) => editSet(x, field.key, field.i, { [field.field]: next }));
  }

  function nextField() {
    if (!field) return;
    const idx = fields.findIndex((f) => f.key === field.key && f.i === field.i && f.field === field.field);
    setField(fields[idx + 1] ?? null);
  }

  async function removeSetAt(key: number, i: number) {
    const s = w.exercises.find((e) => e.key === key)?.sets[i];
    if (s?.done && !(await confirm({ title: `Remover a série ${i + 1}?`, message: "Ela já está marcada.", confirmLabel: "Remover", tone: "danger" }))) return;
    setField(null);
    update((x) => removeSet(x, key, i));
  }

  async function save(f: { title: string; notes: string; started_at: string; ended_at: string }) {
    const payload = toPayload(w, f);
    if (payload.exercises.length === 0) {
      toast.error("Marque pelo menos uma série");
      return;
    }
    setSaving(true);
    let id: number;
    try {
      id = await saveWorkout(payload);
    } catch (e) {
      setSaving(false);
      if (isNetworkError(e)) {
        pushPending(userId, payload);
        toast.message("Sem internet: o treino fica guardado e vai ser enviado quando a conexão voltar.");
        onFinished("/academia/treino/concluido?pendente=1");
      } else {
        toast.error(e instanceof Error ? e.message : "Erro ao salvar o treino");
      }
      return;
    }
    setFinishOpen(false);
    // ficha: oferecer atualizar com o que foi feito; livre: oferecer salvar como ficha
    if (w.routine_id && w.routine && differsFromRoutine(w)) {
      const ok = await confirm({
        title: "Atualizar a ficha com este treino?",
        message: `"${w.routine.name}" passa a ter os exercícios, as séries e as cargas de hoje.`,
        confirmLabel: "Atualizar ficha",
      });
      if (ok) {
        try {
          await saveRoutine(routineFromWorkout(w, w.routine.name));
          toast.success("Ficha atualizada");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Não deu para atualizar a ficha");
        }
      }
      onFinished(`/academia/treino/concluido?id=${id}`);
    } else if (!w.routine_id) {
      setSaving(false);
      setAsRoutine({ id });
    } else {
      onFinished(`/academia/treino/concluido?id=${id}`);
    }
  }

  const activeEx = field ? w.exercises.find((e) => e.key === field.key) : undefined;
  const menuIndex = w.exercises.findIndex((e) => e.key === menuFor);
  const keypadOpen = isMobile && field !== null && activeEx !== undefined;
  const restRunning = w.rest_end !== null && remaining > 0;
  // Sobra no fim para o teclado numérico não cobrir a última série. Depois que o teclado abre ela fica:
  // encolher 300 px de uma vez, com a tela rolada até o fim, desalinha as barras fixas no iPhone.
  const [roomForKeypad, setRoomForKeypad] = useState(false);
  useEffect(() => {
    if (keypadOpen) setRoomForKeypad(true);
  }, [keypadOpen]);

  return (
    <div className={cn("mx-auto w-full max-w-3xl space-y-4", keypadOpen || roomForKeypad ? "pb-80" : "pb-24")}>
      {/* topo fixo */}
      <div className="imm-glass-strong sticky top-2 z-30 flex items-center gap-1.5 rounded-full p-1.5 text-white md:top-4">
        <button
          type="button"
          onClick={() => router.push("/academia")}
          aria-label="Recolher o treino"
          title="Recolher (o treino continua)"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center leading-tight">
          <p className="truncate text-sm font-bold">{w.title}</p>
          <p className="text-xs tabular-nums text-white/70">{formatClock(elapsed)}</p>
        </div>
        <button
          type="button"
          onClick={() => setRestOpen(true)}
          aria-label="Ajustar descanso"
          title="Ajustar descanso"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10"
        >
          <Timer className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setField(null);
            setFinishOpen(true);
          }}
          className="h-9 shrink-0 rounded-full bg-emerald-500 px-4 text-sm font-semibold text-white hover:bg-emerald-400"
        >
          Concluir
        </button>
      </div>

      {/* números */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Duração", value: formatClock(elapsed) },
          { label: "Volume", value: formatVolume(sum.volume) },
          { label: "Séries", value: String(sum.sets) },
        ].map((it) => (
          <div key={it.label} className="imm-glass rounded-2xl px-3 py-2.5 text-white">
            <p className="text-[11px] font-medium uppercase tracking-wider text-white/55">{it.label}</p>
            <p className="mt-0.5 truncate font-display text-lg font-bold tabular-nums">{it.value}</p>
          </div>
        ))}
      </div>

      {w.exercises.length === 0 && (
        <GlassCard body="none">
          <GlassEmpty icon={<Dumbbell className="h-6 w-6" />} text="Adicione os exercícios que vai fazer hoje." />
        </GlassCard>
      )}

      {w.exercises.map((e, idx) => (
        <WorkoutExerciseCard
          key={e.key}
          workout={w}
          ex={e}
          info={byId.get(e.exercise_id)}
          index={idx}
          mobile={isMobile}
          active={field}
          onFocusField={setField}
          onEdit={(i, f, value) => update((x) => editSet(x, e.key, i, { [f]: value }))}
          onToggle={(i) => toggle(e.key, i)}
          onAddSet={() => update((x) => addSet(x, e.key))}
          onRemoveSet={(i) => removeSetAt(e.key, i)}
          onNote={(note) => update((x) => editNote(x, e.key, note))}
          onMenu={() => setMenuFor(e.key)}
        />
      ))}

      <button
        type="button"
        onClick={() => {
          setField(null);
          setPicker({ mode: "multi" });
        }}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#0B1220] shadow-lg hover:bg-white/90"
      >
        <Plus className="h-4 w-4" /> Adicionar exercício
      </button>
      {/* fim do treino: concluir sem subir a tela; descartar não salva nada nem vai para o histórico */}
      <button
        type="button"
        onClick={() => {
          setField(null);
          setFinishOpen(true);
        }}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-semibold text-white shadow-lg hover:bg-emerald-400"
      >
        <Check className="h-4 w-4" /> Concluir treino
      </button>
      <button
        type="button"
        onClick={() => {
          setField(null);
          onDiscard();
        }}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-red-300 hover:bg-red-500/10"
      >
        <Trash2 className="h-4 w-4" /> Descartar treino
      </button>

      {/* base fixa: descanso e teclado */}
      {(restRunning || keypadOpen) && (
        <div
          // Onda 39: o descanso some com o teclado do sistema; o teclado numérico próprio não conta.
          data-hide-on-keyboard={keypadOpen ? undefined : ""}
          data-anchor-bottom=""
          className={cn(
            "fixed inset-x-0 z-50 mx-auto w-full max-w-3xl px-3 md:px-6",
            keypadOpen ? "bottom-0 px-0 md:px-0" : "bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] md:bottom-6"
          )}
        >
          <div className={cn("imm-glass-strong overflow-hidden text-white shadow-2xl", keypadOpen ? "rounded-t-3xl pb-[env(safe-area-inset-bottom)]" : "rounded-3xl")}>
            {restRunning && w.rest_end && (
              <div className="relative">
                <div
                  className="absolute inset-y-0 left-0 bg-sky-400/20 transition-[width] duration-1000 ease-linear"
                  style={{ width: `${Math.min(100, (remaining / Math.max(1, w.rest_total)) * 100)}%` }}
                  aria-hidden
                />
                <div className="relative flex items-center gap-2 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => update((x) => (x.rest_end ? { ...x, rest_end: adjustRest(x.rest_end, Date.now(), -15) } : x))}
                    className="h-9 rounded-full bg-white/10 px-3 text-sm font-semibold hover:bg-white/20"
                  >
                    -15
                  </button>
                  <p className="flex-1 text-center font-display text-xl font-bold tabular-nums" aria-live="polite">
                    {formatClock(remaining)}
                  </p>
                  <button
                    type="button"
                    onClick={() => update((x) => (x.rest_end ? { ...x, rest_end: adjustRest(x.rest_end, Date.now(), 15), rest_total: x.rest_total + 15 } : x))}
                    className="h-9 rounded-full bg-white/10 px-3 text-sm font-semibold hover:bg-white/20"
                  >
                    +15
                  </button>
                  <button
                    type="button"
                    onClick={() => update((x) => ({ ...x, rest_end: null }))}
                    className="h-9 rounded-full bg-white px-3.5 text-sm font-semibold text-[#0B1220] hover:bg-white/90"
                  >
                    Pular
                  </button>
                </div>
              </div>
            )}
            {keypadOpen && field && activeEx && (
              <Keypad
                decimals={field.field === "weight"}
                onKey={padKey}
                onNext={nextField}
                onDone={() => {
                  if (!activeEx.sets[field.i]?.done) toggle(field.key, field.i);
                  setField(null);
                }}
                onClose={() => setField(null)}
              />
            )}
          </div>
        </div>
      )}

      {menuFor !== null && menuIndex >= 0 && (
        <ActionSheet
          title={byId.get(w.exercises[menuIndex]!.exercise_id)?.name ?? "Exercício"}
          onClose={() => setMenuFor(null)}
          actions={[
            { label: "Trocar exercício", icon: Repeat, onClick: () => setPicker({ mode: "single", key: menuFor }) },
            ...(menuIndex > 0 ? [{ label: "Mover para cima", icon: ArrowUp, onClick: () => update((x) => moveExercise(x, menuFor, -1)) }] : []),
            ...(menuIndex < w.exercises.length - 1 ? [{ label: "Mover para baixo", icon: ArrowDown, onClick: () => update((x) => moveExercise(x, menuFor, 1)) }] : []),
            {
              label: "Remover exercício",
              icon: Trash2,
              danger: true,
              onClick: async () => {
                const hasDone = w.exercises[menuIndex]!.sets.some((s) => s.done);
                if (hasDone && !(await confirm({ title: "Remover este exercício?", message: "As séries marcadas dele vão ser perdidas.", confirmLabel: "Remover", tone: "danger" }))) return;
                setField(null);
                update((x) => removeExercise(x, menuFor));
              },
            },
          ]}
        />
      )}

      {picker && (
        <ExercisePicker
          exercises={context.exercises}
          mode={picker.mode}
          onClose={() => setPicker(null)}
          top={(visible, row) => <RecentExercises ids={context.recentIds} visible={visible} row={row} />}
          onPick={(ids) => {
            if (picker.mode === "single") update((x) => replaceExercise(x, picker.key, ids[0]!, kinds));
            else update((x) => addExercises(x, ids, kinds));
          }}
        />
      )}

      {restOpen && (
        <RestSettingsSheet
          value={w.rest_seconds}
          onChange={(s) => update((x) => ({ ...x, rest_seconds: s }))}
          onClose={() => setRestOpen(false)}
        />
      )}
      {finishOpen && (
        <FinishSheet
          workout={w}
          saving={saving}
          onSave={save}
          onDiscard={() => {
            setFinishOpen(false);
            onDiscard();
          }}
          onClose={() => setFinishOpen(false)}
        />
      )}
      {asRoutine && <SaveAsRoutineSheet workout={w} onDone={() => onFinished(`/academia/treino/concluido?id=${asRoutine.id}`)} />}
    </div>
  );
}

/** Depois de salvar um treino livre: "Salvar como ficha nova?" */
function SaveAsRoutineSheet({ workout, onDone }: { workout: ActiveWorkout; onDone: () => void }) {
  const [name, setName] = useState(workout.title === "Treino livre" ? "" : workout.title);
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      await saveRoutine(routineFromWorkout(workout, name));
      toast.success("Ficha criada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para criar a ficha");
    }
    onDone();
  }
  return (
    <GlassSheet
      title="Salvar como ficha nova?"
      onClose={onDone}
      footer={
        <SheetFooter
          secondary={{ label: "Agora não" }}
          primary={{ label: saving ? "Salvando..." : "Criar ficha", disabled: saving || !name.trim(), onClick: save }}
        />
      }
    >
      <p className="mb-3 text-sm text-white/75">Treino salvo. Quer guardar estes exercícios e séries como uma ficha para repetir?</p>
      <label htmlFor="as-routine-name" className="text-sm font-medium text-white/85">Nome da ficha</label>
      <input
        id="as-routine-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={80}
        placeholder="Ex.: Pernas"
        className={cn(GLASS_FIELD, "mt-1")}
      />
    </GlassSheet>
  );
}
