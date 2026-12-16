"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { ClipboardList, Copy, Dumbbell, Edit3, Folder, FolderInput, FolderPlus, History, Library, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DndContext, closestCenter, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { PageHero, HeroAction, StatStrip, StatCard, GlassCard, GlassEmpty, useConfirm } from "@/components/immersive";
import { BackgroundButton } from "@/components/appearance/background-button";
import { Reveal } from "@/components/effects/reveal";
import { deleteFolder, deleteRoutine, duplicateRoutineAction, reorderFolders, reorderRoutines } from "@/lib/actions/gym";
import { groupRoutines, routineSummary } from "@/lib/gym/routine";
import type { GymExercise, GymFolder, GymRoutine } from "@/types/gym";
import { ActionSheet, type SheetAction } from "./action-sheet";
import { FolderSection } from "./folder-section";
import { FolderSheet } from "./folder-sheet";
import { MoveRoutineSheet } from "./move-routine-sheet";
import { RoutineCard } from "./routine-card";
import { ChooseRoutineSheet } from "./choose-routine-sheet";

const COLLAPSED_KEY = "gym-folder-collapsed";
const folderKey = (id: number | null) => (id === null ? "none" : String(id));

type Menu = { kind: "routine"; routine: GymRoutine } | { kind: "folder"; folder: GymFolder } | null;

