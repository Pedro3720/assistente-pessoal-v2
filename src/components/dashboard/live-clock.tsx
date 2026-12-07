"use client";

import { useEffect, useState } from "react";
import { formatSPClock } from "@/lib/clock";

export function LiveClock({ initial, className }: { initial: string; className?: string }) {
  const [time, setTime] = useState(initial);
  useEffect(() => {
    const tick = () => setTime(formatSPClock());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <time suppressHydrationWarning className={className}>
      {time}
    </time>
  );
}
