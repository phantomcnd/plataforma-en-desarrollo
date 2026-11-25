import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { flujo } from "@/compartido/textos/flujo";
import { interpolar } from "@/compartido/utilidades/plantilla";
import type { Departamento, Persona } from "./TarjetaDepartamento";

/**
 * «Mover»: la lista de departamentos a los que puede pasar la persona (sin el suyo). Se pulsa uno y después se pide
 * la confirmación de siempre. Aquí no se nombra jefe: eso se hace solo con «Elegir jefe».
 */
export function ElegirDepartamento({
  persona,
  departamentos,
  actual,
  alElegir,
  alCerrar,
}: {
  persona: Persona;
  departamentos: Departamento[];
  /** Id del departamento donde está hoy (no se ofrece). */
  actual: string | null;
  alElegir: (d: Departamento) => void;
  alCerrar: () => void;
}) {
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{interpolar(flujo.moverTitulo, { nombre: persona.nombres })}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{flujo.moverAyuda}</p>
        <ul className="grid max-h-[50vh] gap-2 overflow-y-auto pr-1">
          {departamentos
            .filter((d) => d.id !== actual)
            .map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => alElegir(d)}
                  className="w-full rounded-md border border-border bg-background p-3 text-left font-medium hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="block font-medium">{d.nombre}</span>
                  <span className="block text-sm font-normal text-muted-foreground">
                    {d.jefe
                      ? `${flujo.jefe}: ${d.jefe.nombres}${d.jefe.cargo ? ` · ${d.jefe.cargo}` : ""}`
                      : flujo.sinJefeAsignado}
                  </span>
                </button>
              </li>
            ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
