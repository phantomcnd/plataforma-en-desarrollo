import { textos } from "../textos/textos";
import type { Resumen } from "../datos/consultas";
type Rol = Resumen["rol"];
const todos: Rol[] = ["administrador", "talento_humano", "jefe", "funcionario"];
const gestion: Rol[] = ["administrador", "talento_humano"];
const conEquipo: Rol[] = ["administrador", "talento_humano", "jefe"];
/** Categorías del menú lateral, en el orden en que se muestran. «Inicio» va suelto, arriba. */
export const grupos = ["espacio", "tramites", "personal", "asistencia", "configuracion"] as const;
export type Grupo = (typeof grupos)[number];
export type Seccion = {
  ruta: string;
  titulo: string;
  roles: Rol[];
  /** Categoría del menú; sin categoría = enlace suelto. */
  grupo?: Grupo;
  /** Solo se muestra si la cuenta tiene ficha. */
  ficha?: true;
  /** Acceso adicional para la persona designada como aprobadora de solicitudes de jefes. */
  aprobadorJefes?: true;
};
export const secciones: Seccion[] = [
  { ruta: "/panel", titulo: textos.titulos.inicio, roles: todos },
  {
    ruta: "/mis-solicitudes",
    titulo: textos.titulos.propias,
    roles: todos,
    grupo: "espacio",
    ficha: true,
  },
  {
    ruta: "/mi-asistencia",
    titulo: textos.titulos.miAsistencia,
    roles: todos,
    grupo: "espacio",
    ficha: true,
  },
  { ruta: "/mi-ficha", titulo: textos.titulos.ficha, roles: todos, grupo: "espacio", ficha: true },
  { ruta: "/agenda", titulo: textos.titulos.agenda, roles: todos, grupo: "espacio" },
  {
    ruta: "/por-aprobar",
    titulo: textos.titulos.aprobaciones,
    roles: conEquipo,
    grupo: "tramites",
    aprobadorJefes: true,
  },
  { ruta: "/solicitudes", titulo: textos.titulos.solicitudes, roles: gestion, grupo: "tramites" },
  {
    ruta: "/flujo-aprobacion",
    titulo: textos.titulos.flujo,
    roles: gestion,
    grupo: "tramites",
  },
  { ruta: "/personal", titulo: textos.titulos.personal, roles: gestion, grupo: "personal" },
  { ruta: "/mi-equipo", titulo: textos.titulos.equipo, roles: ["jefe"], grupo: "personal" },
  { ruta: "/novedades", titulo: textos.titulos.novedades, roles: conEquipo, grupo: "personal" },
  { ruta: "/asistencia", titulo: textos.titulos.asistencia, roles: conEquipo, grupo: "asistencia" },
  {
    ruta: "/indicadores-reportes",
    titulo: textos.titulos.indicadores,
    roles: conEquipo,
    grupo: "asistencia",
  },
  { ruta: "/ajustes", titulo: textos.titulos.ajustes, roles: gestion, grupo: "configuracion" },
  {
    ruta: "/cuentas",
    titulo: textos.titulos.cuentas,
    roles: ["administrador"],
    grupo: "configuracion",
  },
];
/** Listas a las que vuelven las pantallas internas (detalle, formulario, carga por Excel). */
export type Lista =
  "/solicitudes" | "/mis-solicitudes" | "/por-aprobar" | "/personal" | "/mi-equipo" | "/asistencia";
/** Talento Humano o Administrador: ven a todo el personal y registran a nombre de otros. */
export const esGestion = (rol: Rol | undefined) => Boolean(rol && gestion.includes(rol));
/**
 * Lista a la que vuelve una pantalla de solicitudes: lo propio va a «Mis solicitudes»; lo de otra persona, a
 * «Solicitudes» (Talento Humano / Administrador) o a «Por aprobar» (Jefe).
 */
export const listaSolicitudes = (rol: Rol | undefined, propia: boolean): Lista =>
  propia ? "/mis-solicitudes" : rol === "jefe" ? "/por-aprobar" : "/solicitudes";
/** Roles que ven una pantalla del menú: la misma lista que decide si aparece en el menú. */
export const rolesDe = (ruta: string): Rol[] => secciones.find((s) => s.ruta === ruta)?.roles ?? [];
export function puedeVer(rol: Rol, ruta: string) {
  return secciones.find((s) => s.ruta === ruta)?.roles.includes(rol) ?? false;
}
