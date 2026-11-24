import { useCallback, useEffect, useState } from "react";

/** Cuánto se espera una consulta antes de ofrecer «Reintentar» (el mismo tiempo en todas las pantallas). */
export const TIEMPO_DE_ESPERA_MS = 15000;

/**
 * Dice si una consulta lleva demasiado tiempo cargando. `reiniciar` empieza a contar de nuevo (al reintentar), para que
 * el mensaje de error no se quede puesto mientras la nueva consulta todavía está en camino.
 */
export function useTiempoAgotado(pendiente: boolean, ms = TIEMPO_DE_ESPERA_MS) {
  const [agotado, setAgotado] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    setAgotado(false);
    if (!pendiente) return;
    const id = setTimeout(() => setAgotado(true), ms);
    return () => clearTimeout(id);
  }, [pendiente, vuelta, ms]);
  const reiniciar = useCallback(() => setVuelta((v) => v + 1), []);
  return { agotado: pendiente && agotado, reiniciar };
}
