export function candidatosReemplazo<T extends { id: string; estado: string }>(empleados: T[], titular: string): T[] {
  return empleados.filter(e => e.estado === 'activo' && e.id !== titular);
}