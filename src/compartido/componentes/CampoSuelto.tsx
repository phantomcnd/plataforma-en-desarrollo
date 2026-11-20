import type { ReactNode } from "react";
/**
 * Un campo fuera de un formulario (filtros, fechas, archivos): etiqueta visible encima y un ancho acotado,
 * para que no se estire por toda la fila. `ancho` cambia la medida (por defecto 16 rem en pantallas medianas).
 */
export function CampoSuelto({
  etiqueta,
  ancho = "sm:w-64",
  children,
}: {
  etiqueta: string;
  ancho?: string;
  children: ReactNode;
}) {
  return (
    <label className={`grid w-full gap-1 text-base font-medium ${ancho}`}>
      {etiqueta}
      {children}
    </label>
  );
}
