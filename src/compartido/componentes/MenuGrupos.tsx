import { useEffect, useState } from "react";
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
  ChevronDown,
} from "lucide-react";
import { textos } from "../textos/textos";
import { grupos, type Grupo, type Seccion } from "../utilidades/permisos";

const iconos: Record<string, typeof Users> = {
  "/panel": LayoutDashboard,
  "/por-aprobar": CheckCheck,
  "/personal": Users,
  "/mi-equipo": Users,
  "/asistencia": Clock,
  "/solicitudes": ClipboardList,
  "/novedades": ClipboardList,
  "/agenda": CalendarDays,
  "/indicadores-reportes": BarChart3,
  "/catalogos": Settings,
  "/cuentas": KeyRound,
  "/mis-solicitudes": Palmtree,
  "/mi-asistencia": Clock,
  "/mi-ficha": Users,
};

/**
 * Enlaces del menú lateral agrupados por categoría, como el menú de Latacunga: se abre una categoría a la
 * vez (al abrir una, se cierran las otras) y al entrar a una pantalla se abre la categoría que la contiene.
 * Una categoría con una sola opción se muestra como enlace.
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
  // Lo que la persona abrió o cerró a mano; se olvida al cambiar de pantalla.
  const [manual, setManual] = useState<Partial<Record<Grupo, boolean>>>({});
  useEffect(() => setManual({}), [path]);
  const activa = (ruta: string) => path === ruta || path.startsWith(ruta + "/");

  const enlace = (s: Seccion, sangria = false) => {
    const Icono = iconos[s.ruta] ?? ClipboardList;
    return (
      <Link
        key={s.ruta}
        to={s.ruta}
        onClick={alNavegar}
        aria-current={activa(s.ruta) ? "page" : undefined}
        title={s.titulo}
        className={`flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-base hover:bg-sidebar-accent ${sangria ? "ml-3" : ""} ${activa(s.ruta) ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : ""}`}
      >
        <Icono aria-hidden="true" className="size-5 shrink-0" />
        <span className={plegado ? "sr-only" : ""}>{s.titulo}</span>
      </Link>
    );
  };

  // Con el menú plegado solo se ven los iconos: se muestran todos, sin categorías.
  if (plegado) return <>{items.map((s) => enlace(s))}</>;

  const categorias = grupos
    .map((g) => ({ g, lista: items.filter((s) => s.grupo === g) }))
    .filter((c) => c.lista.length > 0);
  return (
    <>
      {items.filter((s) => !s.grupo).map((s) => enlace(s))}
      {categorias.map(({ g, lista }) => {
        if (lista.length === 1 && lista[0]) return enlace(lista[0]);
        const abierto = manual[g] ?? (categorias.length === 1 || lista.some((s) => activa(s.ruta)));
        return (
          <div key={g} className="flex flex-col gap-1">
            <button
              type="button"
              aria-expanded={abierto}
              aria-controls={`menu-${g}`}
              onClick={() =>
                setManual(
                  abierto
                    ? { [g]: false }
                    : Object.fromEntries(categorias.map((c) => [c.g, c.g === g])),
                )
              }
              className="flex min-h-11 items-center justify-between rounded-md px-3 py-2 text-left text-base font-semibold uppercase tracking-wide text-sidebar-foreground/70 hover:bg-sidebar-accent"
            >
              {textos.menu[g]}
              <ChevronDown
                aria-hidden="true"
                className={`size-4 shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`}
              />
            </button>
            {abierto && (
              <div id={`menu-${g}`} className="flex flex-col gap-1">
                {lista.map((s) => enlace(s, true))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
