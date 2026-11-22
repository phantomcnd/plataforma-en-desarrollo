import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export type Tono = "electric" | "turquoise" | "violet" | "orange";
// Mismo color por tipo de dato que las tarjetas del Inicio: el color ayuda a reconocer, el texto manda.
export const fondoIcono: Record<Tono, string> = {
  electric: "bg-electric/10 text-electric",
  turquoise: "bg-turquoise/15 text-turquoise",
  violet: "bg-violet/10 text-violet",
  orange: "bg-orange/15 text-orange",
};

type Ruta = "/por-aprobar" | "/mi-asistencia" | "/mis-solicitudes/nueva/$tipo";

/**
 * Un acceso de «¿Qué desea hacer?»: tarjeta completa que se toca, con ícono de color, nombre y una línea que
 * dice para qué sirve. Así cada opción se reconoce sin leer todos los botones iguales.
 */
export function AccesoRapido({
  to,
  tipo,
  titulo,
  ayuda,
  icono: Icon,
  tono,
}: {
  to: Ruta;
  tipo?: string;
  titulo: string;
  ayuda: string;
  icono: LucideIcon;
  tono: Tono;
}) {
  return (
    <Link
      to={to}
      params={(tipo ? { tipo } : {}) as never}
      className="flex min-h-11 items-start gap-3 rounded-lg border border-border bg-card p-4 shadow-panel transition-shadow hover:border-electric/40 hover:shadow-md"
    >
      <span
        aria-hidden="true"
        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${fondoIcono[tono]}`}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-foreground">{titulo}</span>
        <span className="block text-sm text-muted-foreground">{ayuda}</span>
      </span>
    </Link>
  );
}
