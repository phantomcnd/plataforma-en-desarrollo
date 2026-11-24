import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { listaSolicitudes } from "@/compartido/utilidades/permisos";
import type { Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { valor } from "@/compartido/utilidades/valor";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { CalendarRange, Check, X } from "lucide-react";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { Estado } from "@/compartido/componentes/Estado";
import { VisorAdjunto } from "@/compartido/componentes/VisorAdjunto";
import { presentarSolicitud } from "@/compartido/utilidades/solicitud";
import { LineaTiempo } from "../componentes/LineaTiempo";
import { pasosDeLaSolicitud } from "@/compartido/utilidades/pasosSolicitud";
const esencial = ["numero", "nombres", "tipo", "fecha_desde", "estado"];

export function Detalle({ id }: { id: string }) {
  const q = useConsulta<Fila>("detalle_solicitud", { p_solicitud_id: id });
  const resumen = useResumen();
  const [accion, setAccion] = useState("");
  const acciones = Array.isArray(q.data?.["acciones"]) ? q.data["acciones"].map(String) : [];
  const pasos = Array.isArray(q.data?.["pasos"]) ? q.data["pasos"] : [];
  const estado = String(q.data?.["estado"]);
  const datos = q.data && presentarSolicitud(q.data);
  const ayuda =
    estado in textos.tandaFinal.ayudaEstado
      ? textos.tandaFinal.ayudaEstado[estado as keyof typeof textos.tandaFinal.ayudaEstado]
      : "";
  const botones = (
    <>
      {acciones.includes("aprobar") && (
        <Button onClick={() => setAccion("aprobar")}>
          <Check aria-hidden="true" />
          {textos.acciones.aprobar}
        </Button>
      )}
      {acciones.includes("rechazar") && (
        <Button variant="peligro" onClick={() => setAccion("rechazar")}>
          <X aria-hidden="true" />
          {textos.acciones.rechazar}
        </Button>
      )}
    </>
  );
  const adjunto = typeof q.data?.["adjunto_path"] === "string" ? q.data["adjunto_path"] : "";
  return (
    <Pagina
      titulo={textos.titulos.detalle}
      subtitulo={textos.subtitulos.detalle}
      volver={
        q.data &&
        resumen.data &&
        listaSolicitudes(resumen.data.rol, q.data["empleado_id"] === resumen.data.funcionario_id)
      }
      // Solo aprobar o rechazar, y solo a quien le toca decidir (lo dice el servidor). Nadie anula: la solicitud
      // cumple su ciclo y cada decisión queda en «Decisiones de la solicitud».
      accion={botones}
    >
      {q.error ? (
        <p role="alert">{errorAmigable(q.error)}</p>
      ) : (
        // Dos paneles lado a lado (como la ficha): los datos y la ruta de la solicitud. Los botones están arriba,
        // junto a «Volver», para que todo se vea sin bajar la pantalla.
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-panel">
            <h2 className="mb-4 text-lg font-bold">{textos.detalle.datosSolicitud}</h2>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
              {[
                "numero",
                "nombres",
                "estado",
                "tipo",
                "fecha_desde",
                "fecha_hasta",
                "duracion",
                "destino",
                "motivo",
                "motivo_resolucion",
              ]
                // Como en Latacunga, solo lo que aplica: sin «Destino» en vacaciones ni «Motivo de la decisión»
                // mientras nadie decide. Lo esencial (número, persona, tipo, desde, estado) se muestra siempre.
                .filter((k) => esencial.includes(k) || (datos?.[k] != null && datos[k] !== ""))
                .map((k) => (
                  <div
                    key={k}
                    className={`min-w-0 ${k === "motivo" || k === "motivo_resolucion" ? "sm:col-span-full" : ""}`}
                  >
                    <dt className="text-muted-foreground">{etiqueta(k)}</dt>
                    <dd className="font-semibold break-words">
                      {k === "estado" ? (
                        <Estado valor={String(datos?.[k])} label={valor(datos?.[k])} />
                      ) : (
                        valor(datos?.[k])
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
            {(adjunto || q.data?.["planificacion_id"]) && (
              <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-4">
                {adjunto && <VisorAdjunto path={adjunto} bucket="adjuntos-solicitudes" />}
                {q.data?.["planificacion_id"] && (
                  <Button asChild variant="suave">
                    <Link to="/mis-solicitudes/planificacion">
                      <CalendarRange aria-hidden="true" />
                      {textos.tandaFinal.planificacion}
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </section>
          <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-panel">
            <h2 className="mb-4 text-lg font-bold">{textos.detalle.linea}</h2>
            {q.data && <LineaTiempo pasos={pasosDeLaSolicitud(q.data, pasos)} />}
            {(ayuda || q.data?.["sin_aprobador"] === true) && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {ayuda && <p className="text-muted-foreground">{ayuda}</p>}
                {q.data?.["sin_aprobador"] === true && (
                  <p role="status" className="font-semibold">
                    {textos.tandaFinal.sinAprobador}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}
      {accion && (
        <Formulario
          titulo={accion === "aprobar" ? textos.acciones.aprobar : textos.acciones.rechazar}
          campos={accion === "aprobar" ? [] : [{ clave: "motivo", tipo: "area" }]}
          nombre={accion === "aprobar" ? "aprobar_solicitud" : "rechazar_solicitud"}
          convertir={(v) =>
            accion === "aprobar"
              ? { p_solicitud_id: id }
              : { p_solicitud_id: id, p_motivo: v["motivo"] }
          }
          etiquetaEnviar={
            accion === "aprobar" ? textos.tandaFinal.siAprobar : textos.tandaFinal.rechazarSolicitud
          }
          exito={interpolar(
            accion === "aprobar"
              ? estado === "aprobada_jefe"
                ? textos.hecho.aprobadaFinal
                : textos.hecho.aprobadaPrimera
              : textos.hecho.rechazada,
            { nombre: valor(q.data?.["nombres"]) },
          )}
          resumen={accion === "aprobar" ? <p>{textos.tandaFinal.aprobarPregunta}</p> : undefined}
          alCerrar={() => setAccion("")}
        />
      )}
    </Pagina>
  );
}
