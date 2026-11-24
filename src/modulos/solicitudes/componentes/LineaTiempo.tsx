import { Check, Clock, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { textos } from "@/compartido/textos/textos";
import type { Paso, EstadoPaso as Estado } from "@/compartido/utilidades/pasosSolicitud";

const ICONO: Record<Estado, LucideIcon | null> = {
  hecho: Check,
  rechazado: X,
  pendiente: Clock,
  por_venir: null,
};
const PUNTO: Record<Estado, string> = {
  hecho: "bg-success text-white border-success",
  rechazado: "bg-destructive text-destructive-foreground border-destructive",
  pendiente: "bg-warning/25 text-foreground border-warning",
  por_venir: "bg-background text-muted-foreground border-border",
};
const ROTULO: Record<Estado, string> = {
  hecho: textos.detalle.estadoHecho,
  rechazado: textos.detalle.estadoRechazado,
  pendiente: textos.detalle.estadoPendiente,
  por_venir: textos.detalle.estadoPorVenir,
};

export function LineaTiempo({ pasos }: { pasos: Paso[] }) {
  return (
    <ol className="space-y-0">
      {pasos.map((p, i) => {
        const Icono = ICONO[p.estado];
        const ultimo = i === pasos.length - 1;
        return (
          <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
            {!ultimo && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-8 bottom-0 left-4 -ml-px w-0.5",
                  p.estado === "hecho" ? "bg-success" : "bg-border",
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                PUNTO[p.estado],
              )}
            >
              {Icono ? <Icono className="size-4" /> : i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="flex flex-wrap items-center gap-2">
                <strong>{p.titulo}</strong>
                <span
                  className={cn(
                    "rounded px-2 py-0.5 text-sm font-semibold",
                    p.estado === "hecho" && "bg-success/15",
                    p.estado === "rechazado" && "bg-destructive/10 text-destructive",
                    p.estado === "pendiente" && "bg-warning/25",
                    p.estado === "por_venir" && "bg-muted text-muted-foreground",
                  )}
                >
                  {p.rotulo ?? ROTULO[p.estado]}
                </span>
              </p>
              <p className={p.estado === "por_venir" ? "text-muted-foreground" : undefined}>
                {p.quien}
                {p.fecha ? ` · ${p.fecha}` : ""}
              </p>
              {p.nota && <p className="mt-1 rounded bg-muted px-3 py-1.5">“{p.nota}”</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
