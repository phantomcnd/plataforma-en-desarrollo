import { useState } from 'react';
import { UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useInvalidate, type Empleado } from '@/lib/sitap';
import type { PlanVacaciones } from '@/lib/vacaciones';
import { candidatosReemplazo } from '@/lib/reemplazos';

export function SeleccionReemplazos({ empleados, titular, seleccion, onChange }: { empleados: Empleado[]; titular: string; seleccion: string[]; onChange: (ids: string[]) => void }) {
  const opciones=candidatosReemplazo(empleados,titular);
  return <fieldset className="min-w-0"><legend className="mb-2 text-sm font-medium">Colaboradores de reemplazo</legend><div className="max-h-48 space-y-2 overflow-y-auto rounded-md border border-border p-3">{opciones.map(e=><label key={e.id} className="flex items-start gap-2 text-sm"><Checkbox aria-label={e.nombres} checked={seleccion.includes(e.id)} onCheckedChange={checked=>onChange(checked===true?[...seleccion,e.id]:seleccion.filter(id=>id!==e.id))}/><span className="min-w-0 break-words">{e.nombres}<span className="block text-xs text-muted-foreground">{e.cargo} · {e.departamento}</span></span></label>)}{!opciones.length&&<p className="text-sm text-muted-foreground">Sin colaboradores activos disponibles</p>}</div></fieldset>;
}

export function AsignarReemplazos({ plan, empleados }: { plan: PlanVacaciones; empleados: Empleado[] }) {
  const [open,setOpen]=useState(false),[seleccion,setSeleccion]=useState(plan.reemplazos),[busy,setBusy]=useState(false);
  const inv=useInvalidate();
  const guardar=async(e:React.FormEvent)=>{
    e.preventDefault(); if(busy)return;setBusy(true);
    const {data,error}=await supabase.from('planificacion_vacaciones').update({reemplazos:seleccion}).eq('id',plan.id).eq('estado','programado').select('id');
    setBusy(false);
    if(error){toast.error(error.message);return;}
    if(!data?.length){toast.error('La planificación cambió. Actualice los datos.');inv();return;}
    toast.success('Reemplazos asignados');setOpen(false);inv();
  };
  return <Dialog open={open} onOpenChange={value=>{setOpen(value);if(value)setSeleccion(plan.reemplazos);}}><DialogTrigger asChild><Button variant="outline" size="sm"><UsersRound/>Reemplazos</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Asignar reemplazos de vacaciones</DialogTitle></DialogHeader><p className="text-sm font-semibold">{empleados.find(e=>e.id===plan.empleado_id)?.nombres}</p><form className="grid gap-4" onSubmit={guardar}><SeleccionReemplazos empleados={empleados} titular={plan.empleado_id} seleccion={seleccion} onChange={setSeleccion}/><Button disabled={busy}>{busy?'Guardando…':'Guardar reemplazos'}</Button></form></DialogContent></Dialog>;
}