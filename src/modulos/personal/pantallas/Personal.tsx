import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Buscador } from "@/compartido/componentes/Buscador";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { ErrorServidor } from "@/compartido/datos/rpc";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { useCrearAcceso } from "../datos/acceso";
import { useCamposFicha } from "../componentes/useCamposFicha";
export function Personal({ equipo = false }: { equipo?: boolean }) {
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState("");
  const [ejemplo, setEjemplo] = useState(false);
  const esAdmin = useResumen().data?.rol === "administrador";
  const [nueva, setNueva] = useState(false);
  const campos = useCamposFicha(true);
  const crearAcceso = useCrearAcceso();
  const q = useConsulta<Lista>("listar_personal", {
    p_buscar: buscar,
    p_desplazamiento: (pagina - 1) * 25,
    p_mostrar_ejemplo: ejemplo,
  });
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
      roles={equipo ? ["jefe"] : ["administrador", "talento_humano"]}
      accion={!equipo && <Button onClick={() => setNueva(true)}>{textos.comun.nueva}</Button>}
    >
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Buscador
          etiqueta={textos.comun.buscar}
          ayuda={textos.panel.buscarAyuda}
          valor={buscar}
          alCambiar={(v) => {
            setBuscar(v);
            setPagina(1);
          }}
        />
        {!equipo && (
          <>
            <Button asChild variant="outline">
              <Link to="/personal/importar">{textos.importacion.titulo}</Link>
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
        columnas={["codigo", "nombres", "cargo", "departamento", "tipo_personal", "estado"]}
        pagina={pagina}
        alPagina={setPagina}
        alQuitarFiltros={
          buscar
            ? () => {
                setBuscar("");
                setPagina(1);
              }
            : undefined
        }
        accion={(f) => (
          <Button asChild variant="outline">
            <Link to="/personal/$id" params={{ id: String(f["id"]) }}>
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
          alCerrar={() => setNueva(false)}
        />
      )}
    </Pagina>
  );
}
