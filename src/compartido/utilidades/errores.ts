import { textos } from "../textos/textos";
import { ErrorServidor } from "../datos/rpc";
export function errorAmigable(error: unknown): string {
  if (error instanceof ErrorServidor && error.codigo in textos.errores)
    return textos.errores[error.codigo as keyof typeof textos.errores];
  return textos.errores.ERROR_DESCONOCIDO;
}
