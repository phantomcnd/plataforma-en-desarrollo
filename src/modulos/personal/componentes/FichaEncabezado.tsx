import type { ReactNode } from "react";
import { Estado } from "@/compartido/componentes/Estado";
import type { Fila } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
import { valor } from "@/compartido/utilidades/valor";
/** Tarjeta de arriba de la ficha: quién es la persona de un vistazo, con sus acciones a la derecha. */
export function FichaEncabezado({ ficha, children }: { ficha: Fila; children?: ReactNode }) {
  const nombre = valor(ficha["nombres"]);
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0))
    .join("")
    .toUpperCase();
  const activo = Boolean(ficha["activo"]);
  const puesto = [ficha["cargo"], ficha["departamento"]]
    .filter(Boolean)
    .map((x) => valor(x))
    .join(" · ");
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card p-5 shadow-panel">
      <div
        aria-hidden="true"
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gradient-primary font-display text-2xl font-extrabold text-primary-foreground"
      >
        {iniciales}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="break-words text-xl font-extrabold">{nombre}</h2>
        {puesto && <p className="text-muted-foreground">{puesto}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Estado
            valor={activo ? "activo" : "inactivo"}
            label={activo ? textos.campos.activo : textos.campos.inactivo}
          />
          <span className="rounded bg-muted px-2 py-1 text-base font-semibold text-muted-foreground">
            {valor(ficha["codigo"])}
          </span>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
