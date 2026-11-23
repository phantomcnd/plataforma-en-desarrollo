import { useEffect, useState } from "react";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { textos, etiqueta } from "../textos/textos";
import { errorAmigable } from "../utilidades/errores";
import { interpolar } from "../utilidades/plantilla";
import { valor } from "../utilidades/valor";
import type { Lista, Fila } from "../datos/rpc";
import { Estado } from "./Estado";
import { POR_PAGINA } from "../datos/rpc";
type Consulta = {
  data?: Lista | undefined;
  isPending: boolean;
  error: unknown;
  refetch: () => unknown;
};
export function TablaDatos({
  consulta,
  columnas,
  pagina,
  alPagina,
  accion,
  alQuitarFiltros,
  vacio,
  celda,
}: {
  consulta: Consulta;
  columnas: string[];
  pagina: number;
  alPagina: (n: number) => void;
  accion?: ((fila: Fila) => React.ReactNode) | undefined;
  alQuitarFiltros?: (() => void) | undefined;
  /** Mensaje propio cuando la lista está vacía sin filtros (por ejemplo, «Por aprobar»). */
  vacio?: string | undefined;
  /** Dibuja una celda a su manera; si devuelve `undefined`, se usa el valor de siempre. */
  celda?: ((columna: string, fila: Fila) => React.ReactNode) | undefined;
}) {
  const [agotado, setAgotado] = useState(false);
  useEffect(() => {
    setAgotado(false);
    const id = setTimeout(() => setAgotado(true), 15000);
    return () => clearTimeout(id);
  }, [consulta.isPending]);
  if (consulta.error || (consulta.isPending && agotado))
    return (
      <div
        role="alert"
        className="space-y-4 rounded-md border border-border bg-card p-5 shadow-panel"
      >
        <p>{consulta.error ? errorAmigable(consulta.error) : textos.errores.ERROR_CONEXION}</p>
        <Button variant="outline" onClick={() => consulta.refetch()}>
          {textos.comun.reintentar}
        </Button>
      </div>
    );
  if (consulta.isPending)
    return (
      <div
        role="status"
        aria-busy="true"
        className="space-y-3 rounded-md border border-border bg-card p-5 shadow-panel"
      >
        <span className="sr-only">{textos.panel.cargandoLista}</span>
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-14 w-full" />
        ))}
      </div>
    );
  const filas = consulta.data?.filas ?? [];
  const total = consulta.data?.total ?? 0;
  return (
    <div>
      {!filas.length ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card p-10 text-center shadow-panel">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Inbox aria-hidden="true" className="size-6" />
          </span>
          <p className="max-w-md text-muted-foreground">
            {alQuitarFiltros ? textos.comun.vacio : (vacio ?? textos.comun.sinRegistros)}
          </p>
          {alQuitarFiltros && (
            <Button variant="outline" onClick={alQuitarFiltros}>
              {textos.panel.quitarFiltros}
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-md border border-border bg-card lg:block">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border">
                  {columnas.map((c) => (
                    <th
                      key={c}
                      scope="col"
                      className="p-3 text-left text-base font-medium text-muted-foreground"
                    >
                      {etiqueta(c)}
                    </th>
                  ))}
                  {accion && (
                    <th scope="col">
                      <span className="sr-only">{textos.panel.acciones}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr
                    key={String(f["id"] ?? i)}
                    className="border-b border-border transition-colors last:border-0 odd:bg-muted/30 hover:bg-muted/60"
                  >
                    {columnas.map((c) => (
                      <td key={c} className="p-3">
                        {celda?.(c, f) ??
                          (c === "estado" ? (
                            <Estado valor={String(f[c])} label={valor(f[c])} />
                          ) : (
                            valor(f[c])
                          ))}
                      </td>
                    ))}
                    {accion && <td className="p-3">{accion(f)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:hidden">
            {filas.map((f, i) => (
              <article
                key={String(f["id"] ?? i)}
                className="rounded-md border border-border bg-card p-4 shadow-panel"
              >
                <h2 className="font-bold">
                  {valor(f["nombres"] ?? f["nombre"] ?? f["correo"] ?? f["tipo"])}
                </h2>
                <dl>
                  {columnas.map((c) => (
                    <div key={c} className="mt-2">
                      <dt className="text-muted-foreground">{etiqueta(c)}</dt>
                      <dd className="break-words">
                        {celda?.(c, f) ??
                          (c === "estado" ? (
                            <Estado valor={String(f[c])} label={valor(f[c])} />
                          ) : (
                            valor(f[c])
                          ))}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-4">{accion?.(f)}</div>
              </article>
            ))}
          </div>
        </>
      )}
      {total > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-muted-foreground">
            {interpolar(textos.panel.mostrando, {
              desde: Math.min(total, (pagina - 1) * POR_PAGINA + 1),
              hasta: Math.min(total, pagina * POR_PAGINA),
              total,
            })}
          </p>
          {(total > POR_PAGINA || pagina > 1) && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={pagina === 1}
                onClick={() => alPagina(pagina - 1)}
              >
                {textos.comun.anterior}
              </Button>
              <Button
                variant="outline"
                disabled={pagina * POR_PAGINA >= total}
                onClick={() => alPagina(pagina + 1)}
              >
                {textos.comun.siguiente}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
