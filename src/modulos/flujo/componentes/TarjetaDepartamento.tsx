import { useState, type DragEvent, type ReactNode } from "react";
import { GripVertical, MoveRight, UserCheck, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { flujo } from "@/compartido/textos/flujo";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { etiquetaCuenta, puedeSerJefe } from "./reglas";

/** `cuenta`: activa (ya ingresó), inactiva (desactivada), sin_ingresar (cuenta creada, aún no ingresa) o sin_cuenta. */
export type Persona = {
  id: string;
  codigo: string;
  nombres: string;
  cargo: string;
  rol: string;
  cuenta: "activa" | "inactiva" | "sin_ingresar" | "sin_cuenta";
};
export type Departamento = {
  id: string;
  nombre: string;
  jefe: Persona | null;
  personas: Persona[];
};
/** Lo que se soltó: a qué departamento (vacío = «Sin departamento») y si es en el lugar del jefe. */
export type Destino = { departamento: Departamento | null; comoJefe: boolean };

const TIPO = "text/sitap-persona";
/** Marca que viaja con el arrastre (los navegadores solo dejan leer el tipo mientras se arrastra, no el dato). */
const TIPO_JEFE = "text/sitap-puede-ser-jefe";

/** Una persona que se puede arrastrar; el botón «Mover» hace lo mismo sin arrastrar (teclado o teléfono). */
function Ficha({ persona, alMover }: { persona: Persona; alMover: (p: Persona) => void }) {
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO, persona.id);
        if (puedeSerJefe(persona)) e.dataTransfer.setData(TIPO_JEFE, "1");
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
          {etiquetaCuenta(persona) ? ` · ${etiquetaCuenta(persona)}` : ""}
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

/**
 * Zona donde se puede soltar a una persona: se resalta mientras se arrastra encima. La del jefe (`soloJefes`) se
 * resalta en rojo y lo dice si la persona no puede ser jefe; al soltarla igual, un aviso explica por qué.
 */
function Zona({
  alSoltar,
  children,
  className,
  soloJefes = false,
}: {
  alSoltar: (id: string) => void;
  children: ReactNode;
  className: string;
  soloJefes?: boolean;
}) {
  const [encima, setEncima] = useState<"" | "si" | "no">("");
  const sobre = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes(TIPO)) return;
    e.preventDefault();
    setEncima(soloJefes && !e.dataTransfer.types.includes(TIPO_JEFE) ? "no" : "si");
  };
  return (
    <div
      onDragOver={sobre}
      onDragEnter={sobre}
      onDragLeave={() => setEncima("")}
      onDrop={(e) => {
        e.preventDefault();
        setEncima("");
        const id = e.dataTransfer.getData(TIPO);
        if (id) alSoltar(id);
      }}
      className={`${className} rounded-md border-2 border-dashed transition-colors ${encima === "si" ? "border-primary bg-primary/10" : encima === "no" ? "border-destructive bg-destructive/10" : "border-transparent"}`}
    >
      {encima === "no" && (
        <p className="mb-1 text-sm font-semibold text-destructive">{flujo.noPuedeJefe}</p>
      )}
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
  alElegirJefe,
  alQuitarJefe,
}: {
  departamento: Departamento | null;
  personas: Persona[];
  alSoltar: (id: string, destino: Destino) => void;
  alMover: (p: Persona) => void;
  alElegirJefe: (d: Departamento) => void;
  alQuitarJefe: (d: Departamento) => void;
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
          soloJefes
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              {flujo.jefe}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => alElegirJefe(departamento)}>
                <UserCheck aria-hidden="true" />
                {jefe ? flujo.cambiarJefe : flujo.elegirJefe}
              </Button>
              {jefe && (
                <Button size="sm" variant="peligro" onClick={() => alQuitarJefe(departamento)}>
                  <UserMinus aria-hidden="true" />
                  {flujo.quitarJefe}
                </Button>
              )}
            </div>
          </div>
          {jefe ? (
            <ul>
              <Ficha persona={jefe} alMover={alMover} />
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {flujo.sinJefe} {flujo.soltarJefe}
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
