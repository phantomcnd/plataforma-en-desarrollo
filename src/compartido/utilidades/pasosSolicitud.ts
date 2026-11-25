import { textos } from "../textos/textos";
import { valor } from "./valor";
import type { Fila } from "../datos/rpc";

export type EstadoPaso = "hecho" | "rechazado" | "pendiente" | "por_venir";
export type Paso = {
  titulo: string;
  estado: EstadoPaso;
  quien: string;
  fecha?: string | undefined;
  nota?: string | undefined;
  rotulo?: string | undefined;
};

const texto = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : "");
const etapaTitulo = (etapa: unknown) =>
  etapa === "primera"
    ? textos.detalle.primera
    : etapa === "final"
      ? textos.detalle.final
      : textos.detalle.anulacion;

/**
 * Pasos de la solicitud, como la «Ruta de solicitud» de Latacunga: lo que ya se decidió (verde o rojo), a quién le toca
 * ahora (ámbar) y lo que falta (gris). Lo decidido lo manda el servidor; lo que falta se deduce del estado: primera
 * aprobación cuando aplica y después la final (Talento Humano o Administrador).
 */
export function pasosDeLaSolicitud(d: Fila, pasos: unknown[]): Paso[] {
  const lista: Paso[] = pasos.map((p) => {
    const f = typeof p === "object" && p !== null && !Array.isArray(p) ? (p as Fila) : {};
    const rechazo = f["decision"] === "rechazada";
    const anulada = f["etapa"] === "anulacion";
    return {
      titulo: anulada ? textos.detalle.anulacion : etapaTitulo(f["etapa"]),
      estado: rechazo || anulada ? "rechazado" : "hecho",
      quien: valor(f["nombre"]),
      fecha: texto(f["fecha"]) ? valor(f["fecha"]) : undefined,
      nota: texto(f["motivo"]) || undefined,
      // `como_suplente` lo trae el servidor desde la propuesta 0070; mientras no llegue, no se muestra nada de más.
      rotulo: anulada
        ? textos.detalle.estadoAnulada
        : f["etapa"] === "primera" && f["como_suplente"] === true && !rechazo
          ? textos.detalle.enLugarDelJefe
          : undefined,
    };
  });
  // Datos de la 0066: si el servidor aún no los trae, esta parte simplemente no se muestra.
  const enviada = texto(d["enviada_en"]);
  if (enviada) {
    lista.unshift({
      titulo: textos.detalle.pasoEnviada,
      estado: "hecho",
      quien: valor(d["nombres"]),
      fecha: valor(enviada),
      rotulo: textos.detalle.estadoEnviada,
    });
  }
  if (d["estado"] === "pendiente" || d["estado"] === "aprobada_jefe") {
    const falta = d["estado"] === "pendiente" && d["requiere_primera"] === true;
    if (falta) {
      lista.push({
        titulo: textos.detalle.primera,
        estado: "pendiente",
        quien: texto(d["jefe_nombre"]) || textos.detalle.jefeDepartamento,
      });
    }
    lista.push({
      titulo: textos.detalle.final,
      estado: falta ? "por_venir" : "pendiente",
      quien: textos.detalle.talentoHumano,
    });
  }
  return lista;
}
