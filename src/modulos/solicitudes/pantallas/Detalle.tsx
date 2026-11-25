import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { esGestion, listaSolicitudes } from "@/compartido/utilidades/permisos";
import type { Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { valor } from "@/compartido/utilidades/valor";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { CalendarRange, Check, X } from "lucide-react";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { Estado } from "@/compartido/componentes/Estado";
import { VisorAdjunto } from "@/compartido/componentes/VisorAdjunto";
import {
  mensajeAprobacion,
  consecuenciaAprobar,
  presentarSolicitud,
} from "@/compartido/utilidades/solicitud";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorReintento } from "@/compartido/componentes/ErrorReintento";
import { useTiempoAgotado } from "@/compartido/utilidades/useTiempoAgotado";
import { LineaTiempo } from "../componentes/LineaTiempo";
import { pasosDeLaSolicitud } from "@/compartido/utilidades/pasosSolicitud";
const esencial = ["numero", "nombres", "tipo", "fecha_desde", "estado"];

export function Detalle({ id }: { id: string }) {
  const q = useConsulta<Fila>("detalle_solicitud", { p_solicitud_id: id });
  const resumen = useResumen();
  const [accion, setAccion] = useState("");
  const acciones = Array.isArray(q.data?.["acciones"]) ? q.data["acciones"].map(String) : [];
  const pasos = Array.isArray(q.data?.["pasos"]) ? q.data["pasos"] : [];
  const { agotado, reiniciar } = useTiempoAgotado(q.isPending);
  const estado = String(q.data?.["estado"]);
  // La primera aprobación la dio quien cubría al jefe (lo dice el servidor en cada paso): el estado no debe decir «por jefe».
  const primeraSuplente =
    estado === "aprobada_jefe" &&
    pasos.some((p) => {
      const f = (typeof p === "object" && p !== null ? p : {}) as Fila;
      return f["etapa"] === "primera" && f["como_suplente"] === true;
    });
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
  // Quién sigue si se aprueba: lo dice el servidor (`requiere_primera`), no se adivina por el estado.
  // TH/Admin solo aparece como suplente si no es la persona designada para esta solicitud.
  const enLugarDelJefe =
    esGestion(resumen.data?.rol) && q.data?.["soy_aprobador_designado"] !== true;
  const aprobarTexto = q.data ? consecuenciaAprobar(q.data, enLugarDelJefe) : "";
  const sinPrimera = estado === "pendiente" && q.data?.["requiere_primera"] === false;
  const adjunto = typeof q.data?.["adjunto_path"] === "string" ? q.data["adjunto_path"] : "";
  return (
    <Pagina
      titulo={textos.titulos.detalle}
      subtitulo={textos.subtitulos.detalle}
      volver={
        q.data &&
        resumen.data &&
        (q.data["empleado_id"] === resumen.data.funcionario_id
          ? listaSolicitudes(resumen.data.rol, true)
          : resumen.data.puede_aprobar_jefes
            ? "/por-aprobar"
            : listaSolicitudes(resumen.data.rol, false))
      }
      // Solo aprobar o rechazar, y solo a quien le toca decidir (lo dice el servidor). Nadie anula: la solicitud
      // cumple su ciclo y cada decisión queda en «Decisiones de la solicitud».
      accion={botones}
    >
      {q.error || agotado ? (
        <ErrorReintento
          mensaje={q.error ? errorAmigable(q.error) : textos.errores.ERROR_CONEXION}
          alReintentar={() => {
            reiniciar();
            void q.refetch();
          }}
        />
      ) : q.isPending ? (
        <div role="status" aria-busy="true" className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <span className="sr-only">{textos.panel.cargandoLista}</span>
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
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
                        <Estado
                          valor={String(datos?.[k])}
                          label={
                            primeraSuplente
                              ? textos.detalle.estadoPrimeraSuplente
                              : valor(datos?.[k])
                          }
                        />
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
            {(ayuda || sinPrimera || primeraSuplente || q.data?.["sin_aprobador"] === true) && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {sinPrimera && (
                  <p className="font-semibold">
                    {q.data?.["sin_jefe"] === true
                      ? textos.detalle.sinJefeAviso
                      : textos.detalle.sinPrimeraAviso}
                  </p>
                )}
                {ayuda && <p className="text-muted-foreground">{ayuda}</p>}
                {primeraSuplente && (
                  <p className="text-muted-foreground">{textos.detalle.primeraSuplenteAyuda}</p>
                )}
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
          exito={(_, respuesta) =>
            accion === "aprobar"
              ? mensajeAprobacion(respuesta, valor(q.data?.["nombres"]), enLugarDelJefe)
              : interpolar(textos.hecho.rechazada, { nombre: valor(q.data?.["nombres"]) })
          }
          resumen={
            accion === "aprobar" ? (
              <div className="grid gap-1">
                <p>{textos.tandaFinal.aprobarPregunta}</p>
                {aprobarTexto && <p className="text-muted-foreground">{aprobarTexto}</p>}
              </div>
            ) : undefined
          }
          alCerrar={() => setAccion("")}
        />
      )}
    </Pagina>
  );
}
