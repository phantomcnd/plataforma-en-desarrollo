import type { ChangeEvent } from "react";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNativo } from "@/components/ui/select-nativo";
import { textos } from "@/compartido/textos/textos";
import { TODAS } from "@/compartido/datos/rpc";

export type Reporte =
  | "reporte_nomina"
  | "reporte_asistencia"
  | "reporte_indicadores"
  | "reporte_solicitudes"
  | "reporte_novedades";
export type FiltrosListado = {
  departamento: string;
  empleado: string;
  desde: string;
  hasta: string;
  estadoNomina: string;
  tipoPersonal: string;
  cargo: string;
  regimen: string;
  horario: string;
  ingresoDesde: string;
  ingresoHasta: string;
  soloNovedades: boolean;
  justificado: string;
  estadoSolicitud: string;
  tipoSolicitud: string;
  tipoPermiso: string;
  tipoNovedad: string;
  estadoNovedad: string;
};
type Props = {
  reporte: Reporte;
  filtros: FiltrosListado;
  alCambiar: (campo: keyof FiltrosListado, valor: string | boolean) => void;
  alLimpiar: () => void;
};
type Catalogo = Lista;
const useCatalogo = (p_catalogo: string, habilitado: boolean) =>
  useConsulta<Catalogo>("listar_catalogo", { p_catalogo, p_limite: TODAS }, habilitado);

