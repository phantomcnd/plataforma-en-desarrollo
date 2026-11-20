import { useState } from "react";
import { useConsulta } from "@/compartido/datos/consultas";
import type { Lista } from "@/compartido/datos/rpc";
import { Pagina } from "@/compartido/componentes/Pagina";
import { CampoSuelto } from "@/compartido/componentes/CampoSuelto";
import { TablaDatos } from "@/compartido/componentes/TablaDatos";
import { Input } from "@/components/ui/input";
import { textos } from "@/compartido/textos/textos";
export function Agenda() {
  const [mes, setMes] = useState(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
    }).format(new Date()),
  );
  const [pagina, setPagina] = useState(1);
  const partes = mes.split("-").map(Number);
  const ultimo = new Date(partes[0] ?? 2026, partes[1] ?? 1, 0).getDate();
  const q = useConsulta<Lista>(
    "agenda_mes",
    { p_desde: mes + "-01", p_hasta: mes + "-" + ultimo },
    Boolean(mes),
  );
  // El servidor devuelve todo el mes de una vez: se reparte en páginas de 25 aquí.
  const filas = q.data?.filas ?? [];
  const pagina25 = {
    data: { filas: filas.slice((pagina - 1) * 25, pagina * 25), total: filas.length },
    isPending: q.isPending && Boolean(mes),
    error: q.error,
    refetch: q.refetch,
  };
  return (
    <Pagina titulo={textos.titulos.agenda} subtitulo={textos.subtitulos.agenda}>
      <label>
        {textos.campos.fecha}
        <Input
          type="month"
          value={mes}
          onChange={(e) => setMes(e.target.value)}
          className="my-4 max-w-xs"
        />
      </label>
      <TablaDatos
        consulta={pagina25}
        columnas={["nombres", "tipo", "fecha_desde", "fecha_hasta", "estado", "reemplazo"]}
        pagina={pagina}
        alPagina={setPagina}
      />
    </Pagina>
  );
}
