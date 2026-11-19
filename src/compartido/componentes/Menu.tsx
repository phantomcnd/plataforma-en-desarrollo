import { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useResumen } from "../datos/consultas";
import { llamarRpc, salir } from "../datos/rpc";
import { textos } from "../textos/textos";
import { secciones } from "../utilidades/permisos";
export function Menu() {
  const q = useResumen();
  const [abierto, setAbierto] = useState(false);
  const avisos = useQuery({
    queryKey: ["avisos_pendientes"],
    queryFn: () => llamarRpc<{ no_leidos: number; por_aprobar: number }>("avisos_pendientes"),
    refetchInterval: () => (typeof document !== "undefined" && !document.hidden ? 60000 : false),
  });
  const contenido = (
    <>
      <p className="mb-8 text-3xl font-extrabold">{textos.marca}</p>
      <nav className="flex flex-col gap-2">
        {q.data &&
          secciones
            .filter(
              (s) =>
                s.roles.includes(q.data.rol) && (!("ficha" in s) || Boolean(q.data.funcionario_id)),
            )
            .map((s) => (
              <a
                key={s.ruta}
                href={s.ruta}
                className="flex min-h-11 items-center rounded-md px-3 py-2 hover:bg-sidebar-accent"
              >
                {s.titulo}
              </a>
            ))}
      </nav>
      <div className="mt-8 border-t border-sidebar-border pt-5">
        <p className="break-words">{q.data?.["nombre"]}</p>
        <p className="mt-2">{q.data ? textos.roles[q.data.rol] : ""}</p>
        <Button
          className="mt-4"
          variant="outline"
          onClick={async () => {
            await salir();
            window.location.href = "/ingreso";
          }}
        >
          {textos.comun.salir}
        </Button>
      </div>
    </>
  );
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-72 shrink-0 bg-sidebar p-5 text-sidebar-foreground lg:block">
        {contenido}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 items-center justify-between gap-4 border-b border-border bg-card p-4">
          <Button variant="outline" className="lg:hidden" onClick={() => setAbierto(true)}>
            {textos.comun.menu}
          </Button>
          <p>{textos.institucion}</p>
          <a href="/por-aprobar" className="shrink-0">
            {textos.inicio.avisos}
            {(avisos.data?.no_leidos ?? 0) + (avisos.data?.por_aprobar ?? 0) > 0 && (
              <span className="ml-2 font-bold">
                {(avisos.data?.no_leidos ?? 0) + (avisos.data?.por_aprobar ?? 0)}
              </span>
            )}
          </a>
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-6">
          <Outlet />
        </main>
      </div>
      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent side="left" className="overflow-y-auto bg-sidebar text-sidebar-foreground">
          <SheetTitle>{textos.comun.menu}</SheetTitle>
          {contenido}
        </SheetContent>
      </Sheet>
    </div>
  );
}
