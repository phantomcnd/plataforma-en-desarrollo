import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
export type NombreRpc = keyof Database["public"]["Functions"];
export type Fila = Record<string, Json | undefined>;
export type Lista = { filas: Fila[]; total: number };
/** Filas por página de cada lista: el mismo número que el servidor usa por defecto (`p_limite` 25). */
export const POR_PAGINA = 25;
/** Listas de opciones completas (personas, departamentos, tipos…): se piden todas de una vez. */
export const TODAS = 5000;
export class ErrorServidor extends Error {
  constructor(
    public codigo: string,
    public datos?: string,
  ) {
    super(codigo);
  }
}
export async function llamarRpc<T>(
  nombre: NombreRpc,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await supabase.rpc(nombre, args as never);
  // Un dato repetido que la base rechaza por su regla de «único» (nombre de catálogo, fecha de feriado)
  // llega como texto técnico: se traduce a un código con mensaje propio.
  if (error?.code === "23505") throw new ErrorServidor("YA_EXISTE", error.details);
  if (error) throw new ErrorServidor(error.message, error.details);
  return data as T;
}
export const sesionActual = () => supabase.auth.getUser();
export const salir = () => supabase.auth.signOut();
export const escucharSesion = supabase.auth.onAuthStateChange.bind(supabase.auth);
export const ingresar = (email: string, password: string) =>
  supabase.auth.signInWithPassword({ email, password });
export const recuperar = (email: string) =>
  supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + "/definir-contrasena",
  });
export const definir = (password: string) => supabase.auth.updateUser({ password });
