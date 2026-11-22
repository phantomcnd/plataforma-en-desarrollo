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
  return (
    <Pagina
      titulo={textos.titulos.detalle}
      subtitulo={textos.subtitulos.detalle}
      volver={
        q.data &&
        resumen.data &&
        listaSolicitudes(resumen.data.rol, q.data["empleado_id"] === resumen.data.funcionario_id)
      }
    >
      {q.error ? (
        <p role="alert">{errorAmigable(q.error)}</p>
      ) : (
        <>
          <dl className="grid gap-4 md:grid-cols-2">
            {[
              "numero",
              "nombres",
              "tipo",
              "fecha_desde",
              "fecha_hasta",
              "duracion",
              "estado",
              "motivo",
              "motivo_resolucion",
              "destino",
            ]
              // Como en Latacunga, solo lo que aplica: sin «Destino» en vacaciones ni «Motivo de la decisión»
              // mientras nadie decide. Lo esencial (número, persona, tipo, desde, estado) se muestra siempre.
              .filter((k) => esencial.includes(k) || (datos?.[k] != null && datos[k] !== ""))
              .map((k) => (
                <div key={k}>
                  <dt className="text-muted-foreground">{etiqueta(k)}</dt>
                  <dd>
                    {k === "estado" ? (
                      <Estado valor={String(datos?.[k])} label={valor(datos?.[k])} />
                    ) : (
                      valor(datos?.[k])
                    )}
                  </dd>
                </div>
              ))}
          </dl>
          {ayuda && <p className="my-4 text-muted-foreground">{ayuda}</p>}
          {q.data?.["sin_aprobador"] === true && (
            <p role="status" className="my-4 font-semibold">
              {textos.tandaFinal.sinAprobador}
            </p>
          )}
          {typeof q.data?.["adjunto_path"] === "string" && (
            <VisorAdjunto path={q.data["adjunto_path"]} bucket="adjuntos-solicitudes" />
          )}
          {q.data?.["planificacion_id"] && (
            <Button asChild variant="suave">
              <Link to="/mis-solicitudes/planificacion">
                <CalendarRange aria-hidden="true" />
                {textos.tandaFinal.planificacion}
              </Link>
            </Button>
          )}
          <h2 className="mt-8 mb-4 text-xl font-bold">{textos.detalle.linea}</h2>
          <ol className="space-y-4 border-l-2 border-turquoise pl-5">
            {pasos.map((p, i) => {
              const f = typeof p === "object" && p !== null && !Array.isArray(p) ? p : {};
              return (
                <li key={i}>
                  <strong>
                    {f["etapa"] === "primera"
                      ? textos.detalle.primera
                      : f["etapa"] === "final"
                        ? textos.detalle.final
                        : textos.detalle.anulacion}
                  </strong>
                  <p>
                    {valor(f["nombre"])} · {valor(f["fecha"])}
                  </p>
                  <p>{valor(f["motivo"])}</p>
                </li>
              );
            })}
          </ol>
          {/* Solo aprobar o rechazar, y solo a quien le toca decidir (lo dice el servidor). Nadie anula: la solicitud
              cumple su ciclo y cada decisión queda en «Decisiones de la solicitud». */}
          <div className="mt-6 flex flex-wrap gap-3">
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
          </div>
        </>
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
