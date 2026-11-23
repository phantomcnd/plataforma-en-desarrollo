import type { ReactNode } from "react";
import { cifra, porcentaje } from "./cifras";

/**
 * Gráficos simples de Indicadores, hechos con HTML y SVG (sin librerías): tarjeta de cifra, dona, barras
 * horizontales, columnas por mes y barra de partes. Cada marca lleva su número visible y su descripción al pasar
 * el cursor (`title`); el color nunca es lo único que dice qué es: siempre hay leyenda o rótulo.
 */

export type Parte = { nombre: string; valor: number; color: string };

/** Un bloque del tablero, con título y una línea que explica qué se cuenta. */
export function Bloque({
  titulo,
  ayuda,
  children,
  className = "",
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-border bg-card p-4 shadow-panel ${className}`}
    >
      <h3 className="text-base font-bold">{titulo}</h3>
      {ayuda && <p className="mb-3 text-sm text-muted-foreground">{ayuda}</p>}
      {children}
    </section>
  );
}

/** Una cifra grande con su explicación debajo. */
export function Cifra({
  titulo,
  valor,
  detalle,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card p-4 shadow-panel">
      <dt className="text-sm font-medium text-muted-foreground">{titulo}</dt>
      <dd className="mt-1 font-display text-3xl font-extrabold">{valor}</dd>
      {detalle && <dd className="text-sm text-muted-foreground">{detalle}</dd>}
    </div>
  );
}

/** Leyenda: muestra, nombre, número y porcentaje (lo mismo que dice el color, en palabras). */
function Leyenda({ partes }: { partes: Parte[] }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  return (
    <ul className="grid gap-1.5">
      {partes.map((p) => (
        <li key={p.nombre} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-3 shrink-0 rounded-sm"
            style={{ background: p.color }}
          />
          <span className="min-w-0 flex-1">{p.nombre}</span>
          <span className="font-semibold tabular-nums">{cifra(p.valor)}</span>
          <span className="w-16 text-right text-sm text-muted-foreground tabular-nums">
            {porcentaje(p.valor, total)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Dona de partes de un todo (pocas partes); en el centro, la cifra principal. */
export function Dona({
  partes,
  centro,
  subCentro,
}: {
  partes: Parte[];
  centro: string;
  subCentro: string;
}) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  const r = 40;
  const largo = 2 * Math.PI * r;
  let recorrido = 0;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg
        viewBox="0 0 100 100"
        className="size-40 shrink-0"
        role="img"
        aria-label={`${centro} ${subCentro}`}
      >
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--rejilla)" strokeWidth="14" />
        {total > 0 &&
          partes
            .filter((p) => p.valor > 0)
            .map((p) => {
              const tramo = (p.valor / total) * largo;
              const desde = recorrido;
              recorrido += tramo;
              return (
                <circle
                  key={p.nombre}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke={p.color}
                  strokeWidth="14"
                  // Un hueco de 1 unidad entre partes para que se distingan sin depender del color.
                  strokeDasharray={`${Math.max(tramo - 1, 0.5)} ${largo}`}
                  strokeDashoffset={-desde}
                  transform="rotate(-90 50 50)"
                >
                  <title>{`${p.nombre}: ${cifra(p.valor)} (${porcentaje(p.valor, total)})`}</title>
                </circle>
              );
            })}
        <text
          x="50"
          y="49"
          textAnchor="middle"
          className="fill-foreground text-[15px] font-extrabold"
        >
          {centro}
        </text>
        <text x="50" y="62" textAnchor="middle" className="fill-muted-foreground text-[7px]">
          {subCentro}
        </text>
      </svg>
      <div className="w-full min-w-0">
        <Leyenda partes={partes} />
      </div>
    </div>
  );
}

/** Barras horizontales ordenadas: el nombre arriba, la barra y su número al lado. */
export function Barras({
  filas,
  color = "var(--serie-1)",
  vacio,
  sufijo = "",
  tope,
}: {
  filas: { nombre: string; valor: number; detalle?: string }[];
  color?: string;
  vacio: string;
  /** Unidad detrás del número (por ejemplo, « %»). */
  sufijo?: string;
  /** Escala fija (100 para porcentajes); sin ella, la barra más larga es la mayor. */
  tope?: number;
}) {
  const maximo = tope ?? Math.max(0, ...filas.map((f) => f.valor));
  if (!filas.length || maximo === 0) return <p className="text-muted-foreground">{vacio}</p>;
  return (
    <ul className="grid gap-3">
      {filas.map((f) => (
        <li key={f.nombre} title={f.detalle ? `${f.nombre}: ${f.detalle}` : f.nombre}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{f.nombre}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {cifra(f.valor)}
              {sufijo}
            </span>
          </div>
          <div className="mt-1 h-3 rounded-full bg-muted">
            <div
              className="h-3 rounded-full"
              style={{ width: `${Math.max((f.valor / maximo) * 100, 2)}%`, background: color }}
            />
          </div>
          {f.detalle && <p className="mt-0.5 text-sm text-muted-foreground">{f.detalle}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Columnas agrupadas por periodo (por ejemplo, atrasos, faltas y salidas de cada mes), con una sola escala. */
export function Columnas({
  grupos,
  series,
  vacio,
}: {
  grupos: { etiqueta: string; valores: number[] }[];
  series: { nombre: string; color: string }[];
  vacio: string;
}) {
  const maximo = Math.max(0, ...grupos.flatMap((g) => g.valores));
  if (!grupos.length || maximo === 0) return <p className="text-muted-foreground">{vacio}</p>;
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
        {series.map((s) => (
          <li key={s.nombre} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className="size-3 rounded-sm"
              style={{ background: s.color }}
            />
            {s.nombre}
          </li>
        ))}
      </ul>
      <div className="flex h-52 items-end gap-4 overflow-x-auto border-b border-[var(--rejilla)] pb-1">
        {grupos.map((g) => (
          <div key={g.etiqueta} className="flex h-full min-w-16 flex-1 flex-col justify-end">
            <div className="flex h-full items-end justify-center gap-0.5">
              {g.valores.map((v, i) => (
                <div
                  key={series[i]?.nombre ?? i}
                  className="flex h-full w-5 flex-col items-center justify-end"
                >
                  <span className="text-xs font-semibold tabular-nums">
                    {v > 0 ? cifra(v) : ""}
                  </span>
                  <div
                    className="w-full rounded-t"
                    title={`${g.etiqueta} · ${series[i]?.nombre ?? ""}: ${cifra(v)}`}
                    style={{ height: `${(v / maximo) * 85}%`, background: series[i]?.color }}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-4 overflow-x-auto pt-1">
        {grupos.map((g) => (
          <span
            key={g.etiqueta}
            className="min-w-16 flex-1 text-center text-sm text-muted-foreground"
          >
            {g.etiqueta}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Una barra dividida en partes (por ejemplo, solicitudes en trámite, aprobadas y rechazadas), con leyenda. */
export function BarraPartes({ partes, vacio }: { partes: Parte[]; vacio: string }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  if (total === 0) return <p className="text-muted-foreground">{vacio}</p>;
  return (
    <div className="grid gap-3">
      <div className="flex h-5 gap-0.5 overflow-hidden rounded-full">
        {partes
          .filter((p) => p.valor > 0)
          .map((p) => (
            <div
              key={p.nombre}
              title={`${p.nombre}: ${cifra(p.valor)} (${porcentaje(p.valor, total)})`}
              style={{ width: `${(p.valor / total) * 100}%`, background: p.color }}
            />
          ))}
      </div>
      <Leyenda partes={partes} />
    </div>
  );
}
