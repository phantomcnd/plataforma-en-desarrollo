export function interpolar(plantilla: string, datos: Record<string, unknown>): string {
  return plantilla.replace(/\{([^}]+)\}/g, (_, clave: string) => String(datos[clave] ?? ""));
}
