import { useState } from "react";
import { toast } from "sonner";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { valor } from "@/compartido/utilidades/valor";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import type { Fila, Lista } from "@/compartido/datos/rpc";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { EditarFicha } from "../componentes/EditarFicha";
import { useCrearAcceso } from "../datos/acceso";
import { VisorAdjunto } from "@/compartido/componentes/VisorAdjunto";
export function Ficha({ id }: { id?: string }) {
  const resumen = useResumen();
  const eid = id ?? resumen.data?.funcionario_id;
  const propia = !id || id === resumen.data?.funcionario_id;
  const q = useConsulta<Fila>("ficha_personal", eid ? { p_empleado_id: eid } : {}, Boolean(eid));
  const esJefe = resumen.data?.rol === "jefe" && eid !== resumen.data.funcionario_id;
  const saldo = useConsulta<Fila>(
    "saldo_vacaciones",
    { p_funcionario_id: eid },
    Boolean(eid && !esJefe),
  );
  const [tab, setTab] = useState("datos");
  const [pagina, setPagina] = useState(1);
  const [accion, setAccion] = useState("");
  const historial = useConsulta<Lista>(
    "historial_expediente",
    { p_empleado_id: eid, p_desplazamiento: (pagina - 1) * 25 },
    Boolean(eid && tab === "historial"),
  );
  const novedades = useConsulta<Lista>(
    "listar_novedades",
    { p_empleado_id: eid },
    Boolean(eid && tab === "novedades"),
  );
  const documentos = useConsulta<Lista>(
    "documentos_expediente",
    { p_empleado_id: eid },
    Boolean(eid && tab === "documentos"),
  );
  const esTH = ["administrador", "talento_humano"].includes(resumen.data?.rol ?? "");
  const crearAcceso = useCrearAcceso();
  const [dandoAcceso, setDandoAcceso] = useState(false);
  const darAcceso = async () => {
    if (!eid) return;
    setDandoAcceso(true);
    try {
      await crearAcceso({ empleadoId: eid });
      toast.success(interpolar(textos.hecho.accesoCreado, { nombre: valor(q.data?.["nombres"]) }));
    } catch (e) {
      toast.error(errorAmigable(e));
    } finally {
      setDandoAcceso(false);
    }
  };
  return (
    <Pagina
      titulo={propia ? textos.titulos.ficha : textos.titulos.fichaDe}
      subtitulo={propia ? textos.subtitulos.ficha : textos.subtitulos.fichaDe}
    >
      {!eid ? (
        <p>{textos.sistema.cuentaSinFicha}</p>
      ) : q.error ? (
        <p role="alert">{errorAmigable(q.error)}</p>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            {(esJefe
              ? ["datos", "novedades"]
              : ["datos", "vacaciones", "novedades", "historial", "documentos"]
            ).map((t) => (
              <Button
                key={t}
                variant={t === tab ? "default" : "outline"}
                aria-pressed={t === tab}
                onClick={() => {
                  setTab(t);
                  setPagina(1);
                }}
              >
                {t === "novedades"
                  ? textos.titulos.novedades
                  : t === "historial"
                    ? textos.detalle.historial
                    : t === "documentos"
                      ? textos.detalle.documentos
                      : t === "vacaciones"
                        ? textos.detalle.vacaciones
                        : textos.detalle.datos}
              </Button>
            ))}
          </div>
          {tab === "datos" && (
            <dl className="grid gap-5 md:grid-cols-2">
              {Object.entries(q.data ?? {})
                .filter(([k]) =>
                  [
                    "codigo",
                    "nombres",
                    "cargo",
                    "departamento",
                    "tipo_personal",
                    "fecha_ingreso",
                    "tipo_documento",
                    "documento",
                    "correo",
                  ].includes(k),
                )
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-muted-foreground">{etiqueta(k)}</dt>
                    <dd className="font-semibold">{valor(v)}</dd>
                  </div>
                ))}
            </dl>
          )}
          {tab === "vacaciones" && (
            <div>
              <p>
                {textos.campos.saldo}: {valor(saldo.data?.["saldo"])}
              </p>
              <p>
                {textos.campos.disponible}: {valor(saldo.data?.["disponible"])}
              </p>
              {esTH && (
                <Button className="mt-4" onClick={() => setAccion("ajuste")}>
                  {textos.comun.ajuste}
                </Button>
              )}
            </div>
          )}
          {tab === "historial" && (
            <TablaDatos
              consulta={historial}
              columnas={["creado", "quien", "accion", "motivo"]}
              pagina={pagina}
              alPagina={setPagina}
            />
          )}
          {tab === "novedades" && (
            <TablaDatos
              consulta={novedades}
              columnas={
                esJefe
                  ? ["fecha_desde", "fecha_hasta", "tipo"]
                  : ["fecha_desde", "fecha_hasta", "tipo", "descripcion"]
              }
              pagina={pagina}
              alPagina={setPagina}
              accion={
                !esJefe
                  ? (f) =>
                      typeof f["adjunto_path"] === "string" ? (
                        <VisorAdjunto path={f["adjunto_path"]} bucket="adjuntos-novedades" />
                      ) : null
                  : undefined
              }
            />
          )}
          {tab === "documentos" && (
            <TablaDatos
              consulta={documentos}
              columnas={["tipo", "fecha_desde"]}
              pagina={pagina}
              alPagina={setPagina}
            />
          )}
          {esTH && (
            <div className="mt-8 flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setAccion("editar")}>
                {textos.comun.editarFicha}
              </Button>
              {q.data?.["activo"] && !q.data["usuario_id"] && (
                <Button variant="outline" disabled={dandoAcceso} onClick={darAcceso}>
                  {dandoAcceso ? textos.comun.enviando : textos.comun.crearAcceso}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => setAccion(q.data?.["activo"] ? "baja" : "reactivar")}
              >
                {q.data?.["activo"] ? textos.comun.baja : textos.comun.reactivar}
              </Button>
            </div>
          )}
        </>
      )}
      {accion === "editar" && q.data && (
        <EditarFicha ficha={q.data} alCerrar={() => setAccion("")} />
      )}
      {accion && accion !== "editar" && (
        <Formulario
          titulo={
            accion === "ajuste"
              ? textos.comun.ajuste
              : accion === "baja"
                ? textos.comun.baja
                : textos.comun.reactivar
          }
          campos={
            accion === "ajuste"
              ? [
                  { clave: "dias", tipo: "number" },
                  { clave: "fecha_corte", tipo: "date" },
                  { clave: "motivo", tipo: "area" },
                ]
              : accion === "baja"
                ? [
                    { clave: "fecha", tipo: "date" },
                    { clave: "motivo", tipo: "area" },
                  ]
                : [{ clave: "motivo", tipo: "area" }]
          }
          nombre={
            accion === "ajuste"
              ? "registrar_ajuste_saldo"
              : accion === "baja"
                ? "dar_baja_funcionario"
                : "reactivar_funcionario"
          }
          convertir={(v) =>
            accion === "ajuste"
              ? {
                  p_empleado_id: eid,
                  p_tipo: "inicial",
                  p_dias: Number(v["dias"]),
                  p_fecha_corte: v["fecha_corte"],
                  p_motivo: v["motivo"],
                }
              : accion === "baja"
                ? { p_empleado_id: eid, p_fecha_baja: v["fecha"], p_motivo: v["motivo"] }
                : { p_empleado_id: eid, p_motivo: v["motivo"] }
          }
          exito={interpolar(
            accion === "ajuste"
              ? textos.hecho.saldo
              : accion === "baja"
                ? textos.hecho.baja
                : textos.hecho.reactivada,
            { nombre: valor(q.data?.["nombres"]) },
          )}
          alCerrar={() => setAccion("")}
        />
      )}
    </Pagina>
  );
}
