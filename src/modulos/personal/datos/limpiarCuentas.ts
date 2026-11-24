/** Lo mínimo que se usa del administrador de cuentas de Supabase (así se puede probar sin conectarse). */
export type AdminCuentas = {
  listUsers: (p: { page: number; perPage: number }) => Promise<{
    data: {
      users: { id: string; email?: string | undefined; last_sign_in_at?: string | undefined }[];
    };
    error: { message: string } | null;
  }>;
  deleteUser: (id: string) => Promise<{ error: { message: string } | null }>;
};

export const USUARIOS_POR_PAGINA = 1000;
// Tope de seguridad: 50 000 usuarios. Si se llega a él sin terminar, se avisa que la limpieza no se pudo confirmar.
export const MAXIMO_PAGINAS = 50;

/**
 * Elimina las cuentas de acceso de esos correos que NUNCA ingresaron. Devuelve `true` si alguna cuenta quedó (porque ya se
 * usó, porque no se pudo borrar o porque la búsqueda no terminó).
 *
 * Primero se buscan TODAS las cuentas sin borrar nada: borrar mientras se recorren las páginas corre los resultados y
 * se saltaría a alguien. Un correo que no está en la lista completa no tiene cuenta (por ejemplo, una invitación que
 * nunca se aceptó): no queda nada por borrar.
 */
export async function limpiarCuentas(admin: AdminCuentas, correos: Set<string>): Promise<boolean> {
  const pendientes = new Set(correos);
  const cuentas: { id: string; usada: boolean }[] = [];
  let completo = false;
  for (let pagina = 1; pagina <= MAXIMO_PAGINAS; pagina++) {
    const lista = await admin.listUsers({ page: pagina, perPage: USUARIOS_POR_PAGINA });
    if (lista.error) throw new Error(lista.error.message);
    for (const u of lista.data.users) {
      const correo = u.email?.toLowerCase();
      if (!correo || !pendientes.delete(correo)) continue;
      cuentas.push({ id: u.id, usada: Boolean(u.last_sign_in_at) });
    }
    if (pendientes.size === 0 || lista.data.users.length < USUARIOS_POR_PAGINA) {
      completo = true;
      break;
    }
  }
  // Si la búsqueda se cortó antes de terminar con correos sin encontrar, no se puede asegurar la limpieza.
  let quedo = !completo && pendientes.size > 0;
  // Solo se borran cuentas que nunca ingresaron: una cuenta usada no se toca.
  for (const c of cuentas) {
    if (c.usada) {
      quedo = true;
      continue;
    }
    const borrada = await admin.deleteUser(c.id);
    if (borrada.error) {
      console.error("[eliminarPersona] no se pudo eliminar la cuenta:", borrada.error.message);
      quedo = true;
    }
  }
  return quedo;
}
