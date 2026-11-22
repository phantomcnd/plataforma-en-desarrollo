import { useState } from "react";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
import { VisorAdjunto } from "@/compartido/componentes/VisorAdjunto";
import { POR_PAGINA, TODAS } from "@/compartido/datos/rpc";
import { rolesDe } from "@/compartido/utilidades/permisos";
export function Novedades() {
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState(false);
  const rol = useResumen().data?.rol;
  // El Jefe ve solo tipo y fecha de las novedades de su equipo (reglas v2); Talento Humano y el
  // Administrador ven y registran todo.
  const esJefe = rol === "jefe";
  const anio = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Guayaquil",
    year: "numeric",
  }).format(new Date());
  const q = useConsulta<Lista>(
    esJefe ? "equipo_novedades" : "listar_novedades",
    esJefe
      ? {
          p_desde: `${anio}-01-01`,
          p_hasta: `${anio}-12-31`,
          p_desplazamiento: (pagina - 1) * POR_PAGINA,
        }
      : { p_desplazamiento: (pagina - 1) * POR_PAGINA },
    Boolean(rol),
  );
  const personas = useConsulta<Lista>(
    "listar_personal",
    { p_limite: TODAS },
    Boolean(rol) && !esJefe,
  );
  const tipos = useConsulta<Lista>(
    "listar_catalogo",
    { p_catalogo: "tipos_novedad", p_limite: TODAS },
    Boolean(rol) && !esJefe,
  );
  const opciones = (l?: Lista) =>
    l?.filas.map((f) => ({
      valor: String(f["id"]),
      titulo: String(f["nombres"] ?? f["nombre"]),
    })) ?? [];
  const campos: Campo[] = [
    { clave: "empleado_id", opciones: opciones(personas.data) },
    { clave: "fecha_desde", tipo: "date" },
    { clave: "fecha_hasta", tipo: "date", opcional: true },
    { clave: "tipo_novedad_id", opciones: opciones(tipos.data) },
    { clave: "descripcion", tipo: "area" },
    { clave: "adjunto_path", tipo: "file", opcional: true },
  ];
  return (
    <Pagina
      titulo={textos.titulos.novedades}
      subtitulo={esJefe ? textos.panel.novedadesAnio : textos.subtitulos.novedades}
      roles={rolesDe("/novedades")}
      accion={!esJefe && <Button onClick={() => setAbierto(true)}>{textos.comun.novedad}</Button>}
    >
      <TablaDatos
        consulta={q}
        columnas={
          esJefe
            ? ["fecha_desde", "fecha_hasta", "nombres", "tipo"]
            : ["fecha_desde", "fecha_hasta", "nombres", "tipo", "descripcion"]
        }
        pagina={pagina}
        alPagina={setPagina}
        accion={
          esJefe
            ? undefined
            : (f) =>
                typeof f["adjunto_path"] === "string" ? (
                  <VisorAdjunto path={f["adjunto_path"]} bucket="adjuntos-novedades" />
                ) : null
        }
      />
      {abierto && !esJefe && (
        <Formulario
          titulo={textos.comun.novedad}
          campos={campos}
          nombre="registrar_novedad"
          adjuntos={{ bucket: "adjuntos-novedades", empleado: undefined }}
          convertir={(v) => ({
            p_empleado_id: v["empleado_id"],
            p_tipo_novedad_id: v["tipo_novedad_id"],
            p_fecha_desde: v["fecha_desde"],
            p_fecha_hasta: v["fecha_hasta"] || null,
            p_descripcion: v["descripcion"],
            p_adjunto_path: v["adjunto_path"] || null,
          })}
          alCerrar={() => setAbierto(false)}
        />
      )}
    </Pagina>
  );
}
