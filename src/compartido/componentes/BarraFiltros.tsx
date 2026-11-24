import type { ReactNode } from "react";

/**
 * Filtros, búsqueda y fechas de una pantalla, dentro de un panel como el de la ficha y las tablas
 * (en vez de campos sueltos sobre el fondo de la página).
 */
export function BarraFiltros({ children }: { children: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4 shadow-panel">
      {children}
    </div>
  );
}
