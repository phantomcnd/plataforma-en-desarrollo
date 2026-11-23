import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { cuentas as t } from "@/compartido/textos/cuentas";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { ROLES, type Filtro, type Rol } from "../datos/cuentas";

/**
 * Qué puede hacer cada rol, con cuántas cuentas tiene, y a la vez el filtro de la lista (como la lista de roles de
 * Latacunga: nombre, descripción y cantidad). Pulsar un rol deja ver solo sus cuentas; pulsarlo otra vez las muestra todas.
 */
export function ResumenRoles({
  cantidades,
  filtro,
  alFiltrar,
}: {
  cantidades: Record<Rol, number>;
  filtro: Filtro;
  alFiltrar: (f: Filtro) => void;
}) {
  return (
    <section aria-labelledby="titulo-roles" className="mb-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="titulo-roles" className="text-lg font-bold">
            {t.rolesTitulo}
          </h2>
          <p className="text-sm text-muted-foreground">{t.rolesAyuda}</p>
        </div>
        {filtro !== "todas" && (
          <Button variant="outline" size="sm" onClick={() => alFiltrar("todas")}>
            {t.verTodas}
          </Button>
        )}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ROLES.map((rol) => {
          const activo = filtro === rol;
          return (
            <li key={rol} className="contents">
              <button
                type="button"
                aria-pressed={activo}
                onClick={() => alFiltrar(activo ? "todas" : rol)}
                className={`flex min-w-0 flex-col gap-1 rounded-lg border p-4 text-left shadow-panel transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                  activo
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-card hover:border-primary/50 hover:bg-muted/40"
                }`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-bold">{textos.roles[rol]}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-sm font-semibold tabular-nums">
                    {cantidades[rol] === 1
                      ? t.cuentaUna
                      : interpolar(t.cuentasN, { n: cantidades[rol] })}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">{t.descripcionRol[rol]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Aviso de las cuentas que ingresan pero no pueden usar el sistema (sin ficha); lleva directo a verlas. */
export function AvisoSinFicha({
  cantidad,
  filtro,
  alFiltrar,
}: {
  cantidad: number;
  filtro: Filtro;
  alFiltrar: (f: Filtro) => void;
}) {
  if (cantidad === 0) return null;
  const viendo = filtro === "sin_ficha";
  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-start gap-3 rounded-lg border border-warning bg-warning/15 p-4"
    >
      <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">
          {cantidad === 1 ? t.sinFichaUna : interpolar(t.sinFichaTitulo, { n: cantidad })}
        </p>
        <p className="text-sm">{t.sinFichaAyuda}</p>
      </div>
      <Button variant="outline" size="sm" onClick={() => alFiltrar(viendo ? "todas" : "sin_ficha")}>
        {viendo ? t.verTodas : t.verCuales}
      </Button>
    </div>
  );
}
