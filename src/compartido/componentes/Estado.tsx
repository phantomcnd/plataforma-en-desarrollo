import { CheckCheck, Clock, Activity, X } from "lucide-react";
import { cn } from "@/lib/utils";
export function Estado({ valor, label }: { valor: string; label: string }) {
  const aprobada = ["aprobada", "activo", "activa", "aceptada", "normal", "justificado"].includes(
    valor,
  );
  const rechazada = ["rechazada", "rechazado"].includes(valor);
  const pendiente = ["pendiente", "incompleto", "atraso", "sin_ingresar"].includes(valor);
  const Icon = rechazada
    ? X
    : aprobada
      ? CheckCheck
      : pendiente
        ? Clock
        : valor === "aprobada_jefe"
          ? CheckCheck
          : Activity;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded px-2 py-1 text-base font-semibold whitespace-nowrap",
        rechazada
          ? "bg-destructive/10 text-destructive"
          : aprobada
            ? "bg-success/15 text-foreground"
            : pendiente
              ? "bg-warning/20 text-foreground"
              : valor === "aprobada_jefe"
                ? "bg-primary/15 text-foreground"
                : "bg-muted text-muted-foreground",
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
