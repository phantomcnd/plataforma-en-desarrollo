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
  },
  { ruta: "/solicitudes", titulo: textos.titulos.solicitudes, roles: gestion, grupo: "tramites" },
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
  { ruta: "/catalogos", titulo: textos.titulos.catalogos, roles: gestion, grupo: "configuracion" },
  {
    ruta: "/cuentas",
    titulo: textos.titulos.cuentas,
    roles: ["administrador"],
    grupo: "configuracion",
  },
];
export function puedeVer(rol: Rol, ruta: string) {
  return secciones.find((s) => s.ruta === ruta)?.roles.includes(rol) ?? false;
}
