import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { Button } from "@/components/ui/button";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { llamarRpc, type Fila } from "@/compartido/datos/rpc";
import { valor } from "@/compartido/utilidades/valor";
export function Nueva({ tipo, inicial = {} }: { tipo: string; inicial?: Record<string, string> }) {
  const [abierto, setAbierto] = useState(true);
  const navegar = useNavigate();
  const [preview, setPreview] = useState<Fila>();
  const resumen = useResumen();
  const [valores, setValores] = useState(inicial);
  const reemplazos = useConsulta<{ filas?: Fila[] } | Fila[]>(
    "candidatos_reemplazo",
    { p_empleado_id: valores["empleado_id"] || resumen.data?.funcionario_id || null },
    tipo === "vacaciones" && Boolean(valores["empleado_id"] || resumen.data?.funcionario_id),
  );
  const candidatos = Array.isArray(reemplazos.data)
    ? reemplazos.data
    : (reemplazos.data?.filas ?? []);
  const personas = useConsulta<Lista>("listar_personal", { p_limite: 5000 });
  const tipos = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "tipos_permiso",
    p_limite: 5000,
  });
  const esTH = ["administrador", "talento_humano"].includes(resumen.data?.rol ?? "");
  const permiso = tipos.data?.filas.find((f) => f["id"] === valores["tipo_permiso_id"]);
  const porHoras = tipo === "permiso_institucional" || permiso?.["unidad"] === "horas";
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
  if (tipo !== "vacaciones" && tipo !== "justificacion")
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
  campos.push({ clave: "fecha_desde", tipo: "date", soloLectura: tipo === "justificacion" });
  if (tipo !== "justificacion" && !porHoras) campos.push({ clave: "fecha_hasta", tipo: "date" });
  if (tipo === "justificacion")
    campos.push({
      clave: "justifica",
      soloLectura: true,
      opciones: ["atraso", "falta", "salida_anticipada"].map((x) => ({
        valor: x,
        titulo: etiqueta(x),
      })),
    });
  if (tipo === "vacaciones")
    campos.push({
      clave: "reemplazo_id",
      opcional: true,
      opciones: candidatos.map((f) => ({ valor: String(f["id"]), titulo: String(f["nombres"]) })),
    });
  if (porHoras)
    campos.push({ clave: "hora_desde", tipo: "time" }, { clave: "hora_hasta", tipo: "time" });
  if (tipo === "permiso_institucional") campos.push({ clave: "destino" });
  campos.push({ clave: "motivo", tipo: "area", opcional: tipo === "vacaciones" });
  if (tipo !== "vacaciones")
    campos.push({ clave: "adjunto_path", tipo: "file", opcional: !permiso?.["requiere_respaldo"] });
  return (
    <Pagina titulo={etiqueta(tipo)} subtitulo={textos.subtitulos.propias}>
      {abierto && (
        <Formulario
          titulo={etiqueta(tipo)}
          campos={campos}
          nombre="crear_solicitud"
          etiquetaEnviar={
            tipo === "justificacion" ? textos.tandaFinal.justificacion : textos.comun.enviar
          }
          exito={textos.detalle.enviada}
          inicial={inicial}
          adjuntos={{
            bucket: "adjuntos-solicitudes",
            empleado: resumen.data?.funcionario_id ?? undefined,
          }}
          alCambiar={async (v) => {
            setValores(v);
            if (tipo === "justificacion") return;
            if (!v["fecha_desde"] || (!porHoras && !v["fecha_hasta"])) return;
            try {
              setPreview(
                await llamarRpc<Fila>("previsualizar_solicitud_completa", {
                  p_tipo: tipo,
                  p_fecha_desde: v["fecha_desde"],
                  p_fecha_hasta: porHoras ? v["fecha_desde"] : v["fecha_hasta"],
                  p_empleado_id: v["empleado_id"] || null,
                  p_tipo_permiso_id: v["tipo_permiso_id"] || null,
                  p_hora_desde: v["hora_desde"] || null,
                  p_hora_hasta: v["hora_hasta"] || null,
                }),
              );
            } catch {
              setPreview(undefined);
            }
          }}
          resumen={
            tipo === "justificacion" ? (
              <p>{textos.tandaFinal.resumenJustificacion}</p>
            ) : (
              preview && (
                <dl>
                  <dt>{textos.campos.dias_descuento}</dt>
                  <dd>{valor(preview["dias_descuento"])}</dd>
                  <dt>{textos.campos.disponible}</dt>
                  <dd>{valor(preview["disponible"])}</dd>
                  <dt>{textos.campos.saldo_posterior}</dt>
                  <dd>{valor(preview["saldo_posterior"])}</dd>
                </dl>
              )
            )
          }
          alGuardar={(r) => {
            const id = typeof r === "object" && r !== null && "id" in r ? r.id : null;
            if (typeof id === "string") void navegar({ to: "/solicitud/$id", params: { id } });
          }}
          convertir={(v) => ({
            p_tipo: tipo,
            p_fecha_desde: v["fecha_desde"],
            p_fecha_hasta:
              tipo === "justificacion" || porHoras ? v["fecha_desde"] : v["fecha_hasta"],
            p_empleado_id: v["empleado_id"] || null,
            p_tipo_permiso_id: v["tipo_permiso_id"] || null,
            p_hora_desde: v["hora_desde"] || null,
            p_hora_hasta: v["hora_hasta"] || null,
            p_destino: v["destino"] || null,
            p_motivo: v["motivo"] || null,
            p_reemplazo_id: v["reemplazo_id"] || null,
            p_justifica: v["justifica"] || null,
            p_adjunto_path: v["adjunto_path"] || null,
          })}
          alCerrar={() => {
            setAbierto(false);
            void navegar({ to: "/mis-solicitudes" });
          }}
        />
      )}
    </Pagina>
  );
}
