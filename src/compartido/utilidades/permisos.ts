import { textos } from "../textos/textos";
import type { Resumen } from "../datos/consultas";
type Rol = Resumen["rol"];
const todos: Rol[] = ["administrador", "talento_humano", "jefe", "funcionario"];
const gestion: Rol[] = ["administrador", "talento_humano"];
export const secciones = [
  { ruta: "/panel", titulo: textos.titulos.inicio, roles: todos },
  {
    ruta: "/por-aprobar",
    titulo: textos.titulos.aprobaciones,
    roles: ["administrador", "talento_humano", "jefe"] as Rol[],
  },
  { ruta: "/personal", titulo: textos.titulos.personal, roles: gestion },
  { ruta: "/mi-equipo", titulo: textos.titulos.equipo, roles: ["jefe"] as Rol[] },
  {
    ruta: "/asistencia",
    titulo: textos.titulos.asistencia,
    roles: ["administrador", "talento_humano", "jefe"] as Rol[],
  },
  { ruta: "/solicitudes", titulo: textos.titulos.solicitudes, roles: gestion },
  {
    ruta: "/novedades",
    titulo: textos.titulos.novedades,
    roles: ["administrador", "talento_humano", "jefe"] as Rol[],
  },
  { ruta: "/agenda", titulo: textos.titulos.agenda, roles: todos },
  {
    ruta: "/indicadores-reportes",
    titulo: textos.titulos.indicadores,
    roles: ["administrador", "talento_humano", "jefe"] as Rol[],
  },
  { ruta: "/catalogos", titulo: textos.titulos.catalogos, roles: gestion },
  { ruta: "/cuentas", titulo: textos.titulos.cuentas, roles: ["administrador"] as Rol[] },
  { ruta: "/mis-solicitudes", titulo: textos.titulos.propias, roles: todos, ficha: true },
  { ruta: "/mi-asistencia", titulo: textos.titulos.miAsistencia, roles: todos, ficha: true },
  { ruta: "/mi-ficha", titulo: textos.titulos.ficha, roles: todos, ficha: true },
] as const;
export function puedeVer(rol: Rol, ruta: string) {
  return secciones.find((s) => s.ruta === ruta)?.roles.includes(rol) ?? false;
}
