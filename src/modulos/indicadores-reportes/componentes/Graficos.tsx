import type { ReactNode } from "react";
import { cifra, porcentaje } from "./cifras";

/**
 * Piezas del «Resumen con gráficos», hechas con HTML (sin librerías). Cada gráfico tiene una pregunta como título,
 * una línea que dice cómo leerlo y sus números escritos: el color nunca es lo único que dice qué es.
 */

export type Parte = { nombre: string; valor: number; color: string; texto?: string };

/** Una sección del resumen (Asistencia, Solicitudes, Vacaciones): número, título y a quién o qué cuenta. */
export function Seccion({
  numero,
  titulo,
  ayuda,
  children,
}: {
  numero: number;
  titulo: string;
  ayuda: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`seccion-${numero}`} className="grid gap-4">
      <header className="flex items-start gap-3 border-b border-border pb-3">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
        >
          {numero}
        </span>
        <div>
          <h2 id={`seccion-${numero}`} className="text-lg font-bold">
            {titulo}
          </h2>
          <p className="text-sm text-muted-foreground">{ayuda}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

/** Un gráfico dentro de su tarjeta: la pregunta que responde y cómo leerlo. */
export function Bloque({
  titulo,
  ayuda,
  children,
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-panel">
      <h3 className="text-base font-bold">{titulo}</h3>
      {ayuda && <p className="mt-0.5 text-sm text-muted-foreground">{ayuda}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Fila de cifras grandes; la primera puede ir resaltada (la cifra que más importa de la sección). */
export function Cifras({ children }: { children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</dl>;
}

/** Una cifra grande: qué es, el número y, debajo, de dónde sale. */
export function Cifra({
  titulo,
  valor,
  detalle,
  principal = false,
}: {
  titulo: string;
  valor: string;
  detalle?: string;
  principal?: boolean;
}) {
  return (
    <div
      className={`min-w-0 rounded-lg border bg-card p-4 shadow-panel ${principal ? "border-primary/40 ring-1 ring-primary/20" : "border-border"}`}
    >
      <dt className="text-sm font-medium text-muted-foreground">{titulo}</dt>
      <dd className="mt-1 text-3xl font-extrabold">{valor}</dd>
      {detalle && <dd className="mt-0.5 text-sm text-muted-foreground">{detalle}</dd>}
    </div>
  );
}

/**
 * Un todo dividido en partes (por ejemplo, los días de trabajo: a tiempo, tarde, faltó). Cada parte es un bloque con
 * su porcentaje escrito dentro si cabe; la leyenda dice el nombre y la cantidad de cada una.
 */
export function BarraDividida({ partes, vacio }: { partes: Parte[]; vacio: string }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  if (total === 0) return <p className="text-muted-foreground">{vacio}</p>;
  const resumen = partes.map((p) => `${p.nombre}: ${porcentaje(p.valor, total)}`).join(", ");
  return (
    <div className="grid gap-4">
      <div role="img" aria-label={resumen} className="flex h-7 gap-0.5">
        {partes
          .filter((p) => p.valor > 0)
          .map((p) => {
            const ancho = (p.valor / total) * 100;
            return (
              <div
                key={p.nombre}
                title={`${p.nombre}: ${p.texto ?? cifra(p.valor)} (${porcentaje(p.valor, total)})`}
                className="flex items-center rounded px-2 text-xs font-bold"
                style={{ width: `${ancho}%`, background: p.color, color: tinta(p.color) }}
              >
                {ancho >= 12 ? porcentaje(p.valor, total) : ""}
              </div>
            );
          })}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {partes.map((p) => (
          <li key={p.nombre} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-sm"
              style={{ background: p.color }}
            />
            <span>{p.nombre}</span>
            <span className="font-semibold">{p.texto ?? cifra(p.valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Texto blanco sobre los colores oscuros y casi negro sobre el amarillo de «aviso» (se lee mejor). */
const tinta = (color: string) => (color.includes("aviso") ? "#0b0b0b" : "#ffffff");

/**
 * Barras horizontales: el nombre y el número arriba, la barra debajo y una línea de detalle. Con `tope` (100 para
 * porcentajes) la barra llena es el máximo posible; sin él, la barra más larga es la mayor de la lista.
 */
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
  sufijo?: string;
  tope?: number;
}) {
  const maximo = tope ?? Math.max(0, ...filas.map((f) => f.valor));
  if (!filas.length || maximo === 0) return <p className="text-muted-foreground">{vacio}</p>;
  return (
    <ul className="grid gap-4">
      {filas.map((f) => (
        <li key={f.nombre} title={f.detalle ? `${f.nombre}: ${f.detalle}` : f.nombre}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{f.nombre}</span>
            <span className="shrink-0 font-bold tabular-nums">
              {cifra(f.valor)}
              {sufijo}
            </span>
          </div>
          <div
            className="mt-1 h-2.5 rounded-r"
            style={{ background: `color-mix(in srgb, ${color} 14%, transparent)` }}
          >
            <div
              className="h-2.5 rounded-r"
              style={{ width: `${Math.max((f.valor / maximo) * 100, 1)}%`, background: color }}
            />
          </div>
          {f.detalle && <p className="mt-1 text-sm text-muted-foreground">{f.detalle}</p>}
        </li>
      ))}
    </ul>
  );
}

/**
 * Columnas por mes, con una sola escala y leyenda arriba. El número va sobre cada columna solo si hay pocos meses
 * (hasta 6); con más, se lee al pasar el cursor o en «Listados para descargar».
 */
export function Columnas({
  grupos,
  series,
}: {
  grupos: { etiqueta: string; valores: number[] }[];
  series: { nombre: string; color: string }[];
}) {
  const maximo = Math.max(1, ...grupos.flatMap((g) => g.valores));
  const conNumeros = grupos.length <= 6;
  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1">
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
      <div className="overflow-x-auto">
        <div className="flex min-w-max gap-6">
          {grupos.map((g) => (
            <figure key={g.etiqueta} className="flex min-w-20 flex-1 flex-col">
              <div className="flex h-44 items-end justify-center gap-0.5 border-b border-[var(--rejilla)]">
                {g.valores.map((v, i) => (
                  <div
                    key={series[i]?.nombre ?? i}
                    className="flex h-full w-5 flex-col items-center justify-end"
                  >
                    {conNumeros && v > 0 && (
                      <span className="text-xs font-semibold tabular-nums">{cifra(v)}</span>
                    )}
                    <div
                      className="w-full rounded-t"
                      title={`${g.etiqueta} · ${series[i]?.nombre ?? ""}: ${cifra(v)}`}
                      style={{ height: `${(v / maximo) * 85}%`, background: series[i]?.color }}
                    />
                  </div>
                ))}
              </div>
              <figcaption className="pt-1 text-center text-sm text-muted-foreground">
                {g.etiqueta}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
