import { useState } from "react";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos, etiqueta } from "@/compartido/textos/textos";
export function Nueva({ tipo }: { tipo: string }) {
  const [abierto, setAbierto] = useState(true);
  const resumen = useResumen();
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 });
  const tipos = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "tipos_permiso",
    p_limite: 5000,
  });
  const esTH = ["administrador", "talento_humano"].includes(resumen.data?.rol ?? "");
  const campos: Campo[] = [];
  if (esTH)
    campos.push({
      clave: "empleado_id",
      opciones:
        personas.data?.filas.map((f) => ({
          valor: String(f["id"]),
          titulo: String(f["nombres"]),
        })) ?? [],
    });
  if (tipo !== "vacaciones")
    campos.push({
      clave: "tipo_permiso_id",
      opciones:
        tipos.data?.filas
          .filter(
            (f) =>
              f["ambito"] === (tipo === "permiso_institucional" ? "institucional" : "personal"),
          )
          .map((f) => ({ valor: String(f["id"]), titulo: String(f["nombre"]) })) ?? [],
    });
  campos.push({ clave: "fecha_desde", tipo: "date" }, { clave: "fecha_hasta", tipo: "date" });
  if (tipo !== "vacaciones")
    campos.push(
      { clave: "hora_desde", tipo: "time", opcional: true },
      { clave: "hora_hasta", tipo: "time", opcional: true },
    );
  if (tipo === "permiso_institucional") campos.push({ clave: "destino" });
  campos.push({ clave: "motivo", tipo: "area", opcional: tipo === "vacaciones" });
  return (
    <Pagina titulo={etiqueta(tipo)} subtitulo={textos.subtitulos.propias}>
      <Button onClick={() => setAbierto(true)}>{textos.comun.enviar}</Button>
      {abierto && (
        <Formulario
          titulo={etiqueta(tipo)}
          campos={campos}
          nombre="crear_solicitud"
          convertir={(v) => ({
            p_tipo: tipo,
            p_fecha_desde: v["fecha_desde"],
            p_fecha_hasta: v["fecha_hasta"],
            p_empleado_id: v["empleado_id"] || null,
            p_tipo_permiso_id: v["tipo_permiso_id"] || null,
            p_hora_desde: v["hora_desde"] || null,
            p_hora_hasta: v["hora_hasta"] || null,
            p_destino: v["destino"] || null,
            p_motivo: v["motivo"] || null,
          })}
          alCerrar={() => {
            setAbierto(false);
            window.location.href = "/mis-solicitudes";
          }}
        />
      )}
    </Pagina>
  );
}
