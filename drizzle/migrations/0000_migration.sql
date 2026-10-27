create type public.app_role as enum ('talento_humano');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique(user_id, role));
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.user_roles(user_id, role) values (new.id,'talento_humano') on conflict do nothing; return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.horarios (id uuid primary key default gen_random_uuid(), nombre text not null unique, regimen text not null default 'LOSEP', hora_entrada time not null, hora_salida time not null, tolerancia_min int not null default 0, almuerzo boolean not null default false, created_at timestamptz default now());
create table public.empleados (id uuid primary key default gen_random_uuid(), codigo text not null unique, nombres text not null, identificacion text not null unique, cargo text not null, departamento text not null, tipo_personal text not null check (tipo_personal in ('operativo','administrativo','servicios')), horario_id uuid references public.horarios(id), fecha_ingreso date not null, estado text not null default 'activo' check (estado in ('activo','inactivo')), correo text, jefe_inmediato text, regimen text, saldo_vacaciones numeric(5,1), created_at timestamptz default now(), updated_at timestamptz default now());
create table public.asistencias (id uuid primary key default gen_random_uuid(), empleado_id uuid not null references public.empleados(id) on delete cascade, fecha date not null, entrada_prog time, salida_prog time, entrada_real time, salida_real time, almuerzo_salida time, almuerzo_retorno time, min_atraso int not null default 0, min_salida_anticipada int not null default 0, min_no_trabajados int not null default 0, fuente text not null default 'manual' check (fuente in ('manual','importacion','biometrico')), observaciones text, estado text not null default 'normal' check (estado in ('normal','atraso','incompleto','ausencia_por_verificar','justificado')), corregido boolean not null default false, created_at timestamptz default now(), unique(empleado_id, fecha));
create table public.solicitudes (id uuid primary key default gen_random_uuid(), tipo text not null check (tipo in ('vacaciones','permiso_personal','permiso_institucional')), empleado_id uuid not null references public.empleados(id) on delete cascade, fecha_solicitud date not null default current_date, inicio timestamptz not null, fin timestamptz not null, dias numeric(5,1) not null default 0, minutos int not null default 0, categoria text, motivo text, documento text, aprobador text, con_cargo_vacaciones boolean not null default false, estado text not null default 'pendiente' check (estado in ('pendiente','aprobado_jefe','aprobado','rechazado','cancelado','cumplido','correccion')), saldo_descontado boolean not null default false, created_at timestamptz default now());
create table public.novedades (id uuid primary key default gen_random_uuid(), empleado_id uuid not null references public.empleados(id) on delete cascade, fecha date not null, tipo text not null, descripcion text, minutos int not null default 0, justificada boolean not null default false, estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')), created_at timestamptz default now());
create table public.historial (id bigserial primary key, tabla text not null, registro_id uuid, accion text not null, anterior jsonb, nuevo jsonb, usuario uuid default auth.uid(), creado timestamptz default now());

do $$ declare t text; begin foreach t in array array['horarios','empleados','asistencias','solicitudes','novedades','historial'] loop
 execute format('grant select, insert, update, delete on public.%I to authenticated; grant all on public.%I to service_role; alter table public.%I enable row level security; create policy "TH full" on public.%I for all to authenticated using (public.has_role(auth.uid(),''talento_humano'')) with check (public.has_role(auth.uid(),''talento_humano''));', t,t,t,t);
end loop; end $$;
grant usage on sequence public.historial_id_seq to authenticated;

create or replace function public.log_cambios() returns trigger language plpgsql security definer set search_path=public as $$ begin
 insert into public.historial(tabla, registro_id, accion, anterior, nuevo) values (TG_TABLE_NAME, coalesce(new.id, old.id), TG_OP, case when TG_OP<>'INSERT' then to_jsonb(old) end, case when TG_OP<>'DELETE' then to_jsonb(new) end);
 return coalesce(new, old); end $$;
create trigger h_emp after insert or update or delete on public.empleados for each row execute function public.log_cambios();
create trigger h_asis after update or delete on public.asistencias for each row execute function public.log_cambios();
create trigger h_sol after insert or update or delete on public.solicitudes for each row execute function public.log_cambios();
create trigger h_nov after insert or update or delete on public.novedades for each row execute function public.log_cambios();

-- cálculo de asistencia
create or replace function public.calc_asistencia() returns trigger language plpgsql set search_path=public as $$
declare h public.horarios; ein timestamp; eout timestamp; rin timestamp; rout timestamp; tol int := 0; cubierto boolean;
begin
 select h2.* into h from public.empleados e join public.horarios h2 on h2.id=e.horario_id where e.id=new.empleado_id;
 if new.entrada_prog is null then new.entrada_prog := h.hora_entrada; end if;
 if new.salida_prog is null then new.salida_prog := h.hora_salida; end if;
 tol := coalesce(h.tolerancia_min,0);
 new.min_atraso:=0; new.min_salida_anticipada:=0; new.min_no_trabajados:=0;
 if new.entrada_prog is null or new.salida_prog is null then new.estado:='incompleto'; return new; end if;
 ein := new.fecha + new.entrada_prog;
 eout := new.fecha + new.salida_prog; if new.salida_prog <= new.entrada_prog then eout := eout + interval '1 day'; end if;
 if new.entrada_real is null and new.salida_real is null then
   new.min_no_trabajados := extract(epoch from eout-ein)/60;
 else
   if new.entrada_real is not null then rin := new.fecha + new.entrada_real; if rin < ein - interval '6 hours' then rin := rin + interval '1 day'; end if;
     if rin > ein + make_interval(mins=>tol) then new.min_atraso := extract(epoch from rin-ein)/60; end if; end if;
   if new.salida_real is not null then rout := new.fecha + new.salida_real; if rout < ein then rout := rout + interval '1 day'; end if;
     if rout < eout then new.min_salida_anticipada := extract(epoch from eout-rout)/60; end if; end if;
   new.min_no_trabajados := new.min_atraso + new.min_salida_anticipada;
 end if;
 select exists(select 1 from public.solicitudes s where s.empleado_id=new.empleado_id and s.estado in ('aprobado','cumplido') and s.inicio <= (ein + make_interval(mins=>greatest(new.min_atraso,1))) and s.fin >= ein) into cubierto;
 if cubierto then new.estado:='justificado'; new.min_atraso := 0; new.min_no_trabajados := new.min_salida_anticipada;
 elsif new.entrada_real is null and new.salida_real is null then new.estado:='ausencia_por_verificar';
 elsif new.entrada_real is null or new.salida_real is null then new.estado:='incompleto';
 elsif new.min_atraso>0 then new.estado:='atraso';
 elsif new.estado <> 'justificado' then new.estado:='normal'; end if;
 return new; end $$;
create trigger calc_asis before insert or update on public.asistencias for each row execute function public.calc_asistencia();

-- descuento de saldo una sola vez
create or replace function public.descontar_saldo() returns trigger language plpgsql set search_path=public as $$ begin
 if new.estado='aprobado' and not new.saldo_descontado and (new.tipo='vacaciones' or new.con_cargo_vacaciones) then
   update public.empleados set saldo_vacaciones = saldo_vacaciones - (case when new.tipo='vacaciones' then new.dias else round(new.minutos/480.0,1) end) where id=new.empleado_id and saldo_vacaciones is not null;
   new.saldo_descontado := true; end if;
 if new.estado='cancelado' and new.saldo_descontado then
   update public.empleados set saldo_vacaciones = saldo_vacaciones + (case when new.tipo='vacaciones' then new.dias else round(new.minutos/480.0,1) end) where id=new.empleado_id and saldo_vacaciones is not null;
   new.saldo_descontado := false; end if;
 return new; end $$;
create trigger desc_saldo before update on public.solicitudes for each row execute function public.descontar_saldo();

-- datos de ejemplo
insert into public.horarios(nombre, regimen, hora_entrada, hora_salida, tolerancia_min, almuerzo) values
('Administrativo 08:00-17:00','LOSEP','08:00','17:00',5,true),('Operativo 24h','LOSEP','08:00','08:00',0,false),('Servicios 07:00-16:00','Código del Trabajo','07:00','16:00',5,true),('Nocturno 19:00-07:00','LOSEP','19:00','07:00',0,false);
insert into public.empleados(codigo,nombres,identificacion,cargo,departamento,tipo_personal,horario_id,fecha_ingreso,correo,jefe_inmediato,regimen,saldo_vacaciones)
select v.codigo,v.nombres,v.ident,v.cargo,v.dep,v.tipo,(select id from public.horarios where nombre=v.hor),v.ing::date,v.correo,v.jefe,v.reg,v.saldo from (values
('BCL-001','María Fernanda Toapanta','0501234567','Analista de Talento Humano','Talento Humano','administrativo','Administrativo 08:00-17:00','2018-03-01','mtoapanta@bomberoslatacunga.gob.ec','Jorge Cevallos','LOSEP',22.0),
('BCL-002','Carlos Andrés Guanoluisa','0502345678','Bombero 2','Operaciones','operativo','Operativo 24h','2015-06-15','cguanoluisa@bomberoslatacunga.gob.ec','Cap. Luis Pazmiño','LOSEP',30.0),
('BCL-003','Diana Carolina Chiluisa','0503456789','Contadora','Financiero','administrativo','Administrativo 08:00-17:00','2020-01-10','dchiluisa@bomberoslatacunga.gob.ec','Jorge Cevallos','LOSEP',15.0),
('BCL-004','Luis Alberto Pazmiño','0504567890','Capitán','Operaciones','operativo','Operativo 24h','2010-09-01','lpazmino@bomberoslatacunga.gob.ec','Crnl. Raúl Viera','LOSEP',30.0),
('BCL-005','Rosa Elena Quishpe','0505678901','Auxiliar de servicios','Servicios Generales','servicios','Servicios 07:00-16:00','2019-04-20','rquishpe@bomberoslatacunga.gob.ec','Pedro Iza','Código del Trabajo',12.0),
('BCL-006','Pedro Javier Iza','0506789012','Chofer','Servicios Generales','servicios','Nocturno 19:00-07:00','2017-11-05','piza@bomberoslatacunga.gob.ec','Jorge Cevallos','Código del Trabajo',18.0),
('BCL-007','Andrea Paola Vega','0507890123','Paramédica','Operaciones','operativo','Nocturno 19:00-07:00','2021-02-01','avega@bomberoslatacunga.gob.ec','Cap. Luis Pazmiño','LOSEP',9.0),
('BCL-008','Jorge Enrique Cevallos','0508901234','Director Administrativo','Administración','administrativo','Administrativo 08:00-17:00','2012-07-01','jcevallos@bomberoslatacunga.gob.ec','Crnl. Raúl Viera','LOSEP',26.0)
) v(codigo,nombres,ident,cargo,dep,tipo,hor,ing,correo,jefe,reg,saldo);

insert into public.solicitudes(tipo,empleado_id,inicio,fin,dias,minutos,categoria,motivo,aprobador,estado) values
('vacaciones',(select id from empleados where codigo='BCL-003'),current_date+5,current_date+14,10,0,'Programadas','Vacaciones anuales','Jorge Cevallos','pendiente'),
('vacaciones',(select id from empleados where codigo='BCL-002'),current_date-20,current_date-16,5,0,'Programadas','Descanso','Cap. Luis Pazmiño','cumplido'),
('permiso_personal',(select id from empleados where codigo='BCL-001'),(current_date-3)+time '08:00',(current_date-3)+time '10:00',0,120,'Cita médica','Control médico','Jorge Cevallos','aprobado'),
('permiso_personal',(select id from empleados where codigo='BCL-005'),(current_date+1)+time '14:00',(current_date+1)+time '16:00',0,120,'Asunto familiar','Reunión escolar','Pedro Iza','pendiente'),
('permiso_institucional',(select id from empleados where codigo='BCL-008'),(current_date-2)+time '09:00',(current_date-2)+time '13:00',0,240,'Comisión de servicios','Reunión en GAD Municipal','Crnl. Raúl Viera','aprobado'),
('permiso_institucional',(select id from empleados where codigo='BCL-004'),(current_date+3)+time '08:00',(current_date+3)+time '17:00',0,540,'Capacitación','Curso de rescate vertical','Crnl. Raúl Viera','aprobado_jefe');

insert into public.asistencias(empleado_id, fecha, entrada_real, salida_real, fuente)
select e.id, d::date,
 case when (abs(hashtext(e.codigo||d::text)) % 17)=0 then null else (h.hora_entrada + make_interval(mins => (abs(hashtext(e.codigo||d::text)) % 25) - 8)) end,
 case when (abs(hashtext(e.codigo||d::text)) % 13)=0 then null else (h.hora_salida + make_interval(mins => (abs(hashtext(d::text||e.codigo)) % 30) - 12)) end,
 case when (abs(hashtext(d::text)) % 2)=0 then 'manual' else 'importacion' end
from public.empleados e join public.horarios h on h.id=e.horario_id
cross join generate_series(current_date-29, current_date-1, interval '1 day') d
where extract(isodow from d) < 6;

insert into public.novedades(empleado_id, fecha, tipo, descripcion, minutos, justificada, estado) values
((select id from empleados where codigo='BCL-007'), current_date-4,'Calamidad doméstica','Fallecimiento de familiar',480,true,'aprobado'),
((select id from empleados where codigo='BCL-006'), current_date-6,'Enfermedad','Certificado IESS 1 día',480,true,'aprobado'),
((select id from empleados where codigo='BCL-005'), current_date-2,'Falta injustificada','No se presentó',540,false,'pendiente');