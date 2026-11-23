import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Formulario } from "@/compartido/componentes/Formulario";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { textos } from "@/compartido/textos/textos";
import { parametros, textosParametros } from "@/compartido/textos/catalogos";
import { numeroOpcional } from "@/compartido/utilidades/numeroOpcional";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { valor as mostrar } from "@/compartido/utilidades/valor";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { TODAS } from "@/compartido/datos/rpc";

/**
 * «Vacaciones y asistencia»: la lista es fija (los que usa el servidor) y siempre se ven todos, agrupados,
 * con su valor y su unidad. Solo se cambia el número; la clave técnica nunca se escribe ni se muestra.
 */
export function Parametros() {
  const q = useConsulta<Lista>("listar_catalogo", { p_catalogo: "parametros", p_limite: TODAS });
  const [editando, setEditando] = useState<string>();
  const valorDe = (clave: string) => {
    const v = q.data?.filas.find((f) => f["clave"] === clave)?.["valor"];
    return v === null || v === undefined ? undefined : Number(v);
  };
  const actual = editando ? parametros[editando] : undefined;
  if (q.error) return <p role="alert">{errorAmigable(q.error)}</p>;
  if (q.isPending) return <Skeleton className="h-40 w-full" />;
  return (
    <>
      <p className="mb-5 max-w-3xl">{textosParametros.explicacion}</p>
      {(["vacaciones", "asistencia"] as const).map((grupo) => (
        <section key={grupo} aria-labelledby={`parametros-${grupo}`} className="mb-6">
          <h2 id={`parametros-${grupo}`} className="mb-3 text-lg font-bold text-primary">
            {textosParametros[grupo]}
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Object.entries(parametros)
              .filter(([, p]) => p.grupo === grupo)
              .map(([clave, p]) => {
                const v = valorDe(clave);
                return (
                  <li
                    key={clave}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 shadow-panel"
                  >
                    <h3 className="font-semibold">{p.nombre}</h3>
                    <p className="font-display text-3xl font-extrabold">
                      {v === undefined ? textos.comun.noRegistrado : `${mostrar(v)} ${p.unidad}`}
                    </p>
                    {clave === "dias_vacaciones_anio" && v !== undefined && (
                      <p className="font-medium text-primary">
                        {interpolar(textosParametros.porMes, { n: mostrar(v / 12) })}
                      </p>
                    )}
                    <p className="text-muted-foreground">{p.ayuda}</p>
                    <Button
                      variant="outline"
                      className="mt-auto self-start"
                      onClick={() => setEditando(clave)}
                    >
                      <Pencil aria-hidden="true" />
                      {v === undefined ? textosParametros.registrar : textosParametros.cambiar}
                    </Button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {editando && actual && (
        <Formulario
          titulo={actual.nombre}
          campos={[
            {
              clave: "valor",
              titulo: `${textos.campos.valor} (${actual.unidad})`,
              tipo: "number",
              positivo: true,
              ayuda: actual.ayuda,
            },
          ]}
          nombre="guardar_catalogo"
          inicial={{ valor: valorDe(editando) === undefined ? "" : String(valorDe(editando)) }}
          exito={textosParametros.guardado}
          convertir={(v) => ({
            p_catalogo: "parametros",
            p_datos: { clave: editando, valor: numeroOpcional(v["valor"] ?? "") },
          })}
          alCerrar={() => setEditando(undefined)}
        />
      )}
    </>
  );
}
