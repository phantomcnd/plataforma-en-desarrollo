import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
export function Novedades() {
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState(false);
  const q = useConsulta<Lista>("listar_novedades", { p_desplazamiento: (pagina - 1) * 25 });
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 });
  const tipos = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "tipos_novedad",
    p_limite: 5000,
  });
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
  ];
  return (
    <Pagina
      titulo={textos.titulos.novedades}
      subtitulo={textos.subtitulos.novedades}
      roles={["administrador", "talento_humano"]}
      accion={<Button onClick={() => setAbierto(true)}>{textos.comun.novedad}</Button>}
    >
      <TablaDatos
        consulta={q}
        columnas={["fecha_desde", "fecha_hasta", "nombres", "tipo", "descripcion"]}
        pagina={pagina}
        alPagina={setPagina}
      />
      {abierto && (
        <Formulario
          titulo={textos.comun.novedad}
          campos={campos}
          nombre="registrar_novedad"
          convertir={(v) => ({
            p_empleado_id: v["empleado_id"],
            p_tipo_novedad_id: v["tipo_novedad_id"],
            p_fecha_desde: v["fecha_desde"],
            p_fecha_hasta: v["fecha_hasta"] || null,
            p_descripcion: v["descripcion"],
          })}
          alCerrar={() => setAbierto(false)}
        />
      )}
    </Pagina>
  );
}
