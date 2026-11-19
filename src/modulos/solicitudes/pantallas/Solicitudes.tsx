import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Button } from "@/components/ui/button";
import { textos } from "@/compartido/textos/textos";
export function Solicitudes({
  propias = false,
  bandeja = false,
}: {
  propias?: boolean;
  bandeja?: boolean;
}) {
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState("");
  const [ejemplo, setEjemplo] = useState(false);
  const [suplencia, setSuplencia] = useState(false);
  const q = useConsulta<Lista>(
    bandeja ? "bandeja_aprobacion" : "listar_solicitudes",
    bandeja
      ? { p_desplazamiento: (pagina - 1) * 25, p_incluir_suplencia: suplencia }
      : {
          p_propias: propias,
          p_estado: estado || null,
          p_desplazamiento: (pagina - 1) * 25,
          p_mostrar_ejemplo: ejemplo,
        },
  );
  return (
    <Pagina
      titulo={
        bandeja
          ? textos.titulos.aprobaciones
          : propias
            ? textos.titulos.propias
            : textos.titulos.solicitudes
      }
      subtitulo={
        bandeja
          ? textos.subtitulos.aprobaciones
          : propias
            ? textos.subtitulos.propias
            : textos.subtitulos.solicitudes
      }
      roles={
        bandeja
          ? ["administrador", "talento_humano", "jefe"]
          : propias
            ? undefined
            : ["administrador", "talento_humano"]
      }
      accion={
        !bandeja && (
          <Button asChild>
            <a href="/mis-solicitudes/nueva/vacaciones">{textos.inicio.vacaciones}</a>
          </Button>
        )
      }
    >
      <div className="mb-5 flex flex-wrap gap-3">
        {!bandeja ? (
          <>
            <select
              aria-label={textos.campos.estado}
              className="min-h-11 rounded-md border border-input bg-background px-3"
              value={estado}
              onChange={(e) => {
                setEstado(e.target.value);
                setPagina(1);
              }}
            >
              <option value="">{textos.campos.estado}</option>
              {Object.entries(textos.estados)
                .slice(0, 5)
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
            <Button asChild variant="outline">
              <a href="/mis-solicitudes/nueva/permiso_personal">{textos.inicio.permiso}</a>
            </Button>
            <Button asChild variant="outline">
              <a href="/mis-solicitudes/planificacion">{textos.titulos.planificacion}</a>
            </Button>
            {!propias && (
              <label>
                <input
                  type="checkbox"
                  checked={ejemplo}
                  onChange={(e) => setEjemplo(e.target.checked)}
                />
                {textos.comun.ejemplo}
              </label>
            )}
          </>
        ) : (
          <label>
            <input
              type="checkbox"
              checked={suplencia}
              onChange={(e) => setSuplencia(e.target.checked)}
            />
            {textos.detalle.primera}
          </label>
        )}
      </div>
      <TablaDatos
        consulta={q}
        columnas={[
          "nombres",
          "tipo",
          "fecha_desde",
          "fecha_hasta",
          "cantidad",
          "unidad",
          "estado",
          "enviada_el",
        ]}
        pagina={pagina}
        alPagina={setPagina}
        accion={(f) => (
          <Button asChild variant="outline">
            <a href={"/solicitud/" + f["id"]}>{textos.comun.ver}</a>
          </Button>
        )}
      />
    </Pagina>
  );
}
