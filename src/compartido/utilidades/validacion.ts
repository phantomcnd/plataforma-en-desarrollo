import { validacion as t } from "../textos/validacion";
import type { Campo } from "../componentes/CampoFormulario";
import { fechaCorta } from "./fecha";
import { interpolar } from "./plantilla";
type Valores = Record<string, string>;
/** Misma regla que `sitap_cedula_valida` de la base: 10 dígitos, provincia, tercer dígito y módulo 10. */
export function cedulaValida(texto: string): boolean {
  if (!/^[0-9]{10}$/.test(texto)) return false;
  const provincia = Number(texto.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30) || Number(texto[2]) >= 6)
    return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    const v = Number(texto[i]) * (i % 2 === 0 ? 2 : 1);
    suma += v > 9 ? v - 9 : v;
  }
  return (10 - (suma % 10)) % 10 === Number(texto[9]);
}
/** Al escribir la cédula solo quedan números, hasta 10. */
export const filtroCedula = (v: string) => v.replace(/\D/g, "").slice(0, 10);
/** Al escribir el pasaporte solo quedan letras (en mayúscula) y números, hasta 13. */
export const filtroPasaporte = (v: string) =>
  v
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 13);
/** Aplica el filtro de cada campo (también si cambió otro campo del que depende, como el tipo de documento). */
export function filtrar(campos: Campo[], valores: Valores): Valores {
  const limpios = { ...valores };
  for (const c of campos) {
    const filtro = c.dinamico?.(limpios).filtro ?? c.filtro;
    const v = limpios[c.clave];
    if (filtro && v) limpios[c.clave] = filtro(v);
  }
  return limpios;
}
const correoValido = (v: string) =>
  /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v);
const fechaValida = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (!m) return false;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return anio >= 1900 && anio <= 2100 && f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia;
};
/** Pareja «inicio → fin»: el fin no puede ir antes del inicio. */
const rangos: [fin: string, inicio: string, mensaje: string][] = [
  ["fecha_hasta", "fecha_desde", t.fechaRango],
  ["hora_salida", "hora_entrada", t.horaRango],
  ["regreso_almuerzo", "hora_almuerzo", t.horaRango],
];
function validarUno(c: Campo, v: string, valores: Valores): string {
  const texto = v.trim();
  if (!texto)
    return c.opcional
      ? ""
      : c.tipo === "dias"
        ? t.elegirDias
        : c.opciones
          ? t.elegir
          : t.obligatorio;
  if (c.opciones) return c.opciones.some((o) => o.valor === texto) ? "" : t.elegir;
  if (c.tipo === "email") return correoValido(texto) ? "" : t.correo;
  if (c.tipo === "date" || c.tipo === "datetime-local") {
    if (!fechaValida(texto)) return t.fecha;
    // Las fechas «AAAA-MM-DD» (y con hora) se comparan bien como texto.
    if (c.minimo && texto < c.minimo)
      return interpolar(t.fechaMinima, { fecha: fechaCorta(c.minimo) ?? c.minimo });
    if (c.maximo && texto > c.maximo)
      return c.tipo === "datetime-local"
        ? t.momentoFuturo
        : interpolar(t.fechaMaxima, { fecha: fechaCorta(c.maximo) ?? c.maximo });
    return "";
  }
  if (c.tipo === "number") {
    const n = Number(texto);
    if (!Number.isFinite(n)) return t.numero;
    if (c.positivo && n <= 0) return t.numeroPositivo;
    return n < 0 && !c.negativo ? t.numeroNegativo : "";
  }
  // Misma regla que `privado.validar_persona`: letras del español, espacio, punto, apóstrofo y guion; de 3 a 120.
  if (c.clave === "nombres")
    return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ'’. -]{2,119}$/.test(texto)
      ? ""
      : t.nombres;
  if (c.clave === "documento") {
    if (valores["tipo_documento"] === "pasaporte")
      return /^[A-Za-z0-9]{8,13}$/.test(texto) ? "" : t.pasaporte;
    return cedulaValida(texto) ? "" : t.cedula;
  }
  if (c.clave === "motivo" && texto.length < 10) return t.motivoCorto;
  return texto.length > (c.tipo === "area" ? 2000 : 200) ? t.largo : "";
}
/** Devuelve un mensaje por cada campo mal llenado (vacío si todo está bien). */
export function validarCampos(campos: Campo[], valores: Valores): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const c of campos) {
    if (c.tipo === "file") continue;
    const mensaje = validarUno(c, valores[c.clave] ?? "", valores);
    if (mensaje) errores[c.clave] = mensaje;
  }
  for (const [fin, inicio, mensaje] of rangos) {
    const [a, b] = [valores[inicio], valores[fin]];
    if (!errores[fin] && a && b && b < a) errores[fin] = mensaje;
  }
  // La hora de regreso debe ser posterior a la de salida solo si es el mismo día; con dos fechas
  // (personal operativo) puede ser «menor» porque regresa otro día.
  // El almuerzo de un horario se escribe completo (salida y regreso) o no se escribe.
  for (const [a, b] of [
    ["hora_almuerzo", "regreso_almuerzo"],
    ["regreso_almuerzo", "hora_almuerzo"],
  ] as const)
    if (campos.some((c) => c.clave === a) && !valores[a] && valores[b] && !errores[a])
      errores[a] = t.obligatorio;
  const mismoDia =
    !campos.some((c) => c.clave === "fecha_hasta") ||
    valores["fecha_desde"] === valores["fecha_hasta"];
  const [salida, regreso] = [valores["hora_desde"], valores["hora_hasta"]];
  if (!errores["hora_hasta"] && mismoDia && salida && regreso && regreso <= salida)
    errores["hora_hasta"] = t.horaRango;
  return errores;
}
