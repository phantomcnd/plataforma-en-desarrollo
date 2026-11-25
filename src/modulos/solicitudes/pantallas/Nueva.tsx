import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useConsulta, useResumen } from "@/compartido/datos/consultas";
import { esGestion, listaSolicitudes } from "@/compartido/utilidades/permisos";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { Formulario, type Campo } from "@/compartido/componentes/Formulario";
import { textos, etiqueta } from "@/compartido/textos/textos";
import { llamarRpc, type Fila, TODAS } from "@/compartido/datos/rpc";
import { interpolar } from "@/compartido/utilidades/plantilla";
import { camposPersona } from "@/compartido/utilidades/campoPersona";
import { bloqueada } from "@/compartido/utilidades/solicitud";
import { hoyEcuador } from "@/compartido/utilidades/fecha";
import { ResumenSolicitud } from "../componentes/ResumenSolicitud";
import { flujo } from "@/compartido/textos/flujo";

export function Nueva({ tipo, inicial = {} }: { tipo: string; inicial?: Record<string, string> }) {
  const [abierto, setAbierto] = useState(true);
  const navegar = useNavigate();
  const [preview, setPreview] = useState<Fila>();
  const resumen = useResumen();
  const [valores, setValores] = useState(inicial);
  const esTH = esGestion(resumen.data?.rol);
  // Quien tiene ficha pide por defecto para sí: el campo «Funcionario» queda fijo en su nombre.
  const propioId = resumen.data?.funcionario_id ?? undefined;
  const personas = useConsulta<Lista>("listar_personal", { p_limite: TODAS }, esTH);
  const ultimaVistaPrevia = useRef(0);
  const tipos = useConsulta<Lista>("listar_catalogo", {
    p_catalogo: "tipos_permiso",
    p_limite: TODAS,
  });
  const justificacion = tipo === "justificacion";

  // Cómo se pide el tiempo según quién es la persona y qué pide:
  //  - operativo: siempre «Sale (día y hora)» y «Regresa (día y hora)»;
  //  - administrativo: días de calendario, o un solo día con horas si el permiso es por horas.
  const modoDe = (v: Record<string, string>) => {
    const persona = esTH
      ? personas.data?.filas.find((f) => f["id"] === v["empleado_id"])?.["tipo_personal"]
      : resumen.data?.tipo_personal;
    const permiso = tipos.data?.filas.find((f) => f["id"] === v["tipo_permiso_id"]);
    const operativo = !justificacion && persona === "operativo";
    const porHoras =
      !justificacion &&
      !operativo &&
      (tipo === "permiso_institucional" || permiso?.["unidad"] === "horas");
    return { operativo, porHoras, permiso, conHasta: !justificacion && !porHoras };
  };
  const { operativo, porHoras, permiso, conHasta } = modoDe(valores);
  const p = textos.panel;

  const campos: Campo[] = [];
  if (esTH)
    campos.push(
      ...camposPersona(
        propioId,
        personas.data?.filas.map((f) => ({
          valor: String(f["id"]),
          titulo: String(f["nombres"]),
        })) ?? [],
        {
          cargando: personas.isPending,
          fallo: personas.isError,
          reintentar: () => void personas.refetch(),
        },
      ),
    );
  if (tipo !== "vacaciones" && !justificacion)
    campos.push({
      clave: "tipo_permiso_id",
      opciones:
        tipos.data?.filas
          .filter(
            (f) =>
              f["ambito"] === (tipo === "permiso_institucional" ? "institucional" : "personal"),
          )
          .map((f) => ({ valor: String(f["id"]), titulo: String(f["nombre"]) })) ?? [],
      cargando: tipos.isPending,
      fallo: tipos.isError,
      reintentar: () => void tipos.refetch(),
    });
  campos.push({
    clave: "fecha_desde",
    tipo: "date",
    soloLectura: justificacion,
    minimo: justificacion || esTH ? undefined : hoyEcuador(),
    ...(operativo ? { titulo: p.saleDia } : {}),
  });
  if (operativo) campos.push({ clave: "hora_desde", tipo: "time", titulo: p.saleHora });
  if (conHasta)
    campos.push({
      clave: "fecha_hasta",
      tipo: "date",
      ...(operativo ? { titulo: p.regresaDia } : {}),
    });
  if (operativo) campos.push({ clave: "hora_hasta", tipo: "time", titulo: p.regresaHora });
  if (justificacion)
    campos.push({
      clave: "justifica",
      soloLectura: true,
      opciones: ["atraso", "falta", "salida_anticipada"].map((x) => ({
        valor: x,
        titulo: etiqueta(x),
      })),
    });
  if (porHoras)
    campos.push({ clave: "hora_desde", tipo: "time" }, { clave: "hora_hasta", tipo: "time" });
  if (tipo === "permiso_institucional") campos.push({ clave: "destino" });
  campos.push({ clave: "motivo", tipo: "area", opcional: tipo === "vacaciones" });
  if (tipo !== "vacaciones")
    campos.push({ clave: "adjunto_path", tipo: "file", opcional: !permiso?.["requiere_respaldo"] });

  const calcular = async (v: Record<string, string>) => {
    setValores(v);
    const m = modoDe(v);
    const completo =
      !justificacion &&
      v["fecha_desde"] &&
      (!m.conHasta || v["fecha_hasta"]) &&
      (!(m.operativo || m.porHoras) || (v["hora_desde"] && v["hora_hasta"])) &&
      (tipo === "vacaciones" || v["tipo_permiso_id"]);
    // Si llega tarde la respuesta de un pedido anterior, no se muestra: ya no corresponde a lo escrito.
    const pedido = ++ultimaVistaPrevia.current;
    if (!completo) return setPreview(undefined);
    try {
      const respuesta = await llamarRpc<Fila>("previsualizar_solicitud_completa", {
        p_tipo: tipo,
        p_fecha_desde: v["fecha_desde"],
        p_fecha_hasta: m.conHasta ? v["fecha_hasta"] : v["fecha_desde"],
        p_empleado_id: v["empleado_id"] || null,
        p_tipo_permiso_id: v["tipo_permiso_id"] || null,
        p_hora_desde: v["hora_desde"] || null,
        p_hora_hasta: v["hora_hasta"] || null,
      });
      if (pedido === ultimaVistaPrevia.current) setPreview(respuesta);
    } catch {
      if (pedido === ultimaVistaPrevia.current) setPreview(undefined);
    }
  };

  const resultado = () => {
    if (justificacion) return <p>{textos.tandaFinal.resumenJustificacion}</p>;
    if (!preview)
      return operativo ? <p className="text-muted-foreground">{p.ayudaOperativo}</p> : null;
    return (
      <ResumenSolicitud
        vista={preview}
        empleadoId={valores["empleado_id"] || propioId}
        esTH={esTH}
      />
    );
  };

  return (
    <Pagina
      titulo={etiqueta(tipo)}
      subtitulo={textos.subtitulos.propias}
      volver={listaSolicitudes(resumen.data?.rol, !esTH)}
    >
      {resumen.data?.rol === "jefe" && (
        <p role="status" className="mb-4 max-w-3xl rounded-md border border-border bg-muted/40 p-3">
          {flujo.solicitudJefe}
        </p>
      )}
      {abierto && (
        <Formulario
          titulo={etiqueta(tipo)}
          campos={campos}
          nombre="crear_solicitud"
          etiquetaEnviar={justificacion ? textos.tandaFinal.justificacion : textos.comun.enviar}
          inicial={inicial}
          adjuntos={{
            bucket: "adjuntos-solicitudes",
            empleado: resumen.data?.funcionario_id ?? undefined,
          }}
          alCambiar={calcular}
          resumen={resultado()}
          bloqueado={bloqueada(preview)}
          alGuardar={(r) => {
            const enviada = (r ?? {}) as { id?: unknown; numero?: unknown };
            toast.success(
              enviada.numero
                ? interpolar(textos.hecho.solicitudEnviada, { numero: String(enviada.numero) })
                : textos.detalle.enviada,
            );
            if (typeof enviada.id === "string")
              void navegar({ to: "/solicitud/$id", params: { id: enviada.id } });
          }}
          convertir={(v) => {
            const m = modoDe(v);
            return {
              p_tipo: tipo,
              p_fecha_desde: v["fecha_desde"],
              p_fecha_hasta: m.conHasta ? v["fecha_hasta"] : v["fecha_desde"],
              p_empleado_id: v["empleado_id"] || null,
              p_tipo_permiso_id: v["tipo_permiso_id"] || null,
              p_hora_desde: v["hora_desde"] || null,
              p_hora_hasta: v["hora_hasta"] || null,
              p_destino: v["destino"] || null,
              p_motivo: v["motivo"] || null,
              p_justifica: v["justifica"] || null,
              p_adjunto_path: v["adjunto_path"] || null,
            };
          }}
          alCerrar={() => {
            setAbierto(false);
            void navegar({ to: "/mis-solicitudes" });
          }}
        />
      )}
    </Pagina>
  );
}
