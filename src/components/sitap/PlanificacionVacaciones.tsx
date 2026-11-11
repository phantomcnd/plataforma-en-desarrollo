import { useState, type ReactNode } from 'react';
import { Bell, CalendarPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Campo, Tabla, selectCls } from './ui';
import { useAccess } from '@/lib/access';
import { useEmpleados, useSolicitudes, useInvalidate, hoy, fmtFecha } from '@/lib/sitap';
import { diasCalendario } from '@/lib/indicadores';
import { usePlanesVacaciones, saldoDisponible, estadoPlan, esAlertaPlan, type PlanVacaciones } from '@/lib/vacaciones';
import { SeleccionReemplazos, AsignarReemplazos } from './ReemplazosVacaciones';

export function PlanificacionVacaciones({ solicitud }: { solicitud: (p: PlanVacaciones) => ReactNode }) {
  const planes=usePlanesVacaciones(), empleados=useEmpleados(), solicitudes=useSolicitudes();
  const {data:access}=useAccess(); const inv=useInvalidate();
  const [open,setOpen]=useState(false), [busy,setBusy]=useState(false), [dep,setDep]=useState('');
  const [f,setF]=useState({empleado_id:'',inicio:'',fin:'',observaciones:''});
  const [reemplazos,setReemplazos]=useState<string[]>([]);
  const emps=empleados.data??[], sols=solicitudes.data??[], ps=planes.data??[];
  const map=Object.fromEntries(emps.map(e=>[e.id,e]));
  const visibles=ps.filter(p=>!dep||map[p.empleado_id]?.departamento===dep);
  const alertas=visibles.filter(p=>esAlertaPlan(estadoPlan(p,sols,hoy())));
  const guardar=async(e:React.FormEvent)=>{
    e.preventDefault(); if(busy) return; setBusy(true);
    const {error}=await supabase.from('planificacion_vacaciones').insert({...f,reemplazos});
    setBusy(false); if(error){toast.error(error.message);return;}
    toast.success('Planificación registrada');setOpen(false);setF({empleado_id:'',inicio:'',fin:'',observaciones:''});setReemplazos([]);inv();
  };
  const cancelar=async(p:PlanVacaciones)=>{
    if(!window.confirm('¿Cancelar este período planificado?')) return;
    const {error}=await supabase.from('planificacion_vacaciones').update({estado:'cancelado'}).eq('id',p.id);
    if(error) toast.error(error.message); else {toast.success('Planificación cancelada');inv();}
  };
  return <section className="mb-6 space-y-4 border-b border-border pb-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Planificación y saldos de vacaciones</h2>{access?.esTH&&<Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="outline"><CalendarPlus/>Registrar planificación</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Planificar vacaciones</DialogTitle></DialogHeader><form onSubmit={guardar} className="grid gap-3"><Campo label="Funcionario"><select required className={selectCls} value={f.empleado_id} onChange={e=>{setF({...f,empleado_id:e.target.value});setReemplazos(reemplazos.filter(id=>id!==e.target.value));}}><option value="">Seleccione…</option>{emps.filter(e=>e.estado==='activo').map(e=><option key={e.id} value={e.id}>{e.nombres}</option>)}</select></Campo><div className="grid grid-cols-2 gap-3"><Campo label="Inicio"><Input required type="date" value={f.inicio} onChange={e=>setF({...f,inicio:e.target.value})}/></Campo><Campo label="Fin"><Input required type="date" min={f.inicio} value={f.fin} onChange={e=>setF({...f,fin:e.target.value})}/></Campo></div><p className="text-sm font-semibold">Días planificados: {f.inicio&&f.fin?diasCalendario(f.inicio,f.fin):0}</p><SeleccionReemplazos empleados={emps} titular={f.empleado_id} seleccion={reemplazos} onChange={setReemplazos}/><Campo label="Observaciones"><Textarea value={f.observaciones} onChange={e=>setF({...f,observaciones:e.target.value})}/></Campo><Button disabled={busy}>{busy?'Guardando…':'Guardar planificación'}</Button></form></DialogContent></Dialog>}</div>
    <select aria-label="Departamento de planificación" className={selectCls+' max-w-xs'} value={dep} onChange={e=>setDep(e.target.value)}><option value="">Todos los departamentos</option>{[...new Set(emps.map(e=>e.departamento))].map(d=><option key={d}>{d}</option>)}</select>
    {(planes.error||empleados.error||solicitudes.error)&&<p role="alert" className="text-destructive">No se pudieron cargar los saldos o la planificación.</p>}
    <div className="border-l-2 border-orange bg-orange/5 p-3"><h3 className="flex items-center gap-2 text-sm font-bold"><Bell className="h-4 w-4 text-orange"/>Alertas de cumplimiento · {alertas.length}</h3>{alertas.map(p=><p key={p.id} className="mt-2 text-sm"><strong>{map[p.empleado_id]?.nombres}</strong> · {fmtFecha(p.inicio)} – {fmtFecha(p.fin)} · {estadoPlan(p,sols,hoy())}</p>)}{!alertas.length&&<p className="mt-1 text-sm text-muted-foreground">Sin alertas en la planificación registrada</p>}</div>
    <Tabla><Table><TableHeader><TableRow><TableHead>Funcionario</TableHead><TableHead>Saldo registrado</TableHead><TableHead>Reservado</TableHead><TableHead>Días disponibles</TableHead><TableHead>Anticipos pendientes</TableHead></TableRow></TableHeader><TableBody>{emps.filter(e=>e.estado==='activo'&&(!dep||e.departamento===dep)).map(e=>{const s=saldoDisponible(e.saldo_vacaciones,e.id,sols);return <TableRow key={e.id}><TableCell className="font-medium">{e.nombres}</TableCell><TableCell>{e.saldo_vacaciones??'Por validar'}{Number(e.saldo_vacaciones)<0&&<span className="block text-xs text-orange">Anticipo por compensar</span>}</TableCell><TableCell>{s.reservado} d</TableCell><TableCell className="font-bold text-turquoise">{s.disponible==null?'Por validar':`${s.disponible} d`}</TableCell><TableCell>{sols.filter(s=>s.empleado_id===e.id&&s.anticipo_vacaciones&&['pendiente','aprobado_jefe','correccion'].includes(s.estado)).reduce((a,s)=>a+Number(s.dias),0)} d</TableCell></TableRow>})}</TableBody></Table></Tabla>
    <Tabla><Table><TableHeader><TableRow><TableHead>Funcionario</TableHead><TableHead>Inicio</TableHead><TableHead>Fin</TableHead><TableHead>Días</TableHead><TableHead>Cumplimiento</TableHead><TableHead>Reemplazos</TableHead><TableHead>Observaciones</TableHead><TableHead/></TableRow></TableHeader><TableBody>{visibles.map(p=>{const vinculada=sols.some(s=>s.planificacion_id===p.id&&!['cancelado','rechazado'].includes(s.estado));return <TableRow key={p.id}><TableCell className="font-medium">{map[p.empleado_id]?.nombres}</TableCell><TableCell>{fmtFecha(p.inicio)}</TableCell><TableCell>{fmtFecha(p.fin)}</TableCell><TableCell>{p.dias} d</TableCell><TableCell className={esAlertaPlan(estadoPlan(p,sols,hoy()))?'text-orange font-semibold':''}>{estadoPlan(p,sols,hoy())}</TableCell><TableCell>{p.reemplazos.length?p.reemplazos.map(id=><span key={id} className="block">{map[id]?.nombres??"Colaborador asignado"}</span>):<span className="text-muted-foreground">Sin asignar</span>}</TableCell><TableCell>{p.observaciones}</TableCell><TableCell><div className="flex gap-1">{access?.esTH&&p.estado!=="cancelado"&&<AsignarReemplazos plan={p} empleados={emps}/>}{!vinculada&&p.estado!=='cancelado'&&solicitud(p)}{access?.esTH&&!vinculada&&p.estado!=='cancelado'&&<Button variant="ghost" size="icon" aria-label="Cancelar planificación" onClick={()=>cancelar(p)}><X/></Button>}</div></TableCell></TableRow>})}{!visibles.length&&<TableRow><TableCell colSpan={8} className="py-6 text-center text-muted-foreground">{planes.isPending?'Cargando planificación…':'Sin planificación registrada'}</TableCell></TableRow>}</TableBody></Table></Tabla>
  </section>;
}