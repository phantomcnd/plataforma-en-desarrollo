import type { Fila } from "@/compartido/datos/rpc";

export type Rol = "administrador" | "talento_humano" | "jefe" | "funcionario";
/** En el orden en que se explican (REGLAS-NEGOCIO.md). */
export const ROLES: Rol[] = ["administrador", "talento_humano", "jefe", "funcionario"];
/** Los que se asignan desde «Cuentas y roles». Jefe se deriva de la jefatura configurada por departamento. */
export const ROLES_ASIGNABLES: Rol[] = ["funcionario", "talento_humano", "administrador"];

/** `sin_ingresar`: cuenta creada que nunca ingresó; `inactiva`: desactivada o con la ficha de baja. */
export type EstadoCuenta = "activa" | "sin_ingresar" | "inactiva" | "fallida";
export type Cuenta = {
  id: string;
  /** Vacío hasta que la persona ingresa por primera vez. */
  userId: string | null;
  correo: string;
  rol: Rol;
  /** La ficha ya vinculada a la cuenta (solo existe después del primer ingreso). */
  empleadoId: string | null;
  /** Ficha que se preparó al crear una invitación, todavía no vinculada a una cuenta usada. */
  invitacionEmpleadoId?: string | null;
  /** Departamento(s) que dirige esta persona, independientemente del rol de su cuenta. */
  departamentoJefatura?: string | null;
  /** La persona de la cuenta: la ficha vinculada o, mientras no ingresa, la ficha para la que se creó. */
  ficha: string | null;
  fichaCodigo: string | null;
  estado: EstadoCuenta;
  /** Existía antes del sistema de invitaciones (por ejemplo, una cuenta de Google). */
  existente: boolean;
};

export type Filtro = "todas" | Rol | "sin_ficha";

const texto = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
export const aCuenta = (f: Fila): Cuenta => ({
  id: String(f["id"]),
  userId: texto(f["user_id"]),
  correo: String(f["correo"] ?? ""),
  rol: String(f["rol"] ?? "funcionario") as Rol,
  empleadoId: texto(f["empleado_id"]),
  invitacionEmpleadoId: texto(f["invitacion_empleado_id"]),
  departamentoJefatura: texto(f["departamento_jefatura"]),
  ficha: texto(f["ficha"]),
  fichaCodigo: texto(f["ficha_codigo"]),
  estado: String(f["estado"] ?? "activa") as EstadoCuenta,
  existente: f["existente"] === true,
});

export const yaIngreso = (c: Cuenta) => c.userId !== null;
/** Ingresó pero no tiene ficha: al entrar solo ve un aviso y no recibe nada (salvo el Administrador, que puede no tener). */
export const sinFicha = (c: Cuenta) =>
  yaIngreso(c) && c.empleadoId === null && c.rol !== "administrador" && c.estado === "activa";
/** El rol solo se cambia cuando la cuenta ya ingresó una vez (antes todavía no tiene fila de rol). */
export const puedeCambiarRol = (c: Cuenta) => yaIngreso(c) && c.estado !== "fallida";
export const puedeVincular = (c: Cuenta) => yaIngreso(c) && c.empleadoId === null;
export const puedeDesvincular = (c: Cuenta) => c.empleadoId !== null;
export const puedeEliminarAlta = (c: Cuenta) =>
  c.estado === "sin_ingresar" && c.invitacionEmpleadoId != null;
export const puedeCancelarInvitacion = (c: Cuenta) =>
  c.estado === "sin_ingresar" && c.invitacionEmpleadoId == null;
export const puedeDarDeBaja = (c: Cuenta) =>
  (c.estado === "activa" || c.estado === "sin_ingresar") &&
  (c.empleadoId !== null || c.invitacionEmpleadoId != null);
/** Cómo se nombra a la cuenta en los mensajes: la persona o, si no hay, el correo. */
export const nombreDe = (c: Cuenta) => c.ficha ?? c.correo;

export function contarPorRol(cuentas: Cuenta[]): Record<Rol, number> {
  const n: Record<Rol, number> = { administrador: 0, talento_humano: 0, jefe: 0, funcionario: 0 };
  for (const c of cuentas) if (c.rol in n) n[c.rol] += 1;
  return n;
}

const sinTildes = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
/** Filtra por rol (o «sin ficha») y por lo que se escribió en el buscador (correo, nombre o código). */
export function filtrar(cuentas: Cuenta[], filtro: Filtro, buscar: string): Cuenta[] {
  const b = sinTildes(buscar.trim());
  return cuentas.filter(
    (c) =>
      (filtro === "todas" || (filtro === "sin_ficha" ? sinFicha(c) : c.rol === filtro)) &&
      (!b || sinTildes(`${c.correo} ${c.ficha ?? ""} ${c.fichaCodigo ?? ""}`).includes(b)),
  );
}

export type OpcionFicha = {
  valor: string;
  titulo: string;
  /** Correo de la cuenta que ya tiene esta ficha (una ficha solo puede tener una cuenta); vacío si está libre. */
  ocupadaPor: string | null;
};
/**
 * Las fichas activas para vincular. Las libres van primero; las que ya tienen cuenta se ofrecen igual, marcadas, para
 * poder decir cuál es esa cuenta (`listar_personal` da `tiene_acceso`; el correo sale de la lista de cuentas).
 */
export function fichasParaVincular(
  personas: Fila[],
  cuentas: Cuenta[],
  marca: string,
): OpcionFicha[] {
  const correoDe = new Map<string, string>();
  for (const c of cuentas) if (c.empleadoId) correoDe.set(c.empleadoId, c.correo);
  return personas
    .filter((p) => p["activo"] === true)
    .map((p) => {
      const id = String(p["id"]);
      const ocupadaPor = p["tiene_acceso"] === true ? (correoDe.get(id) ?? "otra cuenta") : null;
      return {
        valor: id,
        titulo: `${String(p["codigo"])} · ${String(p["nombres"])}${ocupadaPor ? ` — ${marca}` : ""}`,
        ocupadaPor,
      };
    })
    .sort((a, b) => Number(a.ocupadaPor !== null) - Number(b.ocupadaPor !== null));
}
