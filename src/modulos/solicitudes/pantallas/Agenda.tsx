import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { BarraFiltros } from "@/compartido/componentes/BarraFiltros";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { Input } from "@/components/ui/input";
import { textos } from "@/compartido/textos/textos";
import { errorAmigable } from "@/compartido/utilidades/errores";
import { CalendarioMes } from "../componentes/CalendarioMes";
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
  return (
    <Pagina titulo={textos.titulos.agenda} subtitulo={textos.subtitulos.agenda}>
      <BarraFiltros>
        <CampoSuelto etiqueta={textos.campos.mes}>
          <Input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </CampoSuelto>
      </BarraFiltros>
      {q.error ? (
        <p role="alert">{errorAmigable(q.error)}</p>
      ) : !mes ? null : q.isPending ? (
        <p role="status">{textos.panel.cargandoLista}</p>
      ) : (
        <CalendarioMes mes={mes} filas={q.data?.filas ?? []} />
      )}
    </Pagina>
  );
}
