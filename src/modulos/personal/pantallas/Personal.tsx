import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario } from "@/compartido/componentes/Formulario";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { SelectNativo } from "@/components/ui/select-nativo";
import { Button } from "@/components/ui/button";
import { Eye, FileSpreadsheet, Palmtree } from "lucide-react";
import { Buscador } from "@/compartido/componentes/Buscador";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { ErrorServidor, POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { useCrearAcceso } from "../datos/acceso";
import { useCamposFicha } from "../componentes/useCamposFicha";
import { rolesDe } from "@/compartido/utilidades/permisos";

type Existente = { id: string; codigo: string; nombres: string } | null;

export function Personal({ equipo = false }: { equipo?: boolean }) {
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [estado, setEstado] = useState("");
  const [ejemplo, setEjemplo] = useState(false);
  const [documento, setDocumento] = useState("");
  const esAdmin = useResumen().data?.rol === "administrador";
  const [nueva, setNueva] = useState(false);
  const campos = useCamposFicha(true);
  const crearAcceso = useCrearAcceso();
  const departamentos = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "departamentos",
    p_limite: TODAS,
  });
  const q = useConsulta<Lista>("listar_personal", {
    p_buscar: buscar,
    p_desplazamiento: (pagina - 1) * POR_PAGINA,
    p_mostrar_ejemplo: ejemplo,
    ...(departamento ? { p_departamento_id: departamento } : {}),
    ...(estado ? { p_estado: estado } : {}),
  });
  // «Ya existe»: al escribir el documento de una persona nueva se avisa si ya está registrada.
  const existente = useConsulta<Existente>(
    "persona_por_documento",
    { p_documento: documento },
    nueva && documento.length >= 8,
  ).data;
  const cambiarFiltro = (poner: (v: string) => void) => (v: string) => {
    poner(v);
    setPagina(1);
  };
  const hayFiltros = Boolean(buscar || departamento || estado);
  const quitarFiltros = () => {
    setBuscar("");
    setDepartamento("");
    setEstado("");
    setPagina(1);
  };
  // Guarda la ficha y le da acceso con el correo y el documento. Si el acceso falla, la ficha ya
  // quedó guardada: se avisa y el modal se cierra para no intentar guardarla dos veces.
  const guardar = async (datos: Record<string, unknown>) => {
    const p = (datos["p_datos"] ?? {}) as Record<string, string>;
    const r = await crearAcceso({ datos: p });
    const nombre = p["nombres"] ?? "";
    if (r.error)
      toast.warning(
        interpolar(textos.hecho.fichaSinAcceso, {
          nombre,
          motivo: errorAmigable(new ErrorServidor(r.error)),
        }),
      );
    else toast.success(interpolar(textos.hecho.personaConAcceso, { nombre }));
    return r;
  };
  return (
    <Pagina
      titulo={equipo ? textos.titulos.equipo : textos.titulos.personal}
      subtitulo={equipo ? textos.subtitulos.equipo : textos.subtitulos.personal}
      roles={rolesDe(equipo ? "/mi-equipo" : "/personal")}
      accion={!equipo && <Button onClick={() => setNueva(true)}>{textos.comun.nueva}</Button>}
    >
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Buscador
          etiqueta={textos.comun.buscar}
          ayuda={equipo ? textos.panel.buscarAyuda : textos.panel.buscarAyudaDocumento}
          valor={buscar}
          alCambiar={cambiarFiltro(setBuscar)}
        />
        {!equipo && (
          <CampoSuelto etiqueta={textos.panel.filtroDepartamento}>
            <SelectNativo
              value={departamento}
              onChange={(e) => cambiarFiltro(setDepartamento)(e.target.value)}
            >
              <option value="">{textos.panel.todosDepartamentos}</option>
              {(departamentos.data?.filas ?? [])
                .filter((f) => f["activo"])
                .map((f) => (
                  <option key={String(f["id"])} value={String(f["id"])}>
                    {String(f["nombre"])}
                  </option>
                ))}
            </SelectNativo>
          </CampoSuelto>
        )}
        <CampoSuelto etiqueta={textos.panel.etiquetaEstado}>
          <SelectNativo value={estado} onChange={(e) => cambiarFiltro(setEstado)(e.target.value)}>
            <option value="">{textos.panel.todosEstados}</option>
            <option value="activo">{textos.campos.activo}</option>
            <option value="inactivo">{textos.campos.inactivo}</option>
          </SelectNativo>
        </CampoSuelto>
        {!equipo && (
          <>
            <Button asChild variant="suave">
              <Link to="/personal/importar">
                <FileSpreadsheet aria-hidden="true" />
                {textos.importacion.titulo}
              </Link>
            </Button>
            <Button asChild variant="suave">
              <Link to="/personal/importar-saldos">
                <Palmtree aria-hidden="true" />
                {textos.importacion.saldosBoton}
              </Link>
            </Button>
            {esAdmin && (
              <label>
                <input
                  type="checkbox"
                  checked={ejemplo}
                  onChange={(e) => {
                    setEjemplo(e.target.checked);
                    setPagina(1);
                  }}
                />
                {textos.comun.ejemplo}
              </label>
            )}
          </>
        )}
      </div>
      <TablaDatos
        consulta={q}
        columnas={[
          "codigo",
          "nombres",
          "cargo",
          "departamento",
          "tipo_personal",
          "estado",
          ...(equipo ? [] : ["tiene_acceso"]),
        ]}
        pagina={pagina}
        alPagina={setPagina}
        alQuitarFiltros={hayFiltros ? quitarFiltros : undefined}
        accion={(f) => (
          <Button asChild variant="outline">
            <Link to="/personal/$id" params={{ id: String(f["id"]) }}>
              <Eye aria-hidden="true" />
              {textos.comun.ver}
            </Link>
          </Button>
        )}
      />
      {nueva && (
        <Formulario
          titulo={textos.comun.nueva}
          campos={campos}
          nombre="guardar_funcionario"
          convertir={(v) => ({ p_datos: v })}
          ejecutar={guardar}
          alCerrar={() => {
            setNueva(false);
            setDocumento("");
          }}
          alCambiar={(v) => setDocumento((v["documento"] ?? "").trim())}
          resumen={
            existente && (
              <p role="status" className="rounded-md border border-border bg-muted/40 p-3">
                {interpolar(textos.panel.yaExiste, {
                  nombre: existente.nombres,
                  codigo: existente.codigo,
                })}{" "}
                <Link
                  to="/personal/$id"
                  params={{ id: existente.id }}
                  className="font-semibold text-primary underline"
                >
                  {textos.panel.abrirFicha}
                </Link>
              </p>
            )
          }
        />
      )}
    </Pagina>
  );
}
