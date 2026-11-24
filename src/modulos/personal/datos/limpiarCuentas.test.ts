import { describe, expect, it } from "vitest";
import {
  limpiarCuentas,
  MAXIMO_PAGINAS,
  USUARIOS_POR_PAGINA,
  type AdminCuentas,
} from "./limpiarCuentas";

type U = { id: string; email: string; last_sign_in_at?: string };

/** Un administrador falso: las páginas se calculan sobre la lista ACTUAL, así que borrar corre los resultados (como en la realidad). */
function falso(usuarios: U[], opciones: { falla?: Set<string> } = {}) {
  const borrados: string[] = [];
  const admin: AdminCuentas = {
    listUsers: async ({ page, perPage }) => ({
      data: { users: usuarios.slice((page - 1) * perPage, page * perPage) },
      error: null,
    }),
    deleteUser: async (id) => {
      if (opciones.falla?.has(id)) return { error: { message: "no se pudo" } };
      const i = usuarios.findIndex((u) => u.id === id);
      if (i >= 0) usuarios.splice(i, 1);
      borrados.push(id);
      return { error: null };
    },
  };
  return { admin, borrados };
}
const relleno = (n: number): U[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    email: `otro${i}@x.com`,
    last_sign_in_at: "2026-01-01",
  }));

describe("limpiarCuentas", () => {
  it("borra las cuentas que nunca ingresaron y dice que no quedó nada", async () => {
    const { admin, borrados } = falso([{ id: "a", email: "A@x.com" }]);
    expect(await limpiarCuentas(admin, new Set(["a@x.com"]))).toBe(false);
    expect(borrados).toEqual(["a"]);
  });

  it("no toca una cuenta ya usada y avisa que quedó", async () => {
    const { admin, borrados } = falso([
      { id: "a", email: "a@x.com", last_sign_in_at: "2026-11-01" },
    ]);
    expect(await limpiarCuentas(admin, new Set(["a@x.com"]))).toBe(true);
    expect(borrados).toEqual([]);
  });

  it("borrar durante el recorrido no hace saltar a nadie: encuentra las cuentas de la segunda página", async () => {
    // Dos cuentas a borrar: una en la página 1 (posición 5) y otra en la página 2. Borrar la primera correría la lista.
    const usuarios: U[] = relleno(USUARIOS_POR_PAGINA + 20);
    usuarios[5] = { id: "uno", email: "uno@x.com" };
    usuarios[USUARIOS_POR_PAGINA + 3] = { id: "dos", email: "dos@x.com" };
    usuarios[USUARIOS_POR_PAGINA] = { id: "tres", email: "tres@x.com" };
    const { admin, borrados } = falso(usuarios);
    expect(await limpiarCuentas(admin, new Set(["uno@x.com", "dos@x.com", "tres@x.com"]))).toBe(
      false,
    );
    expect(borrados.sort()).toEqual(["dos", "tres", "uno"]);
  });

  it("si no se puede borrar una cuenta, avisa que quedó", async () => {
    const { admin } = falso([{ id: "a", email: "a@x.com" }], { falla: new Set(["a"]) });
    expect(await limpiarCuentas(admin, new Set(["a@x.com"]))).toBe(true);
  });

  it("un correo sin cuenta (lista completa) no deja nada pendiente", async () => {
    const { admin, borrados } = falso(relleno(3));
    expect(await limpiarCuentas(admin, new Set(["nadie@x.com"]))).toBe(false);
    expect(borrados).toEqual([]);
  });

  it("si la búsqueda se corta antes de terminar con correos sin encontrar, avisa que no se pudo confirmar", async () => {
    // Siempre devuelve una página llena: nunca termina, así que se llega al tope de páginas.
    const admin: AdminCuentas = {
      listUsers: async () => ({ data: { users: relleno(USUARIOS_POR_PAGINA) }, error: null }),
      deleteUser: async () => ({ error: null }),
    };
    expect(await limpiarCuentas(admin, new Set(["nadie@x.com"]))).toBe(true);
    expect(MAXIMO_PAGINAS).toBeGreaterThan(1);
  });

  it("si falla la lista, se propaga el error (el servidor responde «quedó»)", async () => {
    const admin: AdminCuentas = {
      listUsers: async () => ({ data: { users: [] }, error: { message: "caído" } }),
      deleteUser: async () => ({ error: null }),
    };
    await expect(limpiarCuentas(admin, new Set(["a@x.com"]))).rejects.toThrow("caído");
  });
});