export function GymHome({
  folders: initialFolders,
  routines: initialRoutines,
  exercises,
}: {
  folders: GymFolder[];
  routines: GymRoutine[];
  exercises: GymExercise[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [choosing, setChoosing] = useState(false);

  // ação rápida "Iniciar treino" (/academia?iniciar=1) abre "Escolher ficha"
  useEffect(() => {
    if (params.get("iniciar") === "1") {
      setChoosing(true);
      router.replace("/academia");
    }
  }, [params, router]);
  const confirm = useConfirm();
  const [folders, setFolders] = useState(initialFolders);
  const [routines, setRoutines] = useState(initialRoutines);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<Menu>(null);
  const [folderSheet, setFolderSheet] = useState<{ editing: GymFolder | null } | null>(null);
  const [moving, setMoving] = useState<GymRoutine | null>(null);

  useEffect(() => setFolders(initialFolders), [initialFolders]);
  useEffect(() => setRoutines(initialRoutines), [initialRoutines]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(COLLAPSED_KEY);
      if (raw) setCollapsed(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* preferência visual, pode faltar */
    }
  }, []);

  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const groups = useMemo(() => groupRoutines(routines, folders), [routines, folders]);
  const myExercises = exercises.filter((e) => e.user_id !== null && !e.archived).length;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } })
  );

  function toggle(id: number | null) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      const k = folderKey(id);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
      } catch {
        /* ignora */
      }
      return next;
    });
  }

  function onFolderDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = groups.filter((g) => g.folder).map((g) => `folder-${g.folder!.id}`);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const ordered = arrayMove(groups.filter((g) => g.folder).map((g) => g.folder!), from, to);
    const prev = folders;
    setFolders(ordered.map((f, i) => ({ ...f, position: i })));
    reorderFolders(ordered.map((f) => f.id)).catch((err) => {
      setFolders(prev);
      toast.error(err instanceof Error ? err.message : "Erro ao reordenar as pastas");
    });
  }

  function onRoutineDragEnd(list: GymRoutine[], e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = list.findIndex((r) => r.id === active.id);
    const to = list.findIndex((r) => r.id === over.id);
    if (from < 0 || to < 0) return;
    const ordered = arrayMove(list, from, to);
    const pos = new Map(ordered.map((r, i) => [r.id, i]));
    const prev = routines;
    setRoutines(routines.map((r) => (pos.has(r.id) ? { ...r, position: pos.get(r.id)! } : r)));
    reorderRoutines(ordered.map((r) => r.id)).catch((err) => {
      setRoutines(prev);
      toast.error(err instanceof Error ? err.message : "Erro ao reordenar as fichas");
    });
  }

  async function removeRoutine(r: GymRoutine) {
    if (!(await confirm({ title: `Excluir a ficha "${r.name}"?`, message: "Os treinos já feitos com ela continuam no histórico.", confirmLabel: "Excluir", tone: "danger" }))) return;
    const prev = routines;
    setRoutines(routines.filter((x) => x.id !== r.id));
    try {
      await deleteRoutine(r.id);
      toast.success("Ficha excluída");
    } catch (err) {
      setRoutines(prev);
      toast.error(err instanceof Error ? err.message : "Erro ao excluir a ficha");
    }
  }

  async function duplicate(r: GymRoutine) {
    try {
      await duplicateRoutineAction(r.id);
      toast.success("Ficha duplicada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao duplicar a ficha");
    }
  }

  async function removeFolder(f: GymFolder) {
    const count = routines.filter((r) => r.folder_id === f.id).length;
    const message = count > 0 ? `As ${count === 1 ? "1 ficha vai" : `${count} fichas vão`} para "Sem pasta".` : undefined;
    if (!(await confirm({ title: `Excluir a pasta "${f.name}"?`, message, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteFolder(f.id);
      toast.success("Pasta excluída");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir a pasta");
    }
  }

  const menuActions: SheetAction[] =
    menu?.kind === "routine"
      ? [
          { label: "Editar ficha", icon: Edit3, onClick: () => router.push(`/academia/fichas/${menu.routine.id}?editar=1`) },
          { label: "Duplicar", icon: Copy, onClick: () => duplicate(menu.routine) },
          { label: "Mover para pasta", icon: FolderInput, onClick: () => setMoving(menu.routine) },
          { label: "Excluir ficha", icon: Trash2, danger: true, onClick: () => removeRoutine(menu.routine) },
        ]
      : menu?.kind === "folder"
        ? [
            { label: "Renomear pasta", icon: Edit3, onClick: () => setFolderSheet({ editing: menu.folder }) },
            { label: "Nova ficha nesta pasta", icon: Plus, onClick: () => router.push(`/academia/fichas/nova?pasta=${menu.folder.id}`) },
            { label: "Excluir pasta", icon: Trash2, danger: true, onClick: () => removeFolder(menu.folder) },
          ]
        : [];

  const folderSortIds = groups.filter((g) => g.folder).map((g) => `folder-${g.folder!.id}`);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        title="Academia"
        status={
          routines.length === 0
            ? "Monte sua primeira ficha"
            : `${routines.length === 1 ? "1 ficha" : `${routines.length} fichas`}${folders.length > 0 ? ` em ${folders.length === 1 ? "1 pasta" : `${folders.length} pastas`}` : ""}`
        }
        actions={
          <>
            <HeroAction icon={History} href="/academia/historico">
              Histórico
            </HeroAction>
            <HeroAction icon={FolderPlus} onClick={() => setFolderSheet({ editing: null })}>
              Nova pasta
            </HeroAction>
            <BackgroundButton />
            <HeroAction icon={Plus} variant="solid" href="/academia/fichas/nova">
              Nova ficha
            </HeroAction>
          </>
        }
      />

      <Reveal>
        <StatStrip cols={3}>
          <StatCard icon={ClipboardList} label="Fichas" value={routines.length} />
          <StatCard icon={Folder} label="Pastas" value={folders.length} />
          <StatCard icon={Library} label="Meus exercícios" value={myExercises} href="/academia/exercicios" hint="Ver biblioteca" />
        </StatStrip>
      </Reveal>

      <Link
        href="/academia/treino?livre=1"
        className="imm-glass flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white transition-colors hover:bg-white/15"
      >
        <Play className="h-4 w-4" /> Iniciar treino vazio
      </Link>

      {routines.length === 0 && folders.length === 0 ? (
        <GlassCard title="Fichas" body="none">
          <GlassEmpty
            lottie="/lottie/empty-gym.lottie"
            text="Nenhuma ficha ainda. Crie uma ficha com os exercícios do seu treino."
            action={
              <HeroAction icon={Dumbbell} variant="solid" href="/academia/fichas/nova" keepLabel>
                Criar ficha
              </HeroAction>
            }
          />
        </GlassCard>
      ) : (
        <DndContext id="gym-folders-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onFolderDragEnd}>
          <SortableContext items={folderSortIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-4">
              {groups.map((g) => {
                const key = folderKey(g.folder?.id ?? null);
                return (
                  <FolderSection
                    key={key}
                    sortableId={g.folder ? `folder-${g.folder.id}` : null}
                    title={g.folder?.name ?? "Sem pasta"}
                    count={g.routines.length}
                    collapsed={collapsed.has(key)}
                    onToggle={() => toggle(g.folder?.id ?? null)}
                    onMenu={g.folder ? () => setMenu({ kind: "folder", folder: g.folder! }) : undefined}
                  >
                    {g.routines.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-white/55">Pasta vazia. Use o menu da ficha para mover para cá.</p>
                    ) : (
                      <DndContext
                        id={`gym-routines-${key}`}
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={(e) => onRoutineDragEnd(g.routines, e)}
                      >
                        <SortableContext items={g.routines.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                          {g.routines.map((r) => (
                            <RoutineCard
                              key={r.id}
                              id={r.id}
                              name={r.name}
                              summary={routineSummary(r, byId)}
                              count={r.exercises.length}
                              onOpen={() => router.push(`/academia/fichas/${r.id}`)}
                              onMenu={() => setMenu({ kind: "routine", routine: r })}
                              footer={
                                <Link
                                  href={`/academia/treino?ficha=${r.id}`}
                                  className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#0B1220] transition-colors hover:bg-white/90"
                                >
                                  <Play className="h-4 w-4" /> Começar
                                </Link>
                              }
                            />
                          ))}
                        </SortableContext>
                      </DndContext>
                    )}
                  </FolderSection>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {menu && (
        <ActionSheet
          title={menu.kind === "routine" ? menu.routine.name : menu.folder.name}
          actions={menuActions}
          onClose={() => setMenu(null)}
        />
      )}
      {folderSheet && <FolderSheet editing={folderSheet.editing} onClose={() => setFolderSheet(null)} />}
      {choosing && <ChooseRoutineSheet routines={routines} folders={folders} onClose={() => setChoosing(false)} />}
      {moving && <MoveRoutineSheet routine={moving} folders={folders} onClose={() => setMoving(null)} />}
    </div>
  );
}
