import type { Fila } from "../datos/rpc";
import { textos } from "../textos/textos";
import { interpolar } from "./plantilla";

const hora = new Intl.DateTimeFormat("es-EC", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Guayaquil",
});
const minutos = (v: unknown) => Math.round(Number(v) || 0);

/** Un evento de un día que la persona puede justificar (la pantalla ofrece un botón por cada uno). */
export type EventoJustificable = "atraso" | "falta" | "salida_anticipada";

/** Eventos del día que todavía no tienen justificación aprobada. */
export function eventosSinJustificar(f: Fila): EventoJustificable[] {
  const e: EventoJustificable[] = [];
  if (f["falta"] && !f["justificado_falta"]) e.push("falta");
  if (Number(f["atraso"]) > 0 && !f["justificado_atraso"]) e.push("atraso");
  if (Number(f["salida_anticipada"]) > 0 && !f["justificado_salida"]) e.push("salida_anticipada");
  return e;
}

/** Una fila de `asistencia_detalle` lista para mostrar: sus cuatro marcas y qué pasó ese día en palabras. */
export function presentarDia(f: Fila): Fila {
  const t = textos.asistencia;
  const timbres = (Array.isArray(f["timbres"]) ? f["timbres"] : []).filter(
    (x): x is { tipo: string; momento: string } =>
      typeof x === "object" && x !== null && !Array.isArray(x) && typeof x["momento"] === "string",
  );
  const marca = (tipo: string, ultimo: boolean) => {
    const de = timbres.filter((x) => x.tipo === tipo);
    const x = ultimo ? de[de.length - 1] : de[0];
    return x ? hora.format(new Date(x.momento)) : null;
  };
  const entrada = marca("entrada", false);
  const salida = marca("salida", true);
  const detalleMarcas = [
    { tipo: "entrada", hora: entrada },
    { tipo: "salida_almuerzo", hora: marca("salida_almuerzo", false) },
    { tipo: "regreso_almuerzo", hora: marca("regreso_almuerzo", true) },
    { tipo: "salida", hora: salida },
  ];
  const novedades: string[] = [];
  if (f["falta"]) novedades.push(f["justificado_falta"] ? t.faltaJustificada : t.falta);
  if (Number(f["atraso"]) > 0)
    novedades.push(
      interpolar(f["justificado_atraso"] ? t.atrasoJustificado : t.atraso, {
        n: minutos(f["atraso"]),
      }),
    );
  if (Number(f["salida_anticipada"]) > 0)
    novedades.push(
      interpolar(f["justificado_salida"] ? t.salidaJustificada : t.salidaAnticipada, {
        n: minutos(f["salida_anticipada"]),
      }),
    );
  if (Number(f["exceso_almuerzo"]) > 0)
    novedades.push(interpolar(t.almuerzo, { n: minutos(f["exceso_almuerzo"]) }));
  if (f["incompleto"]) novedades.push(t.sinSalida);
  if (f["cobertura"]) novedades.push(t.conPermiso);
  return {
    ...f,
    id: `${String(f["empleado_id"])}-${String(f["fecha"])}`,
    entrada,
    salida_marcada: salida,
    detalle_marcaciones: detalleMarcas,
    novedad: novedades.length ? novedades.join("; ") : t.sinNovedad,
  };
}
