import type { ReactNode } from "react";

/**
 * Elegir qué se ve en la pantalla (por ejemplo, cada catálogo o «Asistencia / Timbres»). Se dibuja como una
 * barra de pestañas para que no se confunda con los botones que hacen algo.
 */
export function Pestanas<T extends string>({
  opciones,
  valor,
  alCambiar,
  className = "mb-5",
}: {
  opciones: { valor: T; titulo: ReactNode }[];
  valor: T;
  alCambiar: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`${className} flex max-w-full flex-wrap gap-1 rounded-lg border border-border bg-muted p-1`}
    >
      {opciones.map((o) => {
        const activa = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={activa}
            onClick={() => alCambiar(o.valor)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-base font-medium transition-colors ${
              activa
                ? "bg-card text-primary shadow-sm"
                : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
            }`}
          >
            {o.titulo}
          </button>
        );
      })}
    </div>
  );
}