export function FiltrosListados({ reporte, filtros: f, alCambiar, alLimpiar }: Props) {
  const rol = useResumen().data?.rol;
  const departamentos = useCatalogo("departamentos", rol !== undefined && rol !== "jefe");
  const cargos = useCatalogo("cargos", reporte === "reporte_nomina");
  const regimenes = useCatalogo("regimenes", reporte === "reporte_nomina");
  const horarios = useCatalogo("horarios", reporte === "reporte_nomina");
  const tiposPermiso = useCatalogo("tipos_permiso", reporte === "reporte_solicitudes");
  const tiposNovedad = useCatalogo("tipos_novedad", reporte === "reporte_novedades");
  const personas = useConsulta<Lista>("listar_personal", {
    p_limite: TODAS,
    ...(f.departamento ? { p_departamento_id: f.departamento } : {}),
  });
  const cambiar =
    (campo: keyof FiltrosListado) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      alCambiar(campo, e.target.value);

  return (
    <BarraFiltros>
      {rol !== undefined && rol !== "jefe" && (
        <CampoSuelto etiqueta={textos.panel.filtroDepartamento}>
          <SelectNativo value={f.departamento} onChange={cambiar("departamento")}>
            <option value="">{textos.panel.todosDepartamentos}</option>
            {(departamentos.data?.filas ?? []).map((x) => (
              <option key={String(x["id"])} value={String(x["id"])}>
                {String(x["nombre"])}
                {x["activo"] ? "" : " (inactivo)"}
              </option>
            ))}
          </SelectNativo>
        </CampoSuelto>
      )}
      <CampoSuelto etiqueta={textos.filtrosReportes.personal}>
        <SelectNativo value={f.empleado} onChange={cambiar("empleado")}>
          <option value="">{textos.filtrosReportes.todos}</option>
          {(personas.data?.filas ?? []).map((x) => (
            <option key={String(x["id"])} value={String(x["id"])}>
              {String(x["codigo"])} · {String(x["nombres"])}
            </option>
          ))}
        </SelectNativo>
      </CampoSuelto>

      {reporte === "reporte_nomina" ? (
        <>
          <CampoSuelto etiqueta={textos.filtrosReportes.ingresoDesde}>
            <Input
              type="date"
              value={f.ingresoDesde}
              max={f.ingresoHasta || undefined}
              onChange={cambiar("ingresoDesde")}
            />
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.filtrosReportes.ingresoHasta}>
            <Input
              type="date"
              value={f.ingresoHasta}
              min={f.ingresoDesde || undefined}
              onChange={cambiar("ingresoHasta")}
            />
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.panel.etiquetaEstado}>
            <SelectNativo value={f.estadoNomina} onChange={cambiar("estadoNomina")}>
              <option value="">{textos.panel.todosEstados}</option>
              <option value="activo">{textos.campos.activo}</option>
              <option value="inactivo">{textos.campos.inactivo}</option>
            </SelectNativo>
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.filtrosReportes.tipoPersonal}>
            <SelectNativo value={f.tipoPersonal} onChange={cambiar("tipoPersonal")}>
              <option value="">{textos.filtrosReportes.todosTipos}</option>
              <option value="administrativo">{textos.tipos.administrativo}</option>
              <option value="operativo">{textos.tipos.operativo}</option>
            </SelectNativo>
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.campos.cargo}>
            <SelectNativo value={f.cargo} onChange={cambiar("cargo")}>
              <option value="">{textos.filtrosReportes.todosCargos}</option>
              {(cargos.data?.filas ?? []).map((x) => (
                <option key={String(x["id"])} value={String(x["nombre"])}>
                  {String(x["nombre"])}
                </option>
              ))}
            </SelectNativo>
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.filtrosReportes.regimen}>
            <SelectNativo value={f.regimen} onChange={cambiar("regimen")}>
              <option value="">{textos.filtrosReportes.todosRegimenes}</option>
              {(regimenes.data?.filas ?? []).map((x) => (
                <option key={String(x["id"])} value={String(x["id"])}>
                  {String(x["nombre"])}
                </option>
              ))}
            </SelectNativo>
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.filtrosReportes.horario}>
            <SelectNativo value={f.horario} onChange={cambiar("horario")}>
              <option value="">{textos.filtrosReportes.todosHorarios}</option>
              {(horarios.data?.filas ?? []).map((x) => (
                <option key={String(x["id"])} value={String(x["id"])}>
                  {String(x["nombre"])}
                  {x["activo"] ? "" : " (inactivo)"}
                </option>
              ))}
            </SelectNativo>
          </CampoSuelto>
        </>
      ) : (
        <>
          <CampoSuelto etiqueta={textos.campos.fecha_desde}>
            <Input type="date" value={f.desde} max={f.hasta} onChange={cambiar("desde")} />
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.campos.fecha_hasta}>
            <Input type="date" value={f.hasta} min={f.desde} onChange={cambiar("hasta")} />
          </CampoSuelto>
        </>
      )}

      {reporte === "reporte_asistencia" && (
        <>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={f.soloNovedades}
              onChange={(e) => alCambiar("soloNovedades", e.target.checked)}
            />
            {textos.filtrosReportes.soloNovedades}
          </label>
          <CampoSuelto etiqueta={textos.filtrosReportes.justificacion}>
            <SelectNativo value={f.justificado} onChange={cambiar("justificado")}>
              <option value="">{textos.filtrosReportes.todasJustificaciones}</option>
              <option value="justificada">{textos.filtrosReportes.justificadas}</option>
              <option value="sin_justificar">{textos.filtrosReportes.sinJustificar}</option>
            </SelectNativo>
          </CampoSuelto>
        </>
      )}
      {reporte === "reporte_solicitudes" && (
        <>
          <CampoSuelto etiqueta={textos.panel.etiquetaEstado}>
            <SelectNativo value={f.estadoSolicitud} onChange={cambiar("estadoSolicitud")}>
              <option value="">{textos.panel.todosEstados}</option>
              <option value="pendiente">{textos.estados.pendiente}</option>
              <option value="aprobada_jefe">{textos.estados.aprobada_jefe}</option>
              <option value="aprobada">{textos.estados.aprobada}</option>
              <option value="rechazada">{textos.estados.rechazada}</option>
              <option value="anulada">{textos.estados.anulada}</option>
            </SelectNativo>
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.filtrosReportes.solicitud}>
            <SelectNativo value={f.tipoSolicitud} onChange={cambiar("tipoSolicitud")}>
              <option value="">{textos.filtrosReportes.todasSolicitudes}</option>
              <option value="vacaciones">{textos.tipos.vacaciones}</option>
              <option value="permiso_personal">{textos.tipos.permiso_personal}</option>
              <option value="permiso_institucional">{textos.tipos.permiso_institucional}</option>
              <option value="justificacion">{textos.tipos.justificacion}</option>
            </SelectNativo>
          </CampoSuelto>
          {f.tipoSolicitud.startsWith("permiso_") && (
            <CampoSuelto etiqueta={textos.campos.tipo_permiso_id}>
              <SelectNativo value={f.tipoPermiso} onChange={cambiar("tipoPermiso")}>
                <option value="">{textos.filtrosReportes.todosPermisos}</option>
                {(tiposPermiso.data?.filas ?? []).map((x) => (
                  <option key={String(x["id"])} value={String(x["id"])}>
                    {String(x["nombre"])}
                  </option>
                ))}
              </SelectNativo>
            </CampoSuelto>
          )}
        </>
      )}
      {reporte === "reporte_novedades" && (
        <>
          <CampoSuelto etiqueta={textos.filtrosReportes.tipoNovedad}>
            <SelectNativo value={f.tipoNovedad} onChange={cambiar("tipoNovedad")}>
              <option value="">{textos.filtrosReportes.todasNovedades}</option>
              {(tiposNovedad.data?.filas ?? []).map((x) => (
                <option key={String(x["id"])} value={String(x["id"])}>
                  {String(x["nombre"])}
                </option>
              ))}
            </SelectNativo>
          </CampoSuelto>
          <CampoSuelto etiqueta={textos.panel.etiquetaEstado}>
            <SelectNativo value={f.estadoNovedad} onChange={cambiar("estadoNovedad")}>
              <option value="">{textos.panel.todosEstados}</option>
              <option value="pendiente">{textos.estados.pendiente}</option>
              <option value="aprobado">{textos.estados.aprobado}</option>
              <option value="rechazado">{textos.estados.rechazado}</option>
            </SelectNativo>
          </CampoSuelto>
        </>
      )}
      <Button variant="outline" onClick={alLimpiar}>
        {textos.panel.quitarFiltros}
      </Button>
    </BarraFiltros>
  );
}
