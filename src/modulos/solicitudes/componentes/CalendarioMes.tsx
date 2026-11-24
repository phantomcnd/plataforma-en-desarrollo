import { Link } from "@tanstack/react-router";
import type { Fila } from "@/compartido/datos/rpc";
import { textos } from "@/compartido/textos/textos";
import { valor } from "@/compartido/utilidades/valor";
import { presentarSolicitud } from "@/compartido/utilidades/solicitud";

const dosCifras = (n: number) => String(n).padStart(2, "0");

/**
 * El mes en una cuadrícula de lunes a domingo. Cada solicitud aparece en todos los días que cubre.
 * En pantallas angostas solo se muestran los días que tienen algo, uno debajo de otro.
 */
export function CalendarioMes({ mes, filas }: { mes: string; filas: Fila[] }) {
  const [anio = 2026, numeroMes = 1] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, numeroMes, 0)).getUTCDate();
  // Lunes = 0 … domingo = 6.
  const huecos = (new Date(Date.UTC(anio, numeroMes - 1, 1)).getUTCDay() + 6) % 7;
  const items = filas.map((f) => ({
    desde: String(f["fecha_desde"]),
    hasta: String(f["fecha_hasta"]),
    fila: presentarSolicitud(f),
  }));
  const dia = (n: number) => `${mes}-${dosCifras(n)}`;
  const de = (iso: string) =>
    items.filter((x) => x.desde <= iso && x.hasta >= iso).map((x) => x.fila);
  return (
    <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-7">
      {textos.panel.dias.map((nombre) => (
        <div
          key={nombre}
          className="hidden bg-muted p-2 text-center text-base font-semibold md:block"
        >
          {nombre}
        </div>
      ))}
      {Array.from({ length: huecos }, (_, i) => (
        <div key={`hueco-${i}`} aria-hidden="true" className="hidden bg-muted/30 md:block" />
      ))}
      {Array.from({ length: ultimo }, (_, i) => {
        const n = i + 1;
        const delDia = de(dia(n));
        const nombreDia = textos.panel.dias[(huecos + i) % 7];
        return (
          <div key={n} className={`min-h-24 bg-card p-2 ${delDia.length ? "" : "max-md:hidden"}`}>
            <p className="text-base font-semibold text-muted-foreground">
              <span className="md:hidden">{nombreDia} </span>
              {n}
            </p>
            <ul className="mt-1 grid max-h-44 gap-1 overflow-y-auto">
              {delDia.map((f) => (
                <li key={String(f["id"])} className="rounded bg-muted/60 px-2 py-1 text-base">
                  <Link
                    to="/solicitud/$id"
                    params={{ id: String(f["id"]) }}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {valor(f["nombres"])}
                  </Link>
                  <span className="block text-muted-foreground">
                    {valor(f["tipo"])}
                    {f["estado"] === "pendiente" || f["estado"] === "aprobada_jefe"
                      ? ` · ${valor(f["estado"])}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
