import { useState } from "react";
import { toast } from "sonner";
import { useConsulta } from "@/compartido/datos/consultas";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Buscador } from "@/compartido/componentes/Buscador";
import { Skeleton } from "@/components/ui/skeleton";
import { textos } from "@/compartido/textos/textos";
import { flujo } from "@/compartido/textos/flujo";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { rolesDe } from "@/compartido/utilidades/permisos";
import { PasosFlujo } from "../componentes/PasosFlujo";
import {
  TarjetaDepartamento,
  type Departamento,
  type Destino,
  type Persona,
} from "../componentes/TarjetaDepartamento";

type Flujo = {
  departamentos: Departamento[];
  sin_departamento: Persona[];
  aprobacion_final: { id: string; nombres: string; rol: string }[];
};
/** Un cambio por confirmar: quién, a qué departamento y si queda como jefe. */
type Cambio = {
  persona: Persona;
  departamento: Departamento;
  comoJefe: boolean;
  quitaJefe: boolean;
  /** Departamentos de los que deja de ser jefe porque cambia de departamento. */
  dejaDeDirigir: string[];
};

/**
 * «Flujo de aprobación» (decisión del dueño, 23/11/2026): muestra quién aprueba en cada paso y deja cambiar a
 * una persona de departamento, o hacerla jefe, arrastrándola. Cada cambio se confirma antes de guardarse.
 */
