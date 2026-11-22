import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Fila, Lista } from "@/compartido/datos/rpc";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { textos } from "@/compartido/textos/textos";
import { parametros, textosParametros } from "@/compartido/textos/catalogos";
import { numeroOpcional } from "@/compartido/utilidades/numeroOpcional";
import { TODAS } from "@/compartido/datos/rpc";

/**
 * Parámetros de vacaciones: la lista es fija (los que usa el servidor) y siempre se ven todos, también
 * los que aún no tienen valor. Solo se cambia el número; la clave técnica nunca se escribe ni se muestra.
 */
export function Parametros() {
  const q = useConsulta<Lista>("listar_catalogo", { p_catalogo: "parametros", p_limite: TODAS });
  const [editando, setEditando] = useState<Fila>();
  const filas: Fila[] = Object.entries(parametros).map(([clave, p]) => ({
    clave,
    nombre: p.nombre,
    valor: q.data?.filas.find((f) => f["clave"] === clave)?.["valor"] ?? null,
  }));
  const actual = editando ? parametros[String(editando["clave"])] : undefined;
  return (
    <>
      <p className="mb-4 max-w-3xl">{textosParametros.explicacion}</p>
      <TablaDatos
        consulta={{ ...q, data: q.data && { filas, total: filas.length } }}
        columnas={["nombre", "valor"]}
        pagina={1}
        alPagina={() => undefined}
        accion={(f) => (
          <Button variant="outline" onClick={() => setEditando(f)}>
            <Pencil aria-hidden="true" />
            {f["valor"] == null ? textosParametros.registrar : textos.comun.editar}
          </Button>
        )}
      />
      {editando && actual && (
        <Formulario
          titulo={actual.nombre}
          campos={[{ clave: "valor", tipo: "number", positivo: true, ayuda: actual.ayuda }]}
          nombre="guardar_catalogo"
          inicial={{ valor: editando["valor"] == null ? "" : String(editando["valor"]) }}
          exito={textosParametros.guardado}
          convertir={(v) => ({
            p_catalogo: "parametros",
            p_datos: { clave: editando["clave"], valor: numeroOpcional(v["valor"] ?? "") },
          })}
          alCerrar={() => setEditando(undefined)}
        />
      )}
    </>
  );
}
