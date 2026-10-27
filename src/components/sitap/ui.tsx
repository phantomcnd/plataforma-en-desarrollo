import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tonos: Record<string, string> = {
  normal: "bg-success/15 text-success",
  aprobado: "bg-success/15 text-success",
  cumplido: "bg-secondary text-secondary-foreground",
  justificado: "bg-chart-5/15 text-chart-5",
  atraso: "bg-warning/20 text-foreground",
  pendiente: "bg-warning/20 text-foreground",
  aprobado_jefe: "bg-chart-5/15 text-chart-5",
  correccion: "bg-warning/20 text-foreground",
  incompleto: "bg-warning/20 text-foreground",
  ausencia_por_verificar: "bg-accent/15 text-accent",
  rechazado: "bg-accent/15 text-accent",
  cancelado: "bg-muted text-muted-foreground",
  activo: "bg-success/15 text-success",
  inactivo: "bg-muted text-muted-foreground",
};

export function Estado({ valor, label }: { valor: string; label?: string | undefined }) {
  return (
    <span className={cn("inline-flex rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap", tonos[valor] ?? "bg-muted text-muted-foreground")}>
      {label ?? valor}
    </span>
  );
}

export function Encabezado({ titulo, descripcion, children }: { titulo: string; descripcion?: string | undefined; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div>
        <h1 className="text-3xl font-bold uppercase text-primary">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Kpi({ titulo, valor, detalle, acento }: { titulo: string; valor: ReactNode; detalle?: string | undefined; acento?: boolean | undefined }) {
  return (
    <div className={cn("rounded-md border border-border bg-card p-4 border-l-4", acento ? "border-l-accent" : "border-l-primary")}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</p>
      <p className="mt-1 font-display text-3xl font-bold text-foreground">{valor}</p>
      {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
    </div>
  );
}

export function Tabla({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-md border border-border bg-card">{children}</div>;
}

export function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

export const selectCls =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
