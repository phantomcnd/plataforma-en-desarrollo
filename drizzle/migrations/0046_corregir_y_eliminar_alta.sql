-- 0046 Corregir un alta hecha por error (decisión del dueño, 20/11/2026): reintentar con el correo corregido y poder eliminar a una persona creada por error.
-- Cambios (no toca `auth`; solo borra lo que se creó por error, nunca lo que ya se usó):
--   1. privado.invitar_cuenta: si la ficha tenía una invitación PENDIENTE con otro correo (por ejemplo, mal escrito), esa invitación pasa a «cancelada» y se crea la nueva.
--      Antes se rechazaba con ESTADO_INVALIDO y la ficha quedaba atascada. No se borra nada.
--   2. public.sitap_no_borrar: sigue prohibiendo borrar todo, salvo UNA excepción: DELETE ejecutado por una función de la base (no por una cuenta de usuario)
--      con la marca sitap.eliminar_alta = 1. TRUNCATE sigue prohibido y las cuentas authenticated/anon no pueden borrar nunca.
--   3. privado.eliminar_funcionario(p_empleado_id, p_motivo) + su envoltorio public.eliminar_funcionario: SOLO el Administrador, con motivo de 10 o más caracteres.
--      Se rechaza si la persona ya tiene cuenta usada o vinculada (ELIMINAR_CON_CUENTA), o cualquier registro (solicitudes, timbres, asistencias, novedades,
--      saldos, planificación, pasos de aprobación, reemplazos, jefatura de departamento: ELIMINAR_CON_HISTORIAL). Entonces se usa «Dar de baja».
--      Si pasa, borra la ficha, sus datos sensibles y sus invitaciones, deja una fila en el historial (tabla, quién, cuándo y motivo) y devuelve el correo
--      los correos de esa ficha que no pertenecen a una cuenta en uso, para que el servidor elimine las cuentas de acceso que nunca se usaron.
--   4. Cierre de permisos de public.cargos: la 0042 solo dio SELECT a authenticated, pero en Supabase las tablas nuevas heredan permisos de escritura por defecto.
--      Se les quitan INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES y TRIGGER (la escritura sigue entrando solo por las funciones del servidor). La lectura no cambia.
-- Reversa: restaurar los textos de invitar_cuenta (0043) y sitap_no_borrar (solo RAISE EXCEPTION 'SIN_PERMISO'); lo eliminado no se recupera (queda su fila en el historial).

CREATE OR REPLACE FUNCTION privado.invitar_cuenta(p_correo text, p_rol public.app_role, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE c text:=lower(trim(coalesce(p_correo,''))); inv public.invitaciones; BEGIN PERFORM public.sitap_exigir(); IF NOT (public.sitap_rol()='administrador' OR (public.sitap_rol()='talento_humano' AND p_rol='funcionario')) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF; IF c !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(c)>254 THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF; IF p_empleado_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.empleados WHERE id=p_empleado_id AND activo AND usuario_id IS NULL) THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF; PERFORM set_config('sitap.rpc','1',true); PERFORM set_config('sitap.motivo','Invitación de cuenta',true); UPDATE public.invitaciones SET estado='cancelada', activa=false WHERE empleado_id=p_empleado_id AND estado='pendiente' AND user_id IS NULL AND lower(correo)<>c; SELECT * INTO inv FROM public.invitaciones WHERE lower(correo)=c ORDER BY creado_en DESC LIMIT 1 FOR UPDATE; IF FOUND AND (inv.estado='aceptada' OR inv.user_id IS NOT NULL) THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF; IF FOUND THEN UPDATE public.invitaciones SET rol=p_rol, empleado_id=p_empleado_id, estado='pendiente', activa=true, invitado_por=auth.uid() WHERE id=inv.id; ELSE INSERT INTO public.invitaciones(correo,rol,empleado_id,invitado_por,estado,activa) VALUES(c,p_rol,p_empleado_id,auth.uid(),'pendiente',true) RETURNING * INTO inv; END IF; RETURN jsonb_build_object('id',inv.id,'correo',c); END $function$;

CREATE OR REPLACE FUNCTION public.sitap_no_borrar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$ BEGIN IF TG_OP='DELETE' AND current_user NOT IN ('authenticated','anon') AND current_setting('sitap.eliminar_alta',true)='1' THEN RETURN OLD; END IF; RAISE EXCEPTION 'SIN_PERMISO'; END $function$;

CREATE OR REPLACE FUNCTION privado.eliminar_funcionario(p_empleado_id uuid, p_motivo text)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE e public.empleados; cor text[]; BEGIN PERFORM public.sitap_exigir(); IF public.sitap_rol()<>'administrador' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF; IF length(trim(coalesce(p_motivo,'')))<10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF; SELECT * INTO e FROM public.empleados WHERE id=p_empleado_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF; cor:=ARRAY(SELECT DISTINCT lower(q.c) FROM (SELECT s.correo AS c FROM public.empleados_sensibles s WHERE s.empleado_id=e.id UNION SELECT i.correo FROM public.invitaciones i WHERE i.empleado_id=e.id) q WHERE q.c IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.invitaciones j WHERE lower(j.correo)=lower(q.c) AND j.user_id IS NOT NULL)); IF e.usuario_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.invitaciones i WHERE i.empleado_id=e.id AND (i.user_id IS NOT NULL OR i.estado='aceptada')) THEN RAISE EXCEPTION 'ELIMINAR_CON_CUENTA'; END IF; IF EXISTS(SELECT 1 FROM public.ajustes_saldo WHERE empleado_id=e.id) OR EXISTS(SELECT 1 FROM public.asistencias WHERE empleado_id=e.id) OR EXISTS(SELECT 1 FROM public.novedades WHERE empleado_id=e.id) OR EXISTS(SELECT 1 FROM public.planificacion_vacaciones WHERE empleado_id=e.id) OR EXISTS(SELECT 1 FROM public.solicitud_pasos WHERE empleado_id=e.id) OR EXISTS(SELECT 1 FROM public.solicitudes WHERE empleado_id=e.id OR reemplazo_id=e.id) OR EXISTS(SELECT 1 FROM public.timbres WHERE empleado_id=e.id) OR EXISTS(SELECT 1 FROM public.departamentos WHERE jefe_id=e.id) THEN RAISE EXCEPTION 'ELIMINAR_CON_HISTORIAL'; END IF; PERFORM set_config('sitap.rpc','1',true); PERFORM set_config('sitap.motivo',p_motivo,true); INSERT INTO public.historial(tabla,registro_id,accion,anterior,nuevo,usuario,empleado_id,motivo,rol,campos) VALUES('empleados',e.id,'DELETE',to_jsonb(e),NULL,auth.uid(),e.id,p_motivo,public.sitap_rol(),ARRAY['eliminado por error de alta']); PERFORM set_config('sitap.eliminar_alta','1',true); DELETE FROM public.invitaciones WHERE empleado_id=e.id; DELETE FROM public.empleados_sensibles WHERE empleado_id=e.id; DELETE FROM public.empleados WHERE id=e.id; PERFORM set_config('sitap.eliminar_alta','0',true); RETURN cor; END $function$;

CREATE OR REPLACE FUNCTION public.eliminar_funcionario(p_empleado_id uuid, p_motivo text)
 RETURNS text[]
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.eliminar_funcionario(p_empleado_id,p_motivo) $function$;
REVOKE EXECUTE ON FUNCTION public.eliminar_funcionario(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_funcionario(uuid,text) TO authenticated;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.cargos FROM authenticated;
GRANT SELECT ON public.cargos TO authenticated;
