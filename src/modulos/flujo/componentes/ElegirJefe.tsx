import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Buscador } from "@/compartido/componentes/Buscador";
import { flujo } from "@/compartido/textos/flujo";
import { interpolar } from "@/compartido/utilidades/plantilla";
import type { Departamento, Persona } from "./TarjetaDepartamento";

/** Alguien que puede ser jefe, con dónde está hoy y qué dirige (para decirlo en la lista). */
export type Candidato = { persona: Persona; departamento: string; dirige: string[] };

/**
 * «Elegir jefe»: lista con buscador SOLO de quienes pueden ser jefe (tienen cuenta y no son Talento Humano ni
 * Administrador). Primero la gente del mismo departamento. Al elegir, se pide la confirmación de siempre.
 */
export function ElegirJefe({
  departamento,
  candidatos,
  alElegir,
  alCerrar,
}: {
  departamento: Departamento;
  candidatos: Candidato[];
  alElegir: (p: Persona) => void;
  alCerrar: () => void;
}) {
  const [buscar, setBuscar] = useState("");
  const b = buscar.trim().toLowerCase();
  const lista = candidatos
    .filter((c) => c.persona.id !== departamento.jefe?.id)
    .filter((c) => !b || `${c.persona.nombres} ${c.persona.codigo}`.toLowerCase().includes(b))
    .sort(
      (x, y) =>
        Number(y.departamento === departamento.nombre) -
          Number(x.departamento === departamento.nombre) ||
        x.persona.nombres.localeCompare(y.persona.nombres),
    );
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {interpolar(flujo.elegirTitulo, { departamento: departamento.nombre })}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{flujo.elegirAyuda}</p>
        <Buscador
          etiqueta={flujo.buscar}
          ayuda={flujo.buscarAyuda}
          valor={buscar}
          alCambiar={setBuscar}
        />
        {lista.length ? (
          <ul className="grid max-h-[50vh] gap-2 overflow-y-auto pr-1">
            {lista.map(({ persona: p, departamento: dep, dirige }) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => alElegir(p)}
                  className="w-full rounded-md border border-border bg-background p-3 text-left hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="block font-medium">{p.nombres}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[
                      p.codigo,
                      p.cargo,
                      dep !== departamento.nombre && dep
                        ? interpolar(flujo.estaEn, { departamento: dep })
                        : "",
                      dirige.length
                        ? interpolar(flujo.dirige, { departamentos: dirige.join(", ") })
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{flujo.elegirNadie}</p>
        )}
        <p className="text-sm text-muted-foreground">{flujo.elegirNoAparece}</p>
      </DialogContent>
    </Dialog>
  );
}
