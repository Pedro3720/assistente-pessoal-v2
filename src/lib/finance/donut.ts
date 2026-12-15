export type DonutArc = { length: number; startDeg: number };

/**
 * Fatias do anel em `stroke-dasharray`: comprimento visível do traço e rotação SVG de início (-90 é o topo,
 * sentido horário). As duas pontas redondas somam a largura do traço, então o comprimento já as desconta; fatia
 * menor que as pontas vira um ponto. Uma fatia só fecha o anel, sem respiro.
 */
export function donutArcs(shares: number[], opts: { radius: number; width: number; gapDeg: number }): DonutArc[] {
  const C = 2 * Math.PI * opts.radius;
  if (shares.length === 1) return [{ length: C, startDeg: -90 }];
  const capDeg = (opts.width / C) * 360;
  let a = -90;
  return shares.map((share) => {
    const sweep = share * 360;
    const visible = Math.max(sweep - opts.gapDeg - capDeg, 0);
    const arc = { length: Math.max((visible / 360) * C, 0.01), startDeg: a + opts.gapDeg / 2 + capDeg / 2 };
    a += sweep;
    return arc;
  });
}

/** Quanto das receitas do mês já saiu, em % arredondado. Null sem receita. */
export function incomeShare(expense: number, income: number): { pct: number; over: boolean } | null {
  if (!(income > 0)) return null;
  const pct = Math.round((expense / income) * 100);
  return { pct, over: pct > 100 };
}
