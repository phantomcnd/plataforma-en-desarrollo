import { useState } from "react";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { esGestion } from "@/compartido/utilidades/permisos";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { valor } from "@/compartido/utilidades/valor";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import type { Fila, Lista } from "@/compartido/datos/rpc";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { presentarHistorial } from "@/compartido/utilidades/historial";
import { Trash2, UserCheck, UserMinus } from "lucide-react";
import { EditarFicha } from "../componentes/EditarFicha";
import { EliminarPersona } from "../componentes/EliminarPersona";
import { FichaDatos } from "../componentes/FichaDatos";
import { FichaEncabezado } from "../componentes/FichaEncabezado";
import { AjusteSaldo } from "../componentes/AjusteSaldo";
import { CambiarClave } from "../componentes/CambiarClave";
import { Pestanas } from "@/compartido/componentes/Pestanas";
import { VisorAdjunto } from "@/compartido/componentes/VisorAdjunto";
import { AvisoParametros } from "@/compartido/componentes/AvisoParametros";
import { POR_PAGINA } from "@/compartido/datos/rpc";
export function Ficha({ id, pestana }: { id?: string; pestana?: string | undefined }) {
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
  // Sin parámetros de vacaciones el saldo no se calcula: se dice por qué.
  const sinParametros = saldo.data?.["estado"] === "sin_parametros";
  const [tab, setTab] = useState(pestana ?? "datos");
  const [pagina, setPagina] = useState(1);
  const [accion, setAccion] = useState("");
  const historial = useConsulta<Lista>(
    "historial_expediente",
    { p_empleado_id: eid, p_desplazamiento: (pagina - 1) * POR_PAGINA },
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
  const esTH = esGestion(resumen.data?.rol);
  const esAdminFicha = resumen.data?.rol === "administrador";
  return (
    <Pagina
      titulo={propia ? textos.titulos.ficha : textos.titulos.fichaDe}
      subtitulo={propia ? textos.subtitulos.ficha : textos.subtitulos.fichaDe}
      // «Mi ficha» está en el menú; la ficha de otra persona vuelve a su lista.
      volver={id ? (resumen.data?.rol === "jefe" ? "/mi-equipo" : "/personal") : undefined}
    >
      {!eid ? (
        <p>{textos.sistema.cuentaSinFicha}</p>
      ) : q.error ? (
        <p role="alert">{errorAmigable(q.error)}</p>
      ) : (
        <>
          {q.data && (
            <FichaEncabezado ficha={q.data}>
              {propia && <CambiarClave />}
              {esTH && (
                <>
                  <Button onClick={() => setAccion("editar")}>{textos.comun.editarFicha}</Button>
                  {esAdminFicha && !q.data["usuario_id"] && (
                    <Button variant="peligro" onClick={() => setAccion("eliminar")}>
                      <Trash2 aria-hidden="true" />
                      {textos.comun.eliminar}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => setAccion(q.data?.["activo"] ? "baja" : "reactivar")}
                  >
                    {q.data?.["activo"] ? (
                      <UserMinus aria-hidden="true" />
                    ) : (
                      <UserCheck aria-hidden="true" />
                    )}
                    {q.data?.["activo"] ? textos.comun.baja : textos.comun.reactivar}
                  </Button>
                </>
              )}
            </FichaEncabezado>
          )}
          <Pestanas
            opciones={(esJefe
              ? ["datos", "novedades"]
              : ["datos", "vacaciones", "novedades", "historial", "documentos"]
            ).map((t) => ({
              valor: t,
              titulo:
                t === "novedades"
                  ? textos.titulos.novedades
                  : t === "historial"
                    ? textos.detalle.historial
                    : t === "documentos"
                      ? textos.detalle.documentos
                      : t === "vacaciones"
                        ? textos.detalle.vacaciones
                        : textos.detalle.datos,
            }))}
            valor={tab}
            alCambiar={(t) => {
              setTab(t);
              setPagina(1);
            }}
          />
          {tab === "datos" && q.data && <FichaDatos ficha={q.data} />}
          {tab === "vacaciones" && (
            <div>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {(["ganados", "tomados", "saldo", "disponible"] as const).map((k) => (
                  <div key={k} className="rounded-lg border border-border bg-card p-5 shadow-panel">
                    <p className="text-muted-foreground">
                      {k === "ganados" || k === "tomados" ? textos.panel[k] : etiqueta(k)}
                    </p>
                    <p className="mt-1 font-display text-3xl font-extrabold">
                      {sinParametros ? textos.panel.saldoSinCalcular : valor(saldo.data?.[k])}
                    </p>
                  </div>
                ))}
              </div>
              {saldo.data?.["fecha_base"] && (
                <p className="mt-4 max-w-3xl text-muted-foreground">
                  {interpolar(textos.panel.saldoComo, {
                    n: valor(saldo.data["por_mes"]),
                    fecha: valor(saldo.data["fecha_base"]),
                  })}
                </p>
              )}
              {sinParametros && (
                <div className="mt-4">
                  <AvisoParametros esTH={esTH} />
                </div>
              )}
              {esTH && !propia && saldo.data && !sinParametros && (
                <Button className="mt-4" onClick={() => setAccion("ajuste")}>
                  {textos.comun.correccion}
                </Button>
              )}
            </div>
          )}
          {tab === "historial" && (
            <TablaDatos
              consulta={{
                data: historial.data && {
                  ...historial.data,
                  filas: historial.data.filas.map(presentarHistorial),
                },
                isPending: historial.isPending,
                error: historial.error,
                refetch: historial.refetch,
              }}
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
        </>
      )}
      {accion === "eliminar" && q.data && (
        <EliminarPersona ficha={q.data} alCerrar={() => setAccion("")} />
      )}
      {accion === "editar" && q.data && (
        <EditarFicha ficha={q.data} alCerrar={() => setAccion("")} />
      )}
      {accion === "ajuste" && q.data && (
        <AjusteSaldo ficha={q.data} alCerrar={() => setAccion("")} />
      )}
      {(accion === "baja" || accion === "reactivar") && (
        <Formulario
          titulo={accion === "baja" ? textos.comun.baja : textos.comun.reactivar}
          campos={
            accion === "baja"
              ? [
                  {
                    clave: "fecha",
                    tipo: "date",
                    minimo:
                      typeof q.data?.["fecha_ingreso"] === "string"
                        ? q.data["fecha_ingreso"]
                        : undefined,
                  },
                  { clave: "motivo", tipo: "area" },
                ]
              : [{ clave: "motivo", tipo: "area" }]
          }
          nombre={accion === "baja" ? "dar_baja_funcionario" : "reactivar_funcionario"}
          convertir={(v) =>
            accion === "baja"
              ? { p_empleado_id: eid, p_fecha_baja: v["fecha"], p_motivo: v["motivo"] }
              : { p_empleado_id: eid, p_motivo: v["motivo"] }
          }
          exito={interpolar(accion === "baja" ? textos.hecho.baja : textos.hecho.reactivada, {
            nombre: valor(q.data?.["nombres"]),
          })}
          alCerrar={() => setAccion("")}
        />
      )}
    </Pagina>
  );
}
