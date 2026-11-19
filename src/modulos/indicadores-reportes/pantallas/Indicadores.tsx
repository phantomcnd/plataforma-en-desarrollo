import { Pagina } from "@/compartido/componentes/Pagina";
import { textos } from "@/compartido/textos/textos";
import { useState } from 'react';
import { useConsulta } from '@/compartido/datos/consultas';
import type { Fila,Lista,NombreRpc } from '@/compartido/datos/rpc';
import { TablaDatos,valor } from '@/compartido/componentes/TablaDatos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { exportarExcel,exportarPDF } from '@/compartido/datos/exportar';
export function Indicadores() {
  const [desde,setDesde]=useState('2026-11-01');const [hasta,setHasta]=useState('2026-11-19');const [reporte,setReporte]=useState<NombreRpc>('reporte_nomina');const [pagina,setPagina]=useState(1);
  const q=useConsulta<Fila>('indicadores',{p_desde:desde,p_hasta:hasta});const r=useConsulta<Lista>(reporte,reporte==='reporte_asistencia'?{p_desde:desde,p_hasta:hasta,p_desplazamiento:(pagina-1)*25}:{p_desplazamiento:(pagina-1)*25});
  return (
    <Pagina
      titulo={textos.titulos.indicadores}
      subtitulo={textos.subtitulos.indicadores}
      roles={["administrador", "talento_humano", "jefe"]}
    >
      <div className="mb-5 flex flex-wrap gap-3"><label>{textos.campos.fecha_desde}<Input type="date" value={desde} onChange={e=>setDesde(e.target.value)}/></label><label>{textos.campos.fecha_hasta}<Input type="date" value={hasta} onChange={e=>setHasta(e.target.value)}/></label></div>
      <dl className="mb-8 grid gap-5 md:grid-cols-3">{Object.entries(q.data??{}).map(([k,v])=><div key={k} className="border-b border-border p-4"><dt>{k in textos.campos?textos.campos[k as keyof typeof textos.campos]:textos.inicio.pendientes}</dt><dd className="text-2xl font-bold">{valor(v)}</dd></div>)}</dl>
      <div className="mb-5 flex flex-wrap gap-3">{(['reporte_nomina','reporte_asistencia','reporte_solicitudes','reporte_novedades'] as NombreRpc[]).map(n=><Button key={n} variant="outline" onClick={()=>{setReporte(n);setPagina(1);}}>{n==='reporte_nomina'?textos.titulos.personal:n==='reporte_asistencia'?textos.titulos.asistencia:n==='reporte_novedades'?textos.titulos.novedades:textos.titulos.solicitudes}</Button>)}</div>
      <div className="mb-5 flex gap-3"><Button onClick={()=>exportarExcel(r.data?.filas??[],textos.titulos.indicadores)}>{textos.comun.excel}</Button><Button variant="outline" onClick={()=>exportarPDF(r.data?.filas??[],textos.titulos.indicadores)}>{textos.comun.pdf}</Button></div>
      <TablaDatos consulta={r} columnas={Object.keys(r.data?.filas[0]??{})} pagina={pagina} alPagina={setPagina}/>
    </Pagina>
  );
}
