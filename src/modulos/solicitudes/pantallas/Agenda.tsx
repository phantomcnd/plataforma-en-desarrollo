import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ErrorReintento } from "@/compartido/componentes/ErrorReintento";
import { useTiempoAgotado } from "@/compartido/utilidades/useTiempoAgotado";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { CalendarioMes } from "../componentes/CalendarioMes";
/** «2026-11» desplazado `n` meses (puede ser negativo). */
function mover(mes: string, n: number): string {
  const [anio = 2026, numero = 1] = mes.split("-").map(Number);
  const f = new Date(Date.UTC(anio, numero - 1 + n, 1));
  return `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function Agenda() {
  const [mes, setMes] = useState(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
    }).format(new Date()),
  );
  const partes = mes.split("-").map(Number);
  const ultimo = new Date(partes[0] ?? 2026, partes[1] ?? 1, 0).getDate();
  const q = useConsulta<Lista>(
    "agenda_mes",
    { p_desde: mes + "-01", p_hasta: mes + "-" + ultimo },
    Boolean(mes),
  );
  const { agotado, reiniciar } = useTiempoAgotado(q.isPending);
  return (
    <Pagina titulo={textos.titulos.agenda} subtitulo={textos.subtitulos.agenda}>
      <BarraFiltros>
        <CampoSuelto etiqueta={textos.campos.mes}>
          <Input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </CampoSuelto>
        {mes && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setMes(mover(mes, -1))}>
              {textos.panel.mesAnterior}
            </Button>
            <Button variant="outline" onClick={() => setMes(mover(mes, 1))}>
              {textos.panel.mesSiguiente}
            </Button>
          </div>
        )}
      </BarraFiltros>
      {q.error || agotado ? (
        <ErrorReintento
          mensaje={q.error ? errorAmigable(q.error) : textos.errores.ERROR_CONEXION}
          alReintentar={() => {
            reiniciar();
            void q.refetch();
          }}
        />
      ) : !mes ? null : q.isPending ? (
        <p role="status">{textos.panel.cargandoLista}</p>
      ) : (
        <>
          {!q.data?.filas.length && (
            <p role="status" className="mb-3 text-muted-foreground">
              {textos.panel.agendaVacia}
            </p>
          )}
          <CalendarioMes mes={mes} filas={q.data?.filas ?? []} />
        </>
      )}
    </Pagina>
  );
}
