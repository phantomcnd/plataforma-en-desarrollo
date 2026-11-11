import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Estado } from './ui';
import { fechaLocal } from '@/lib/dashboard';
import { estadoSolicitudLabel, tipoSolicitudLabel, type Solicitud } from '@/lib/sitap';
export function Agenda({ sols, nombre }: { sols: Solicitud[]; nombre: (id: string) => string }) {
  const [mes, setMes] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [dia, setDia] = useState('');
  const activos = sols.filter(s => !['rechazado','cancelado'].includes(s.estado));
  const y = mes.getFullYear(), m = mes.getMonth();
  const offset = (new Date(y,m,1).getDay()+6)%7, total = new Date(y,m+1,0).getDate();
  const clave = (d: number) => `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const eventos = (date: string) => activos.filter(s => fechaLocal(s.inicio) <= date && fechaLocal(s.fin) >= date);
  const lista = dia ? eventos(dia) : activos.filter(s => fechaLocal(s.inicio) <= clave(total) && fechaLocal(s.fin) >= clave(1));
  return <section className="agenda-section min-w-0">
    <div className="mb-4 flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><CalendarDays className="h-4 w-4 text-violet" />Agenda de permisos y vacaciones</h3><div className="flex items-center gap-1"><Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => { setMes(new Date(y,m-1,1)); setDia(''); }}><ChevronLeft /></Button><span className="text-xs font-semibold capitalize">{mes.toLocaleDateString('es-EC',{month:'long',year:'numeric'})}</span><Button variant="ghost" size="icon" aria-label="Mes siguiente" onClick={() => {setMes(new Date(y,m+1,1));setDia('');}}><ChevronRight /></Button></div></div>
    <div className="grid grid-cols-7 gap-1 text-center text-xs">{['L','M','M','J','V','S','D'].map((d,i)=><span key={i} className="pb-2 text-muted-foreground">{d}</span>)}{Array.from({length:offset},(_,i)=><span key={`e${i}`} />)}{Array.from({length:total},(_,i)=>{ const date=clave(i+1), n=eventos(date).length; return <Button key={date} variant={dia===date?'default':'ghost'} className="relative h-9 w-full px-0 text-xs" aria-label={`${date}, ${n} solicitudes`} onClick={()=>setDia(dia===date?'':date)}>{i+1}{n>0 && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-violet" />}</Button>;})}</div>
    <div className="mt-4 max-h-48 space-y-2 overflow-y-auto border-t border-border pt-3">{lista.slice(0,20).map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-1 text-xs"><div><p className="font-semibold">{nombre(s.empleado_id)}</p><p className="text-muted-foreground">{tipoSolicitudLabel[s.tipo]} · {fechaLocal(s.inicio)}</p></div><Estado valor={s.estado} label={estadoSolicitudLabel[s.estado]} /></div>)}{!lista.length && <p className="py-3 text-center text-xs text-muted-foreground">Sin solicitudes {dia ? 'para este día' : 'este mes'}</p>}</div>
  </section>;
}
