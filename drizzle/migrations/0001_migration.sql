create or replace function public.recalc_por_solicitud() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if new.estado is distinct from old.estado then
   update public.asistencias set fecha = fecha where empleado_id = new.empleado_id and fecha between (new.inicio::date - 1) and new.fin::date;
 end if; return new; end $$;
create trigger recalc_sol after update on public.solicitudes for each row execute function public.recalc_por_solicitud();
update public.asistencias set fecha = fecha;