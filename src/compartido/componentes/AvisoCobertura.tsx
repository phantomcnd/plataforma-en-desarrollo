import { Link } from "@tanstack/react-router";
import { AlertTriangle, Clock } from "lucide-react";
import { useCobertura } from "../datos/cobertura";
import { useResumen } from "../datos/consultas";
import { textos } from "../textos/textos";
import { esGestion } from "../utilidades/permisos";
import { interpolar } from "../utilidades/plantilla";

const t = textos.asistencia.cobertura;

/** «Ana, Luis y 2 más»: los primeros nombres y cuántos faltan por nombrar. */
function nombres(lista: string[], total: number, max: number): string {
  const vistos = lista.slice(0, max);
  const resto = total - vistos.length;
  const junto = vistos.join(", ");
  return resto > 0 ? `${junto}${interpolar(t.masNombres, { n: resto })}` : junto;
}

/**
 * Dos avisos para quien gestiona o dirige (Talento Humano, Administrador y Jefe), con datos del servidor:
 * - quiénes aún no han marcado su ingreso con la jornada de hoy empezada (en vivo; no cambia la regla de la falta);
 * - cuántas personas administrativas NO se evalúan por no tener un horario completo: sin él no hay atrasos ni faltas, y sin
 *   este aviso el «0» de las cifras engaña.
 * `compacto` es la versión de la tarjeta «Hoy» del Inicio. No sale nada si no hay nada que avisar.
 */
export function AvisoCobertura({
  departamento,
  compacto = false,
}: {
  departamento?: string | undefined;
  compacto?: boolean;
}) {
  const rol = useResumen().data?.rol;
  const c = useCobertura(departamento).data;
  const sinHorario = Number(c?.sin_horario ?? 0);
  const sinIngreso = Number(c?.sin_ingreso ?? 0);
  const textoHorario = interpolar(sinHorario === 1 ? t.una : t.varias, { n: sinHorario });
  const lista = c?.sin_ingreso_nombres ?? [];
  if (compacto)
    return (
      <>
        {sinIngreso > 0 && (
          <span className="mt-2 block text-sm font-normal">
            <span className="font-semibold">
              {interpolar(sinIngreso === 1 ? t.sinIngresoUna : t.sinIngresoVarias, {
                n: sinIngreso,
              })}
            </span>
            <span className="block text-muted-foreground">{nombres(lista, sinIngreso, 3)}</span>
          </span>
        )}
        {sinHorario > 0 && (
          <span className="mt-2 block text-sm font-normal text-muted-foreground">
            {textoHorario}
          </span>
        )}
      </>
    );
  return (
    <>
      {sinIngreso > 0 && (
        <p
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-card p-3 shadow-panel"
        >
          <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-electric" />
          <span>
            {interpolar(sinIngreso === 1 ? t.ahoraUna : t.ahoraVarias, { n: sinIngreso })}{" "}
            <strong>{nombres(lista, sinIngreso, 10)}</strong>
          </span>
        </p>
      )}
      {sinHorario > 0 && (
        <p
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-warning bg-warning/15 p-3"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <span>
            {textoHorario}{" "}
            {esGestion(rol) && (
              <Link to="/ajustes" className="font-medium text-primary underline">
                {t.ir}
              </Link>
            )}
          </span>
        </p>
      )}
    </>
  );
}
