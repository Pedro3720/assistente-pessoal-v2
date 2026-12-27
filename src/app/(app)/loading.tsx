/** Aparece na hora ao trocar de tela, enquanto os dados chegam: o toque responde sempre. */
export default function Loading() {
  return (
    <div role="status" aria-label="Carregando" className="mx-auto w-full max-w-5xl animate-pulse space-y-5">
      <div className="h-12 w-52 rounded-2xl bg-white/12 md:h-[4.5rem] md:w-80" />
      <div className="h-6 w-40 rounded-full bg-white/10" />
      <div className="grid grid-cols-2 gap-3">
        <div className="imm-glass h-24 rounded-3xl" />
        <div className="imm-glass h-24 rounded-3xl" />
      </div>
      <div className="imm-glass h-72 rounded-3xl" />
    </div>
  );
}
