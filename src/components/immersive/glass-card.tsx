import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TITLE = "text-base font-bold tracking-tight text-white";

/** Card de vidro do Dashboard. body: "list" (linhas), "padded" (conteúdo livre) ou "none". */
export function GlassCard({
  title,
  headerRight,
  body = "padded",
  className,
  children,
}: {
  title?: ReactNode;
  headerRight?: ReactNode;
  body?: "list" | "padded" | "none";
  className?: string;
  children: ReactNode;
}) {
  const hasHeader = Boolean(title || headerRight);
  const bodyCls =
    body === "list"
      ? cn("space-y-1 px-3 pb-3", !hasHeader && "pt-3")
      : body === "padded"
        ? cn("px-5 pb-5", hasHeader ? "pt-2" : "pt-5")
        : "";
  return (
    <div className={cn("imm-glass overflow-hidden rounded-3xl text-white", className)}>
      {hasHeader && (
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
          {title && (
            <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>
              {title}
            </h2>
          )}
          {headerRight}
        </div>
      )}
      <div className={bodyCls}>{children}</div>
    </div>
  );
}

export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
      {children} <ArrowRight className="h-3 w-3" />
    </Link>
  );
}
