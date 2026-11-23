import { flujo } from "@/compartido/textos/flujo";
import { interpolar } from "@/compartido/utilidades/plantilla";
import type { Persona } from "./TarjetaDepartamento";

/**
 * Puede ser jefe quien ya ingresó al sistema, con la cuenta activa y rol Funcionario o Jefe (0062: a un Funcionario el rol
 * Jefe se le da solo). Es lo mismo que exige el servidor: quien no ingresó, no tiene cuenta, la tiene desactivada o es
 * Talento Humano o Administrador (ya dan la aprobación final) no puede ser jefe.
 */
export const puedeSerJefe = (p: Persona) =>
  p.cuenta === "activa" && (p.rol === "funcionario" || p.rol === "jefe");

/** Por qué una persona no puede ser jefe, en palabras (vacío si sí puede). */
export function motivoNoJefe(p: Persona): string {
  if (puedeSerJefe(p)) return "";
  const t =
    p.cuenta === "sin_cuenta"
      ? flujo.necesitaCuenta
      : p.cuenta === "sin_ingresar"
        ? flujo.sinIngresar
        : p.cuenta === "inactiva"
          ? flujo.cuentaInactiva
          : flujo.esGestion;
  return interpolar(t, {
    nombre: p.nombres,
    rol: flujo.roles[p.rol as keyof typeof flujo.roles] ?? "",
  });
}

/** Lo que se ve junto al código: el rol si no es Funcionario y, si no puede entrar todavía, por qué. */
export function etiquetaCuenta(p: Persona): string {
  const rol = flujo.roles[p.rol as keyof typeof flujo.roles] ?? "";
  const estado =
    p.cuenta === "sin_cuenta"
      ? flujo.sinCuenta
      : p.cuenta === "sin_ingresar"
        ? flujo.aunNoIngresa
        : p.cuenta === "inactiva"
          ? flujo.inactiva
          : "";
  return [rol, estado].filter(Boolean).join(" · ");
}
