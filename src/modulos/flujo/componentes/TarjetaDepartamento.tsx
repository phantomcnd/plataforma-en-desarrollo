import { useState, type DragEvent, type ReactNode } from "react";
import { GripVertical, MoveRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { flujo } from "@/compartido/textos/flujo";
import { interpolar } from "@/compartido/utilidades/plantilla";

export type Persona = { id: string; codigo: string; nombres: string; cargo: string; rol: string };
export type Departamento = {
  id: string;
  nombre: string;
  jefe: Persona | null;
  personas: Persona[];
};
/** Lo que se soltó: a qué departamento (vacío = «Sin departamento») y si es en el lugar del jefe. */
export type Destino = { departamento: Departamento | null; comoJefe: boolean };

const TIPO = "text/sitap-persona";

/** Una persona que se puede arrastrar; el botón «Mover» hace lo mismo sin arrastrar (teclado o teléfono). */
function Ficha({ persona, alMover }: { persona: Persona; alMover: (p: Persona) => void }) {
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO, persona.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="flex cursor-grab items-center gap-2 rounded-md border border-border bg-background p-2 active:cursor-grabbing"
    >
      <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate font-medium">{persona.nombres}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {persona.codigo}
          {persona.cargo ? ` · ${persona.cargo}` : ""}
          {persona.rol === "jefe" ? ` · ${flujo.rolJefe}` : ""}
        </span>
      </span>
      <Button
        size="sm"
        variant="ghost"
        aria-label={interpolar(flujo.moverA, { nombre: persona.nombres })}
        onClick={() => alMover(persona)}
      >
        <MoveRight aria-hidden="true" />
        <span className="hidden sm:inline">{flujo.mover}</span>
      </Button>
    </li>
  );
}

/** Zona donde se puede soltar a una persona: se resalta mientras se arrastra encima. */
function Zona({
  alSoltar,
  children,
  className,
}: {
  alSoltar: (id: string) => void;
  children: ReactNode;
  className: string;
}) {
  const [encima, setEncima] = useState(false);
  const sobre = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes(TIPO)) return;
    e.preventDefault();
    setEncima(true);
  };
  return (
    <div
      onDragOver={sobre}
      onDragEnter={sobre}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        const id = e.dataTransfer.getData(TIPO);
        if (id) alSoltar(id);
      }}
      className={`${className} rounded-md border-2 border-dashed transition-colors ${encima ? "border-primary bg-primary/10" : "border-transparent"}`}
    >
      {children}
    </div>
  );
}

/** Un departamento: su jefe (primera aprobación) y su gente. */
export function TarjetaDepartamento({
  departamento,
  personas,
  alSoltar,
  alMover,
}: {
  departamento: Departamento | null;
  personas: Persona[];
  alSoltar: (id: string, destino: Destino) => void;
  alMover: (p: Persona) => void;
}) {
  const jefe = departamento?.jefe ?? null;
  return (
    <section
      aria-label={departamento?.nombre ?? flujo.sinDepartamento}
      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-panel"
    >
      <h3 className="text-lg font-bold">{departamento?.nombre ?? flujo.sinDepartamento}</h3>
      {departamento && (
        <Zona
          alSoltar={(id) => alSoltar(id, { departamento, comoJefe: true })}
          className="bg-muted/50 p-2"
        >
          <p className="mb-1 text-sm font-semibold uppercase tracking-wide text-primary">
            {flujo.jefe}
          </p>
          {jefe ? (
            <ul>
              <Ficha persona={jefe} alMover={alMover} />
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {flujo.sinJefe} {flujo.soltarJefe}.
            </p>
          )}
        </Zona>
      )}
      <Zona
        alSoltar={(id) => alSoltar(id, { departamento, comoJefe: false })}
        className="flex min-h-24 flex-1 flex-col p-1"
      >
        <p className="mb-1 text-sm font-semibold text-muted-foreground">
          {interpolar(flujo.personas, { n: personas.length })}
        </p>
        {personas.length ? (
          <ul className="grid max-h-80 gap-2 overflow-y-auto pr-1">
            {personas.map((p) => (
              <Ficha key={p.id} persona={p} alMover={alMover} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{flujo.vacio}</p>
        )}
      </Zona>
    </section>
  );
}
