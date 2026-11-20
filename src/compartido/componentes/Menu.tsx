import { useState } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useResumen } from "../datos/consultas";
import { salir } from "../datos/rpc";
import { CampanaAvisos } from "./CampanaAvisos";
import { textos } from "../textos/textos";
import { secciones } from "../utilidades/permisos";
import {
  Flame,
  PanelLeft,
  LogOut,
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
} from "lucide-react";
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
export function Menu() {
  const q = useResumen();
  const navegar = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [plegado, setPlegado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const contenido = (
    <>
      <div className="mb-4 flex items-center gap-2 border-b border-sidebar-border pb-5">
        <div className="flex size-11 shrink-0 items-center justify-center rounded bg-sidebar-primary text-sidebar-primary-foreground">
          <Flame aria-hidden="true" className="size-5" />
        </div>
        {!plegado && (
          <div className="min-w-0 leading-tight">
            <p className="font-display text-2xl font-extrabold text-sidebar-accent-foreground">
              {textos.marca}
            </p>
          </div>
        )}
      </div>
      <nav
        aria-label={textos.panel.menuPrincipal}
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto"
      >
        {q.data &&
          secciones
            .filter(
              (s) =>
                s.roles.includes(q.data.rol) && (!("ficha" in s) || Boolean(q.data.funcionario_id)),
            )
            .map((s) => (
              <Link
                key={s.ruta}
                to={s.ruta}
                onClick={() => setAbierto(false)}
                aria-current={path === s.ruta || path.startsWith(s.ruta + "/") ? "page" : undefined}
                title={s.titulo}
                className={`flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-base hover:bg-sidebar-accent ${path === s.ruta || path.startsWith(s.ruta + "/") ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : ""}`}
              >
                {(() => {
                  const Icon = iconos[s.ruta] ?? ClipboardList;
                  return <Icon aria-hidden="true" className="size-5 shrink-0" />;
                })()}
                <span className={plegado ? "sr-only" : ""}>{s.titulo}</span>
              </Link>
            ))}
      </nav>
      <div className="mt-4 border-t border-sidebar-border pt-4">
        <Button
          className="w-full justify-start gap-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          variant="ghost"
          title={textos.comun.salir}
          onClick={async () => {
            await salir();
            await navegar({ to: "/ingreso" });
          }}
        >
          <LogOut aria-hidden="true" className="size-5 shrink-0" />
          <span className={plegado ? "sr-only" : ""}>{textos.comun.salir}</span>
        </Button>
      </div>
    </>
  );
  return (
    <div className="flex min-h-screen">
      <button
        type="button"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:font-semibold focus:shadow-panel"
        onClick={() => document.getElementById("contenido")?.focus()}
      >
        {textos.panel.saltar}
      </button>
      <aside
        className={`foco-claro sticky top-0 hidden h-svh shrink-0 flex-col bg-sidebar p-3 text-sidebar-foreground lg:flex ${plegado ? "w-20" : "w-64"}`}
      >
        {contenido}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex min-h-16 items-center gap-3 border-b border-border bg-card px-4 py-2">
          <Button
            size="icon"
            variant="ghost"
            className="min-h-11 min-w-11 lg:hidden"
            aria-label={textos.comun.menu}
            aria-expanded={abierto}
            onClick={() => setAbierto(true)}
          >
            <PanelLeft aria-hidden="true" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="hidden min-h-11 min-w-11 lg:inline-flex"
            aria-label={textos.comun.menu}
            aria-expanded={!plegado}
            onClick={() => setPlegado(!plegado)}
          >
            <PanelLeft aria-hidden="true" />
          </Button>
          <p className="min-w-0 flex-1 text-base font-semibold">{textos.institucion}</p>
          <CampanaAvisos />
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-base font-bold text-primary-foreground">
            {q.data?.nombre?.slice(0, 2).toUpperCase()}
          </div>
          <div className="hidden min-w-0 text-right text-base sm:block">
            <p className="max-w-48 truncate font-semibold">{q.data?.nombre}</p>
            <p className="text-muted-foreground">{q.data ? textos.roles[q.data.rol] : ""}</p>
          </div>
        </header>
        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1600px] p-4 outline-none md:p-6 lg:p-8"
        >
          <Outlet />
        </main>
      </div>
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent
          side="left"
          className="foco-claro flex w-72 max-w-[90vw] flex-col overflow-y-auto bg-sidebar p-4 text-sidebar-foreground [&>button]:min-w-11"
        >
          <SheetTitle className="text-base text-sidebar-foreground">{textos.comun.menu}</SheetTitle>
          {contenido}
        </SheetContent>
      </Sheet>
    </div>
  );
}
