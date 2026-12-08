"use client";

import { useId, useState } from "react";
import { formatBRL } from "@/lib/money";

const W = 320;
const H = 130;
const TOP = 8;
const BOT = 112;
const RED = "#f87171";

/**
 * Ritmo do mês (Onda 29): gasto acumulado dia a dia deste mês, a linha do mês anterior e a altura do que entrou.
 * Mouse ou toque mostram o valor do dia.
 */
export function SpendPaceChart({
  pace,
  prevPace,
  totalDays,
  entrou,
}: {
  /** acumulado deste mês até o último dia que conta (hoje, no mês atual) */
  pace: number[];
  /** acumulado do mês anterior inteiro, ou null sem os dados dele */
  prevPace: number[] | null;
  /** dias do mês visualizado */
  totalDays: number;
  entrou: number;
}) {
  const gradId = useId();
  const [hover, setHover] = useState<number | null>(null);

  const days = Math.max(totalDays, prevPace?.length ?? 0, 2);
  const max = Math.max(entrou, ...pace, ...(prevPace ?? []), 1) * 1.05;
  const x = (d: number) => ((d - 1) / (days - 1)) * W;
  const y = (v: number) => BOT - (v / max) * (BOT - TOP);
  const line = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const last = pace.length;
  const ticks = [...new Set([1, 15, totalDays])];

  function onPointer(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const d = Math.round(((e.clientX - r.left) / r.width) * (days - 1)) + 1;
    setHover(Math.min(Math.max(d, 1), days));
  }

  const tipLeft = hover === null ? 0 : Math.min(Math.max((x(hover) / W) * 100, 12), 88);

  return (
    <div className="mt-4">
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full touch-none select-none"
          role="img"
          aria-label="Gasto acumulado do mês, dia a dia, comparado com o mês passado"
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={RED} stopOpacity={0.4} />
              <stop offset="1" stopColor={RED} stopOpacity={0} />
            </linearGradient>
          </defs>
          {entrou > 0 && (
            <line x1={0} x2={W} y1={y(entrou)} y2={y(entrou)} stroke="#34d399" strokeDasharray="2 3" strokeWidth={1.5} />
          )}
          {prevPace && prevPace.length > 0 && (
            <path d={line(prevPace)} fill="none" stroke="rgb(255 255 255 / 0.4)" strokeDasharray="4 4" strokeWidth={1.5} />
          )}
          {last > 0 && (
            <>
              <path d={`${line(pace)} L${x(last).toFixed(1)} ${BOT} L0 ${BOT}Z`} fill={`url(#${gradId})`} />
              <path d={line(pace)} fill="none" stroke={RED} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={x(last)} cy={y(pace[last - 1])} r={4} fill={RED} />
            </>
          )}
          {ticks.map((d) => (
            <text
              key={d}
              x={x(d)}
              y={126}
              fontSize={8}
              fill="rgb(255 255 255 / 0.45)"
              textAnchor={d === 1 ? "start" : d === totalDays ? "end" : "middle"}
            >
              {d}
            </text>
          ))}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={TOP} y2={BOT} stroke="rgb(255 255 255 / 0.3)" />}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-xl border border-white/15 bg-[#0c101a]/90 px-2.5 py-1.5 text-[11px] leading-snug text-white"
            style={{ left: `${tipLeft}%` }}
          >
            <p className="font-semibold">Dia {hover}</p>
            {hover <= last && <p className="tabular-nums">Este mês: {formatBRL(pace[hover - 1])}</p>}
            {prevPace && hover <= prevPace.length && <p className="tabular-nums text-white/70">Mês passado: {formatBRL(prevPace[hover - 1])}</p>}
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/65">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 border-t-2 border-red-400" />Saiu neste mês</span>
        {prevPace && prevPace.length > 0 && (
          <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 border-t-2 border-dashed border-white/45" />Mês passado</span>
        )}
        {entrou > 0 && (
          <span className="inline-flex items-center gap-1.5"><span className="inline-block w-3.5 border-t-2 border-dotted border-emerald-400" />Entrou</span>
        )}
      </div>
    </div>
  );
}
