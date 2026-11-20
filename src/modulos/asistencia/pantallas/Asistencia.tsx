import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos, etiqueta } from "@/compartido/textos/textos";
export function Asistencia({ propia = false }: { propia?: boolean }) {
  const [pagina, setPagina] = useState(1);
  const [ejemplo, setEjemplo] = useState(false);
  const [manual, setManual] = useState(false);
  const [anular, setAnular] = useState("");
  const resumen = useResumen();
  const esAdmin = resumen.data?.rol === "administrador";
  const esJefe = resumen.data?.rol === "jefe";
  const [justificar, setJustificar] = useState(false);
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(
    new Date(),
  );
  const eventos = useConsulta<Lista>(
    "eventos_justificables",
    { p_desde: hoy.slice(0, 7) + "-01", p_hasta: hoy, p_desplazamiento: (pagina - 1) * 25 },
    propia && justificar && Boolean(resumen.data?.funcionario_id),
  );
  const q = useConsulta<Lista>(
    "listar_timbres",
    {
      p_empleado_id: propia ? resumen.data?.funcionario_id : null,
      p_desplazamiento: (pagina - 1) * 25,
      p_mostrar_ejemplo: ejemplo,
    },
    !propia || Boolean(resumen.data?.funcionario_id),
  );
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 }, !propia && !esJefe);
  const campos: Campo[] = [
    {
      clave: "empleado_id",
      opciones:
        personas.data?.filas.map((f) => ({
          valor: String(f["id"]),
          titulo: String(f["nombres"]),
        })) ?? [],
    },
    { clave: "momento", tipo: "datetime-local" },
    {
      clave: "tipo",
      opciones: ["entrada", "salida_almuerzo", "regreso_almuerzo", "salida"].map((x) => ({
        valor: x,
        titulo: etiqueta(x),
      })),
    },
    { clave: "motivo", tipo: "area" },
  ];
  return (
    <Pagina
      titulo={propia ? textos.titulos.miAsistencia : textos.titulos.asistencia}
      subtitulo={propia ? textos.subtitulos.miAsistencia : textos.subtitulos.asistencia}
      roles={propia ? undefined : ["administrador", "talento_humano", "jefe"]}
      accion={
        !propia && !esJefe && <Button onClick={() => setManual(true)}>{textos.comun.timbre}</Button>
      }
    >
      {!propia && !esJefe && (
        <div className="mb-5 flex gap-3">
          <Button asChild variant="outline">
            <Link to="/asistencia/importar">{textos.importacion.timbres}</Link>
          </Button>
          {esAdmin && (
            <label>
              <input
                type="checkbox"
                checked={ejemplo}
                onChange={(e) => setEjemplo(e.target.checked)}
              />
              {textos.comun.ejemplo}
            </label>
          )}
        </div>
      )}
      {propia && (
        <Button
          variant="outline"
          className="mb-5"
          onClick={() => {
            setJustificar(!justificar);
            setPagina(1);
          }}
        >
          {textos.inicio.justificar}
        </Button>
      )}
      {propia && justificar ? (
        <TablaDatos
          consulta={eventos}
          columnas={["fecha", "tipo", "minutos"]}
          pagina={pagina}
          alPagina={setPagina}
          accion={(f) => (
            <Button asChild variant="outline">
              <Link
                to="/mis-solicitudes/nueva/$tipo"
                params={{ tipo: "justificacion" }}
                search={{ fecha: String(f["fecha"]), evento: String(f["tipo"]) }}
              >
                {textos.inicio.justificar}
              </Link>
            </Button>
          )}
        />
      ) : propia && !resumen.data?.funcionario_id ? (
        <p>{textos.sistema.cuentaSinFicha}</p>
      ) : (
        <TablaDatos
          consulta={q}
          columnas={["fecha", "codigo", "nombres", "momento", "tipo", "origen", "anulado"]}
          pagina={pagina}
          alPagina={setPagina}
          accion={
            !propia && !esJefe
              ? (f) => (
                  <Button
                    variant="outline"
                    disabled={Boolean(f["anulado"])}
                    onClick={() => setAnular(String(f["id"]))}
                  >
                    {textos.acciones.anular}
                  </Button>
                )
              : undefined
          }
        />
      )}
      {manual && (
        <Formulario
          titulo={textos.comun.timbre}
          campos={campos}
          nombre="registrar_timbre_manual"
          convertir={(v) => ({
            p_empleado_id: v["empleado_id"],
            p_momento: v["momento"] + "-05:00",
            p_tipo: v["tipo"],
            p_motivo: v["motivo"],
          })}
          alCerrar={() => setManual(false)}
        />
      )}
      {anular && (
        <Formulario
          titulo={textos.acciones.anular}
          campos={[{ clave: "motivo", tipo: "area" }]}
          nombre="anular_timbre"
          exito={textos.hecho.timbreAnulado}
          convertir={(v) => ({ p_timbre_id: anular, p_motivo: v["motivo"] })}
          alCerrar={() => setAnular("")}
        />
      )}
    </Pagina>
  );
}
