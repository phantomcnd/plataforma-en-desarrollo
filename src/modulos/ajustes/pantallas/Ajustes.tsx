import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista, Fila } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Pestanas } from "@/compartido/componentes/Pestanas";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Pencil, Power, UserCheck } from "lucide-react";
import { textos } from "@/compartido/textos/textos";
import { catalogoUno, descripcionCatalogo } from "@/compartido/textos/catalogos";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { POR_PAGINA } from "@/compartido/datos/rpc";
import { rolesDe } from "@/compartido/utilidades/permisos";
import { Parametros } from "../componentes/Parametros";
import {
  camposCatalogo,
  camposDe,
  columnasCatalogo,
  datosDe,
  filaVisible,
  inicialDe,
} from "../componentes/campos";

type Catalogo = keyof typeof textos.catalogos;

/** «Ajustes del sistema»: las listas que usa el sistema (antes «Catálogos»), una pestaña por lista. */
export function Ajustes() {
  const [catalogo, setCatalogo] = useState<Catalogo>("departamentos");
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState<Fila | null>();
  const [cambiarEstado, setCambiarEstado] = useState<Fila>();
  const [valores, setValores] = useState<Record<string, string>>({});
  // El jefe de cada departamento se lee de «Flujo de aprobación», que es el único lugar donde se cambia.
  const flujo = useConsulta<{ departamentos: { id: string; jefe: { nombres: string } | null }[] }>(
    "flujo_aprobacion",
    {},
    catalogo === "departamentos",
  );
  // Los parámetros tienen su propia vista (lista fija, solo se cambia el número).
  const esParametros = catalogo === "parametros";
  const q = useConsulta<Lista>(
    "listar_catalogo",
    { p_catalogo: catalogo, p_desplazamiento: (pagina - 1) * POR_PAGINA },
    !esParametros,
  );
  const nombresJefe = new Map(
    (flujo.data?.departamentos ?? []).flatMap((d) =>
      d.jefe ? [[d.id, d.jefe.nombres] as const] : [],
    ),
  );
  const clase = valores["clase"] || String(editando?.["clase"] ?? "semanal");
  const campos = camposDe(catalogo, clase);
  const lista = q.data && {
    ...q.data,
    filas: q.data.filas.map((f) => filaVisible(catalogo, f, nombresJefe)),
  };
  const nuevo = () => {
    setValores({});
    setEditando(null);
  };
  return (
    <Pagina
      titulo={textos.titulos.ajustes}
      subtitulo={textos.subtitulos.ajustes}
      roles={rolesDe("/ajustes")}
      accion={
        !esParametros && (
          <Button onClick={nuevo}>
            {interpolar(textos.comun.agregarItem, { nombre: catalogoUno[catalogo] })}
          </Button>
        )
      }
    >
      <Pestanas
        opciones={Object.entries(textos.catalogos).map(([k, v]) => ({
          valor: k as Catalogo,
          titulo: v,
        }))}
        valor={catalogo}
        alCambiar={(k) => {
          setCatalogo(k);
          setPagina(1);
        }}
        className="mb-3"
      />
      <p className="mb-5 max-w-3xl text-muted-foreground">{descripcionCatalogo[catalogo]}</p>
      {esParametros ? (
        <Parametros />
      ) : (
        <TablaDatos
          consulta={{ ...q, data: lista }}
          columnas={columnasCatalogo[catalogo] ?? ["nombre", "activo"]}
          pagina={pagina}
          alPagina={setPagina}
          accion={(f) => (
            <div className="flex flex-wrap gap-3">
              {catalogo === "departamentos" && (
                <Button asChild variant="suave">
                  <Link to="/flujo-aprobacion">
                    <UserCheck aria-hidden="true" />
                    {textos.comun.cambiarJefe}
                  </Link>
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setValores({});
                  setEditando(f);
                }}
              >
                <Pencil aria-hidden="true" />
                {textos.comun.editar}
              </Button>
              <Button variant="outline" onClick={() => setCambiarEstado(f)}>
                <Power aria-hidden="true" />
                {f["activo"] === false ? textos.tandaFinal.activar : textos.tandaFinal.desactivar}
              </Button>
            </div>
          )}
        />
      )}
      {cambiarEstado && (
        <Formulario
          titulo={
            cambiarEstado["activo"] === false
              ? textos.tandaFinal.activar
              : textos.tandaFinal.desactivar
          }
          campos={[]}
          nombre="guardar_catalogo"
          etiquetaEnviar={
            cambiarEstado["activo"] === false
              ? textos.tandaFinal.siActivar
              : textos.tandaFinal.siDesactivar
          }
          resumen={
            <p>
              {interpolar(
                cambiarEstado["activo"] === false
                  ? textos.tandaFinal.preguntaActivar
                  : textos.tandaFinal.preguntaDesactivar,
                { nombre: String(cambiarEstado["nombre"] ?? "") },
              )}
            </p>
          }
          // El servidor guarda «insertar o actualizar» y exige todos los datos obligatorios:
          // se envía la fila completa con solo «activo» cambiado (un cambio parcial falla).
          convertir={() => {
            const datos: Record<string, unknown> = {
              id: cambiarEstado["id"],
              activo: cambiarEstado["activo"] === false,
            };
            for (const k of [...(camposCatalogo[catalogo] ?? []), "almuerzo_min"])
              if (
                k !== "regreso_almuerzo" &&
                cambiarEstado[k] !== null &&
                cambiarEstado[k] !== undefined
              )
                datos[k] = cambiarEstado[k];
            return { p_catalogo: catalogo, p_datos: datos };
          }}
          alCerrar={() => setCambiarEstado(undefined)}
        />
      )}
      {editando !== undefined && (
        <Formulario
          titulo={interpolar(editando ? textos.comun.editarItem : textos.comun.agregarItem, {
            nombre: catalogoUno[catalogo],
          })}
          campos={campos}
          nombre="guardar_catalogo"
          alCambiar={setValores}
          inicial={inicialDe(editando)}
          convertir={(v) => ({
            p_catalogo: catalogo,
            p_datos: datosDe(catalogo, campos, v, editando?.["id"]),
          })}
          alCerrar={() => setEditando(undefined)}
        />
      )}
    </Pagina>
  );
}
