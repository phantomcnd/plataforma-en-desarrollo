import { useState } from "react";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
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
import { ElegirDepartamento } from "../componentes/ElegirDepartamento";
import { ElegirJefe } from "../componentes/ElegirJefe";
import { AprobadorJefes } from "../componentes/AprobadorJefes";
import { motivoNoJefe, puedeSerJefe } from "../componentes/reglas";
import {
  TarjetaDepartamento,
  type Departamento,
  type Destino,
  type Persona,
} from "../componentes/TarjetaDepartamento";

type Flujo = {
  departamentos: Departamento[];
  sin_departamento: Persona[];
  aprobacion_final: { id: string; nombres: string; rol: string; departamento?: string | null }[];
};
/** Un cambio por confirmar: quién, a qué departamento y si queda como jefe. */
type Cambio = {
  persona: Persona;
  departamento: Departamento;
  comoJefe: boolean;
  quitaJefe: boolean;
  /** Lo que pasa además (deja de dirigir otros departamentos, cambios de rol), en palabras, igual que en la 0062. */
  avisos: string[];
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
  const [eligiendo, setEligiendo] = useState<Departamento>();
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

  /** Arma el cambio que se va a confirmar, igual que lo hará el servidor (`mover_a_departamento`, 0062). */
  const pedir = (id: string, { departamento, comoJefe }: Destino) => {
    const actual = donde.get(id);
    if (!actual || !departamento) return;
    const { persona, depId, jefeDe } = actual;
    if (comoJefe && !puedeSerJefe(persona)) {
      toast.error(motivoNoJefe(persona));
      return;
    }
    const yaDirige = jefeDe.has(departamento.id);
    if (comoJefe ? yaDirige : depId === departamento.id && !yaDirige) {
      toast.info(interpolar(flujo.mismo, { nombre: persona.nombres }));
      return;
    }
    // Si cambia de departamento, deja de ser jefe de los otros que dirigía (disparador de la ruta).
    const cambiaDep = depId !== departamento.id;
    const otros = [...jefeDe].filter((d) => d !== departamento.id);
    const avisos: string[] = [];
    if (cambiaDep && otros.length)
      avisos.push(
        interpolar(flujo.dejaDeDirigir, { departamentos: otros.map(nombreDe).join(", ") }),
      );
    // Quitar la jefatura de alguien que estaba en otro departamento: el servidor también lo deja en este.
    if (!comoJefe && yaDirige && cambiaDep)
      avisos.push(
        interpolar(flujo.tambienPasa, {
          nombre: persona.nombres,
          departamento: departamento.nombre,
        }),
      );
    if (comoJefe && persona.rol === "funcionario")
      avisos.push(interpolar(flujo.pasaAJefe, { departamento: departamento.nombre }));
    // Deja de dirigir y no le queda ningún departamento: vuelve a Funcionario.
    if (!comoJefe && persona.rol === "jefe" && jefeDe.size > 0 && (cambiaDep || !otros.length))
      avisos.push(flujo.vuelveFuncionario);
    // El jefe al que se reemplaza vuelve a Funcionario si no dirige otro departamento.
    const anterior = comoJefe ? departamento.jefe : null;
    if (anterior && anterior.id !== persona.id) {
      const anteriorPersona = donde.get(anterior.id)?.persona ?? anterior;
      const textoAnterior =
        anteriorPersona.rol === "talento_humano"
          ? flujo.anteriorConservaTalentoHumano
          : (donde.get(anterior.id)?.jefeDe.size ?? 1) > 1
            ? flujo.anteriorSigue
            : flujo.anteriorVuelve;
      avisos.push(
        interpolar(textoAnterior, { nombre: anterior.nombres, departamento: departamento.nombre }),
      );
    }
    setCambio({ persona, departamento, comoJefe, quitaJefe: !comoJefe && yaDirige, avisos });
  };
  const candidatos = [...donde.values()]
    .filter((l) => puedeSerJefe(l.persona))
    .map((l) => ({
      persona: l.persona,
      departamento: l.depId ? nombreDe(l.depId) : flujo.sinDepartamento,
      dirige: [...l.jefeDe].map(nombreDe),
    }));

  /** «Quitar jefe»: el departamento queda sin jefe y la persona sigue en él (se pide confirmar). */
  const quitarJefe = (d: Departamento) => {
    if (d.jefe) pedir(d.jefe.id, { departamento: d, comoJefe: false });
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
          <AprobadorJefes />
          <section aria-labelledby="titulo-tablero">
            <h2 id="titulo-tablero" className="text-lg font-bold">
              {flujo.tablero}
            </h2>
            <p className="mb-4 max-w-3xl text-muted-foreground">{flujo.tableroAyuda}</p>
            <BarraFiltros>
              <Buscador
                etiqueta={flujo.buscar}
                ayuda={flujo.buscarAyuda}
                valor={buscar}
                alCambiar={setBuscar}
              />
            </BarraFiltros>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {deps.map((d) => (
                <TarjetaDepartamento
                  key={d.id}
                  departamento={d}
                  personas={visibles(d.personas)}
                  alSoltar={pedir}
                  alMover={setMoviendo}
                  alElegirJefe={setEligiendo}
                  alQuitarJefe={quitarJefe}
                />
              ))}
              {q.data.sin_departamento.length > 0 && (
                <TarjetaDepartamento
                  departamento={null}
                  personas={visibles(q.data.sin_departamento)}
                  alSoltar={() => undefined}
                  alMover={setMoviendo}
                  alElegirJefe={setEligiendo}
                  alQuitarJefe={quitarJefe}
                />
              )}
            </div>
          </section>
        </>
      )}
      {moviendo && (
        <ElegirDepartamento
          persona={moviendo}
          departamentos={deps}
          actual={donde.get(moviendo.id)?.depId ?? null}
          alElegir={(d) => {
            setMoviendo(undefined);
            pedir(moviendo.id, { departamento: d, comoJefe: false });
          }}
          alCerrar={() => setMoviendo(undefined)}
        />
      )}
      {eligiendo && (
        <ElegirJefe
          departamento={eligiendo}
          candidatos={candidatos}
          alElegir={(p) => {
            setEligiendo(undefined);
            pedir(p.id, { departamento: eligiendo, comoJefe: true });
          }}
          alCerrar={() => setEligiendo(undefined)}
        />
      )}
      {cambio && (
        <Formulario
          titulo={flujo.confirmarTitulo}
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
              {cambio.avisos.map((a) => (
                <p key={a} className="font-medium">
                  {a}
                </p>
              ))}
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
