import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Buscador } from "@/compartido/componentes/Buscador";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { exportarExcel } from "@/compartido/datos/exportar";
import { POR_PAGINA } from "@/compartido/datos/rpc";
import { tablero as t } from "@/compartido/textos/tablero";
import { Bloque } from "./Graficos";
import { cifra } from "./cifras";

export type SaldoPersona = {
  codigo: string;
  nombres: string;
  departamento: string | null;
  ganados: number;
  tomados: number;
  saldo: number;
  disponible: number;
};

/** Cuántos días le quedan a cada persona (solo Talento Humano y el Administrador: el saldo es dato sensible). */
export function SaldosPersonas({
  resumen,
  filas,
}: {
  resumen: Record<string, number>;
  filas: SaldoPersona[];
}) {
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const b = buscar.trim().toLowerCase();
  const vistas = b
    ? filas.filter((f) => `${f.nombres} ${f.codigo}`.toLowerCase().includes(b))
    : filas;
  const s = t.saldos;
  return (
    <Bloque titulo={s.titulo} ayuda={s.ayuda}>
      <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {(
          [
            ["personas", "personas"],
            ["total", "dias_total"],
            ["promedio", "promedio"],
            ["maximo", "en_maximo"],
            ["sinDias", "sin_dias"],
          ] as const
        ).map(([k, campo]) => (
          <div key={k}>
            <dt className="text-sm text-muted-foreground">{s[k]}</dt>
            <dd className="font-display text-2xl font-extrabold">
              {cifra(Number(resumen[campo] ?? 0))}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Buscador
          etiqueta={s.buscar}
          ayuda={s.buscarAyuda}
          valor={buscar}
          alCambiar={(v) => {
            setBuscar(v);
            setPagina(1);
          }}
        />
        <Button variant="suave" onClick={() => void exportarExcel(vistas, s.archivo)}>
          <Download aria-hidden="true" />
          {s.descargar}
        </Button>
      </div>
      <TablaDatos
        consulta={{
          data: {
            filas: vistas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA),
            total: vistas.length,
          },
          isPending: false,
          error: null,
          refetch: () => undefined,
        }}
        columnas={[
          "codigo",
          "nombres",
          "departamento",
          "ganados",
          "tomados",
          "saldo",
          "disponible",
        ]}
        pagina={pagina}
        alPagina={setPagina}
      />
    </Bloque>
  );
}
