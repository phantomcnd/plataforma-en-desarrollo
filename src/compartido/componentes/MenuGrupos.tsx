import { Link } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Clock,
  CheckCheck,
  ClipboardList,
  BarChart3,
  Settings,
  KeyRound,
  Palmtree,
  CalendarDays,
  Workflow,
} from "lucide-react";
import { textos } from "../textos/textos";
import { grupos, type Seccion } from "../utilidades/permisos";

const iconos: Record<string, typeof Users> = {
  "/panel": LayoutDashboard,
  "/por-aprobar": CheckCheck,
  "/flujo-aprobacion": Workflow,
  "/personal": Users,
  "/mi-equipo": Users,
  "/asistencia": Clock,
  "/solicitudes": ClipboardList,
  "/novedades": ClipboardList,
  "/agenda": CalendarDays,
  "/indicadores-reportes": BarChart3,
  "/ajustes": Settings,
  "/cuentas": KeyRound,
  "/mis-solicitudes": Palmtree,
  "/mi-asistencia": Clock,
  "/mi-ficha": Users,
};

/**
 * Enlaces del menú lateral divididos en grupos fijos (decisión del dueño, 23/11/2026: sin desplegables).
 * Cada grupo es un subtítulo con sus opciones siempre a la vista; con el menú plegado solo se ven los iconos.
 */
export function MenuGrupos({
  items,
  path,
  plegado,
  alNavegar,
}: {
  items: Seccion[];
  path: string;
  plegado: boolean;
  alNavegar: () => void;
}) {
  const activa = (ruta: string) => path === ruta || path.startsWith(ruta + "/");
  const enlace = (s: Seccion) => {
    const Icono = iconos[s.ruta] ?? ClipboardList;
    return (
      <Link
        key={s.ruta}
        to={s.ruta}
        onClick={alNavegar}
        aria-current={activa(s.ruta) ? "page" : undefined}
        title={s.titulo}
        className={`flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-base hover:bg-sidebar-accent ${activa(s.ruta) ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : ""}`}
      >
        <Icono aria-hidden="true" className="size-5 shrink-0" />
        <span className={plegado ? "sr-only" : ""}>{s.titulo}</span>
      </Link>
    );
  };

  if (plegado) return <>{items.map(enlace)}</>;

  return (
    <>
      {items.filter((s) => !s.grupo).map(enlace)}
      {grupos.map((g) => {
        const lista = items.filter((s) => s.grupo === g);
        if (!lista.length) return null;
        return (
          <section key={g} aria-labelledby={`menu-${g}`} className="mt-3 flex flex-col gap-1">
            <h2
              id={`menu-${g}`}
              className="px-3 pb-1 text-sm font-semibold uppercase tracking-wide text-sidebar-foreground/70"
            >
              {textos.menu[g]}
            </h2>
            {lista.map(enlace)}
          </section>
        );
      })}
    </>
  );
}
