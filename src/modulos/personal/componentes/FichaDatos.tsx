import type { Fila } from "@/compartido/datos/rpc";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { fechaLarga } from "@/compartido/utilidades/fecha";
import { valor } from "@/compartido/utilidades/valor";
// Los datos de la ficha en dos grupos. Cada rol recibe solo los campos que le corresponden: lo que no llega, no se muestra.
const grupos = [
  {
    titulo: textos.panel.seccionPuesto,
    claves: ["cargo", "departamento", "tipo_personal", "fecha_ingreso"],
  },
  {
    titulo: textos.panel.seccionPersonales,
    claves: ["tipo_documento", "documento", "correo"],
  },
];
export function FichaDatos({ ficha }: { ficha: Fila }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {grupos.map((g) => {
        const claves = g.claves.filter((k) => k in ficha);
        if (!claves.length) return null;
        return (
          <section
            key={g.titulo}
            className="rounded-lg border border-border bg-card p-5 shadow-panel"
          >
            <h3 className="mb-3 text-lg font-bold">{g.titulo}</h3>
            <dl className="divide-y divide-border">
              {claves.map((k) => (
                <div
                  key={k}
                  className="grid gap-0.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[11rem_1fr] sm:gap-4"
                >
                  <dt className="text-muted-foreground">{etiqueta(k)}</dt>
                  <dd className="min-w-0 break-words font-semibold">
                    {k === "fecha_ingreso" ? fechaLarga(String(ficha[k] ?? "")) : valor(ficha[k])}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
