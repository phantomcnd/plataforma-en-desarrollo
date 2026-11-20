-- 0042 Catálogo de cargos (decisión del dueño, 20/11/2026): el cargo deja de ser texto libre y se elige de una lista que
-- Talento Humano y el Administrador pueden ampliar en Catálogos.
-- Cambios (todo idempotente; no borra nada; no toca `auth`):
--   1. Tabla public.cargos, copia exacta del molde de public.regimenes (RLS de lectura con sitap_activa(), disparadores de no borrar / guardia / historial).
--   2. Carga inicial: los cargos que ya usa el personal real (no los de ejemplo) + una lista base corta de cargos comunes.
--   3. privado.guardar_catalogo y privado.listar_catalogo aceptan el catálogo 'cargos' (una palabra más en su lista).
--   4. privado.guardar_funcionario exige que el cargo exista y esté activo en el catálogo (si no, FUERA_DE_CATALOGO) y guarda el nombre del catálogo.
-- La columna empleados.cargo sigue siendo texto: no se migran datos y las fichas actuales no cambian.
-- Reversa: restaurar los tres textos de función (los vigentes están en orig_*.sql de esta carpeta) y, si se quiere, dejar la tabla sin usar.

CREATE TABLE IF NOT EXISTS public.cargos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true
);
ALTER TABLE public.cargos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cargos FROM PUBLIC, anon;
GRANT SELECT ON public.cargos TO authenticated;
DO $mig$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polrelid='public.cargos'::regclass AND polname='lectura_catalogo') THEN
    CREATE POLICY lectura_catalogo ON public.cargos FOR SELECT TO authenticated USING ((SELECT public.sitap_activa()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.cargos'::regclass AND tgname='no_borrar') THEN
    CREATE TRIGGER no_borrar BEFORE DELETE ON public.cargos FOR EACH ROW EXECUTE FUNCTION public.sitap_no_borrar();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.cargos'::regclass AND tgname='no_vaciar') THEN
    CREATE TRIGGER no_vaciar BEFORE TRUNCATE ON public.cargos FOR EACH STATEMENT EXECUTE FUNCTION public.sitap_no_borrar();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.cargos'::regclass AND tgname='guardia_escritura') THEN
    CREATE TRIGGER guardia_escritura BEFORE INSERT OR UPDATE ON public.cargos FOR EACH ROW EXECUTE FUNCTION public.sitap_guardia();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.cargos'::regclass AND tgname='sitap_historial') THEN
    CREATE TRIGGER sitap_historial AFTER INSERT OR UPDATE ON public.cargos FOR EACH ROW EXECUTE FUNCTION public.log_cambios();
  END IF;
END $mig$;

SELECT set_config('sitap.rpc','1',true), set_config('sitap.motivo','Catálogo de cargos: carga inicial',true);
INSERT INTO public.cargos(nombre)
SELECT DISTINCT trim(cargo) FROM public.empleados WHERE NOT es_ejemplo AND trim(cargo)<>''
UNION
SELECT unnest(ARRAY['Bombero','Cabo','Sargento','Subteniente','Teniente','Capitán','Conductor','Paramédico','Asistente Administrativo','Auxiliar de Servicios'])
ON CONFLICT (nombre) DO NOTHING;

CREATE OR REPLACE FUNCTION privado.guardar_catalogo(p_catalogo text, p_datos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE k text; cols text:=''; vals text:=''; sets text:=''; ident uuid; resultado jsonb; permitido text[]; h jsonb; BEGIN PERFORM public.sitap_exigir(true); IF p_catalogo IN ('horarios','parametros') AND nullif(p_datos->>'vigente_desde','') IS NOT NULL AND (p_datos->>'vigente_desde')::date<(now() AT TIME ZONE 'America/Guayaquil')::date THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF; IF p_catalogo='horarios' THEN SELECT to_jsonb(x) INTO h FROM public.horarios x WHERE id=nullif(p_datos->>'id','')::uuid; h:=coalesce(h,'{}'::jsonb)||p_datos; IF NOT coalesce((h->>'requiere_revision')::boolean,false) AND NOT (CASE coalesce(h->>'clase','semanal') WHEN 'semanal' THEN jsonb_array_length(coalesce(h->'dias_semana','[]'::jsonb))>0 AND h->>'hora_entrada' IS NOT NULL AND h->>'hora_salida' IS NOT NULL WHEN 'rotativo' THEN coalesce((h->>'horas_turno')::numeric,0)>0 AND coalesce((h->>'horas_descanso')::numeric,0)>0 AND h->>'hora_inicio' IS NOT NULL AND h->>'fecha_inicio_ciclo' IS NOT NULL ELSE false END) THEN RAISE EXCEPTION 'HORARIO_INCOMPLETO' USING DETAIL=jsonb_build_object('horario',h->>'nombre')::text; END IF; END IF; PERFORM set_config('sitap.rpc','1',true); IF p_catalogo='parametros' THEN IF p_datos->>'clave' NOT IN ('dias_vacaciones_anio','maximo_acumulable_dias','horas_por_dia','dias_alerta_planificacion','margen_alerta_maximo_dias','holgura_turno_horas','dias_justificacion') THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF; IF (p_datos->>'valor')::numeric<=0 THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF; INSERT INTO public.parametros(clave,valor,vigente_desde) VALUES(p_datos->>'clave',(p_datos->>'valor')::numeric,coalesce(nullif(p_datos->>'vigente_desde','')::date,(now() AT TIME ZONE 'America/Guayaquil')::date)) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor,vigente_desde=excluded.vigente_desde; RETURN p_datos; END IF; permitido:=CASE p_catalogo WHEN 'departamentos' THEN ARRAY['nombre','jefe_id','activo'] WHEN 'regimenes' THEN ARRAY['nombre','activo'] WHEN 'cargos' THEN ARRAY['nombre','activo'] WHEN 'tipos_novedad' THEN ARRAY['nombre','activo'] WHEN 'feriados' THEN ARRAY['nombre','fecha','activo'] WHEN 'tipos_permiso' THEN ARRAY['nombre','descripcion','ambito','unidad','maximo','requiere_respaldo','descuenta_vacaciones','activo'] WHEN 'horarios' THEN ARRAY['nombre','clase','dias_semana','hora_entrada','hora_salida','almuerzo_min','tolerancia_min','horas_turno','horas_descanso','hora_inicio','fecha_inicio_ciclo','activo','requiere_revision','vigente_desde'] ELSE NULL END; IF permitido IS NULL OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_datos) x WHERE x<>'id' AND NOT x=ANY(permitido)) THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF; IF p_catalogo='departamentos' AND nullif(p_datos->>'jefe_id','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.empleados e JOIN public.user_roles r ON r.user_id=e.usuario_id WHERE e.id=(p_datos->>'jefe_id')::uuid AND e.activo AND r.role='jefe') THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF; ident:=coalesce(nullif(p_datos->>'id','')::uuid,gen_random_uuid()); FOR k IN SELECT jsonb_object_keys(p_datos) LOOP IF k='id' THEN CONTINUE; END IF; cols:=cols||format(',%I',k); vals:=vals||format(',r.%I',k); sets:=sets||CASE WHEN sets='' THEN '' ELSE ',' END||format('%I=excluded.%I',k,k); END LOOP; IF sets='' THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF; EXECUTE format('WITH r AS (SELECT * FROM jsonb_populate_record(NULL::public.%I,$1)) INSERT INTO public.%I(id%s) SELECT $2%s FROM r ON CONFLICT(id) DO UPDATE SET %s RETURNING to_jsonb(%I.*)',p_catalogo,p_catalogo,cols,vals,sets,p_catalogo) INTO resultado USING p_datos,ident; RETURN resultado; END $function$;

CREATE OR REPLACE FUNCTION privado.listar_catalogo(p_catalogo text, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE filas jsonb; n bigint; BEGIN PERFORM public.sitap_exigir(); IF p_catalogo NOT IN ('departamentos','horarios','feriados','tipos_permiso','tipos_novedad','regimenes','cargos','parametros') THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF; EXECUTE format('SELECT count(*) FROM public.%I',p_catalogo) INTO n; EXECUTE format('SELECT coalesce(jsonb_agg(x),''[]'') FROM (SELECT * FROM public.%I ORDER BY 1 LIMIT $1 OFFSET $2) x',p_catalogo) INTO filas USING least(greatest(p_limite,1),5000),greatest(p_desplazamiento,0); RETURN jsonb_build_object('filas',filas,'total',n); END $function$;

CREATE OR REPLACE FUNCTION privado.guardar_funcionario(p_datos jsonb, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE eid uuid; cod text; dep public.departamentos; hor public.horarios; doc text:=p_datos->>'documento'; car text; BEGIN PERFORM public.sitap_exigir(true); PERFORM set_config('sitap.rpc','1',true); IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_datos) k WHERE k NOT IN ('nombres','cargo','departamento_id','tipo_personal','regimen_id','horario_id','fecha_ingreso','tipo_documento','documento','correo')) THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF; IF nullif(trim(p_datos->>'nombres'),'') IS NULL OR nullif(trim(p_datos->>'cargo'),'') IS NULL OR p_datos->>'fecha_ingreso' IS NULL THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF; SELECT * INTO dep FROM public.departamentos WHERE id=(p_datos->>'departamento_id')::uuid AND activo; SELECT * INTO hor FROM public.horarios WHERE id=(p_datos->>'horario_id')::uuid AND activo; SELECT nombre INTO car FROM public.cargos WHERE nombre=trim(p_datos->>'cargo') AND activo; IF dep.id IS NULL OR hor.id IS NULL OR car IS NULL OR NOT EXISTS(SELECT 1 FROM public.regimenes WHERE id=(p_datos->>'regimen_id')::uuid AND activo) THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF; IF p_datos->>'tipo_documento'='cedula' AND NOT public.sitap_cedula_valida(doc) THEN RAISE EXCEPTION 'CEDULA_INVALIDA'; END IF; IF p_datos->>'tipo_documento' NOT IN ('cedula','pasaporte') OR nullif(trim(doc),'') IS NULL THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF; IF EXISTS(SELECT 1 FROM public.empleados_sensibles WHERE documento=doc AND empleado_id IS DISTINCT FROM p_empleado_id) THEN RAISE EXCEPTION 'DOCUMENTO_DUPLICADO'; END IF; PERFORM pg_advisory_xact_lock(884421); IF p_empleado_id IS NULL THEN SELECT 'BCL-'||lpad((coalesce(max(substring(codigo FROM '[0-9]+$')::int),0)+1)::text,3,'0') INTO cod FROM public.empleados; INSERT INTO public.empleados(codigo,nombres,identificacion,cargo,departamento,departamento_id,tipo_personal,regimen_id,horario_id,fecha_ingreso) VALUES(cod,p_datos->>'nombres',doc,car,dep.nombre,dep.id,p_datos->>'tipo_personal',(p_datos->>'regimen_id')::uuid,hor.id,(p_datos->>'fecha_ingreso')::date) RETURNING id INTO eid; ELSE eid:=p_empleado_id; IF NOT public.sitap_visible(eid) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF; UPDATE public.empleados SET nombres=p_datos->>'nombres',cargo=car,departamento_id=dep.id,tipo_personal=p_datos->>'tipo_personal',regimen_id=(p_datos->>'regimen_id')::uuid,horario_id=hor.id,fecha_ingreso=(p_datos->>'fecha_ingreso')::date,updated_at=now() WHERE id=eid; END IF; INSERT INTO public.empleados_sensibles(empleado_id,tipo_documento,documento,correo) VALUES(eid,p_datos->>'tipo_documento',doc,p_datos->>'correo') ON CONFLICT(empleado_id) DO UPDATE SET tipo_documento=excluded.tipo_documento,documento=excluded.documento,correo=excluded.correo,requiere_revision=false; RETURN public.ficha_personal(eid); END $function$;