export function FlujoAprobacion() {
  const q = useConsulta<Flujo>("flujo_aprobacion");
  const [buscar, setBuscar] = useState("");
  const [cambio, setCambio] = useState<Cambio>();
  const [moviendo, setMoviendo] = useState<Persona>();
  const deps = q.data?.departamentos ?? [];
  // Dónde está hoy cada persona (su departamento) y de qué departamentos es jefe. Un jefe no se repite en la lista
  // del departamento que dirige; si no aparece en ninguna lista, su departamento es el que dirige.
  type Lugar = { persona: Persona; depId: string | null; jefeDe: Set<string> };
  const donde = new Map<string, Lugar>();
  for (const d of deps)
    for (const p of d.personas) donde.set(p.id, { persona: p, depId: d.id, jefeDe: new Set() });
  for (const p of q.data?.sin_departamento ?? [])
    donde.set(p.id, { persona: p, depId: null, jefeDe: new Set() });
  for (const d of deps) {
    if (!d.jefe) continue;
    const lugar = donde.get(d.jefe.id) ?? {
      persona: d.jefe,
      depId: d.id,
      jefeDe: new Set<string>(),
    };
    lugar.jefeDe.add(d.id);
    donde.set(d.jefe.id, lugar);
  }
  const nombreDe = (id: string) => deps.find((d) => d.id === id)?.nombre ?? "";

  /** Arma el cambio que se va a confirmar, igual que lo hará el servidor (`mover_a_departamento`). */
  const pedir = (id: string, { departamento, comoJefe }: Destino) => {
    const actual = donde.get(id);
    if (!actual || !departamento) return;
    const { persona, depId, jefeDe } = actual;
    if (comoJefe && persona.rol !== "jefe") {
      toast.error(interpolar(flujo.necesitaRol, { nombre: persona.nombres }));
      return;
    }
    const yaDirige = jefeDe.has(departamento.id);
    if (comoJefe ? yaDirige : depId === departamento.id && !yaDirige) {
      toast.info(interpolar(flujo.mismo, { nombre: persona.nombres }));
      return;
    }
    // Si cambia de departamento, deja de ser jefe de los otros que dirigía (disparador de la ruta).
    const cambiaDep = depId !== departamento.id;
    setCambio({
      persona,
      departamento,
      comoJefe,
      quitaJefe: !comoJefe && yaDirige,
      dejaDeDirigir: cambiaDep
        ? [...jefeDe].filter((d) => d !== departamento.id).map(nombreDe)
        : [],
    });
  };

  const busca = buscar.trim().toLowerCase();
  const visibles = (lista: Persona[]) =>
    busca ? lista.filter((p) => `${p.nombres} ${p.codigo}`.toLowerCase().includes(busca)) : lista;

  return (
    <Pagina
      titulo={textos.titulos.flujo}
      subtitulo={textos.subtitulos.flujo}
      roles={rolesDe("/flujo-aprobacion")}
    >
      {q.error && <p role="alert">{errorAmigable(q.error)}</p>}
      {!q.data && !q.error && <Skeleton className="h-64 w-full" />}
      {q.data && (
        <>
          <PasosFlujo aprobadores={q.data.aprobacion_final} />
          <section aria-labelledby="titulo-tablero">
            <h2 id="titulo-tablero" className="text-lg font-bold">
              {flujo.tablero}
            </h2>
            <p className="mb-4 max-w-3xl text-muted-foreground">{flujo.tableroAyuda}</p>
            <div className="mb-5">
              <Buscador
                etiqueta={flujo.buscar}
                ayuda={flujo.buscarAyuda}
                valor={buscar}
                alCambiar={setBuscar}
              />
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {deps.map((d) => (
                <TarjetaDepartamento
                  key={d.id}
                  departamento={d}
                  personas={visibles(d.personas)}
                  alSoltar={pedir}
                  alMover={setMoviendo}
                />
              ))}
              {q.data.sin_departamento.length > 0 && (
                <TarjetaDepartamento
                  departamento={null}
                  personas={visibles(q.data.sin_departamento)}
                  alSoltar={() => undefined}
                  alMover={setMoviendo}
                />
              )}
            </div>
          </section>
        </>
      )}
      {moviendo && (
        <Formulario
          titulo={interpolar(flujo.moverA, { nombre: moviendo.nombres })}
          campos={[
            {
              clave: "departamento_id",
              titulo: flujo.destino,
              opciones: deps.map((d) => ({ valor: d.id, titulo: d.nombre })),
            },
            { clave: "como_jefe", titulo: flujo.comoJefe, tipo: "casilla", opcional: true },
          ]}
          nombre="mover_a_departamento"
          inicial={{
            departamento_id: donde.get(moviendo.id)?.depId ?? "",
            // Si ya es jefe de su departamento, la casilla viene marcada: desmarcarla le quita la jefatura.
            como_jefe: (() => {
              const l = donde.get(moviendo.id);
              return l?.depId && l.jefeDe.has(l.depId) ? "1" : "";
            })(),
          }}
          resumen={<p className="text-muted-foreground">{flujo.avisoMover}</p>}
          etiquetaEnviar={flujo.si}
          convertir={(v) => ({
            p_empleado_id: moviendo.id,
            p_departamento_id: v["departamento_id"],
            p_como_jefe: v["como_jefe"] === "1",
          })}
          exito={(v) =>
            interpolar(v["como_jefe"] === "1" ? flujo.hechoJefe : flujo.hecho, {
              nombre: moviendo.nombres,
              departamento: deps.find((d) => d.id === v["departamento_id"])?.nombre ?? "",
            })
          }
          alCerrar={() => setMoviendo(undefined)}
        />
      )}
      {cambio && (
        <Formulario
          titulo={textos.titulos.flujo}
          campos={[]}
          nombre="mover_a_departamento"
          etiquetaEnviar={flujo.si}
          resumen={
            <div>
              <p className="font-semibold">
                {interpolar(
                  cambio.quitaJefe
                    ? flujo.confirmarQuitarJefe
                    : cambio.comoJefe
                      ? flujo.confirmarJefe
                      : flujo.confirmarMover,
                  { nombre: cambio.persona.nombres, departamento: cambio.departamento.nombre },
                )}
              </p>
              {cambio.dejaDeDirigir.length > 0 && (
                <p className="font-medium">
                  {interpolar(flujo.dejaDeDirigir, {
                    departamentos: cambio.dejaDeDirigir.join(", "),
                  })}
                </p>
              )}
              <p className="text-muted-foreground">{flujo.avisoRuta}</p>
            </div>
          }
          convertir={() => ({
            p_empleado_id: cambio.persona.id,
            p_departamento_id: cambio.departamento.id,
            p_como_jefe: cambio.comoJefe,
          })}
          exito={interpolar(cambio.comoJefe ? flujo.hechoJefe : flujo.hecho, {
            nombre: cambio.persona.nombres,
            departamento: cambio.departamento.nombre,
          })}
          alCerrar={() => setCambio(undefined)}
        />
      )}
    </Pagina>
  );
}
