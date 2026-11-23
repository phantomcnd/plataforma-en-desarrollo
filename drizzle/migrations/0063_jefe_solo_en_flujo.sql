-- 0063 El jefe de un departamento se cambia en un solo lugar: «Flujo de aprobación» (decisión del dueño, 23/11/2026).
-- Antes había dos caminos con reglas distintas: «Flujo de aprobación» (mover_a_departamento, 0062: cambia el rol solo y valida
-- la cuenta) y «Ajustes del sistema → Departamentos» (guardar_catalogo: solo aceptaba a quien YA tenía el rol Jefe, no cambiaba
-- ningún rol ni devolvía a «Funcionario» al jefe anterior, y rechazaba con un error genérico).
-- Ahora guardar_catalogo ya no acepta `jefe_id` en Departamentos (solo `nombre` y `activo`): cualquier intento se rechaza con
-- FUERA_DE_CATALOGO, igual que otro campo que no existe en ese catálogo. Los jefes ya asignados no cambian. Los otros catálogos
-- (regímenes, cargos, tipos de novedad, feriados, tipos de permiso, horarios, parámetros) quedan exactamente igual.
-- Cambio (idempotente; no borra nada; no toca `auth` ni permisos): reescribe privado.guardar_catalogo completa (misma firma; la
-- envoltura public.guardar_catalogo no cambia). Texto anterior = el de la 0060.
-- Reversa: volver a aplicar privado.guardar_catalogo de la 0060.

CREATE OR REPLACE FUNCTION privado.guardar_catalogo(p_catalogo text, p_datos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  k text;
  cols text := '';
  vals text := '';
  sets text := '';
  ident uuid;
  resultado jsonb;
  permitido text[];
  h jsonb;
  v_antes boolean;
  hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
BEGIN
  PERFORM public.sitap_exigir(true);
  IF p_catalogo IN ('horarios', 'parametros') AND nullif(p_datos ->> 'vigente_desde', '') IS NOT NULL
     AND (p_datos ->> 'vigente_desde')::date < hoy THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;
  IF p_catalogo = 'horarios' THEN
    SELECT to_jsonb(x) INTO h FROM public.horarios x WHERE id = nullif(p_datos ->> 'id', '')::uuid;
    v_antes := coalesce((h ->> 'requiere_revision')::boolean, true);
    h := coalesce(h, '{}'::jsonb) || p_datos;
    IF NOT coalesce((h ->> 'requiere_revision')::boolean, false) AND NOT (
         CASE coalesce(h ->> 'clase', 'semanal')
           WHEN 'semanal' THEN jsonb_array_length(coalesce(h -> 'dias_semana', '[]'::jsonb)) > 0
                               AND h ->> 'hora_entrada' IS NOT NULL AND h ->> 'hora_salida' IS NOT NULL
           WHEN 'rotativo' THEN coalesce((h ->> 'horas_turno')::numeric, 0) > 0 AND coalesce((h ->> 'horas_descanso')::numeric, 0) > 0
                                AND h ->> 'hora_inicio' IS NOT NULL AND h ->> 'fecha_inicio_ciclo' IS NOT NULL
           ELSE false END) THEN
      RAISE EXCEPTION 'HORARIO_INCOMPLETO' USING DETAIL = jsonb_build_object('horario', h ->> 'nombre')::text;
    END IF;
    -- El almuerzo (salida y regreso) debe caber dentro de la jornada.
    IF coalesce(h ->> 'clase', 'semanal') = 'semanal' AND nullif(h ->> 'hora_almuerzo', '') IS NOT NULL AND (
         coalesce((h ->> 'almuerzo_min')::int, 0) <= 0
         OR (h ->> 'hora_almuerzo')::time <= (h ->> 'hora_entrada')::time
         OR (h ->> 'hora_almuerzo')::time + make_interval(mins => (h ->> 'almuerzo_min')::int) >= (h ->> 'hora_salida')::time) THEN
      RAISE EXCEPTION 'ALMUERZO_FUERA_DE_JORNADA' USING DETAIL = jsonb_build_object('campo', 'hora_almuerzo')::text;
    END IF;
    -- Un horario que se completa rige desde hoy: no se cuentan atrasos ni faltas de días anteriores.
    IF v_antes AND NOT coalesce((h ->> 'requiere_revision')::boolean, false) AND nullif(p_datos ->> 'vigente_desde', '') IS NULL THEN
      p_datos := p_datos || jsonb_build_object('vigente_desde', hoy);
    END IF;
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  IF p_catalogo = 'parametros' THEN
    IF p_datos ->> 'clave' NOT IN ('dias_vacaciones_anio', 'maximo_acumulable_dias', 'horas_por_dia', 'dias_alerta_planificacion',
                                   'margen_alerta_maximo_dias', 'holgura_turno_horas', 'dias_justificacion') THEN
      RAISE EXCEPTION 'FUERA_DE_CATALOGO';
    END IF;
    IF (p_datos ->> 'valor')::numeric <= 0 THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF;
    INSERT INTO public.parametros(clave, valor, vigente_desde)
    VALUES (p_datos ->> 'clave', (p_datos ->> 'valor')::numeric, coalesce(nullif(p_datos ->> 'vigente_desde', '')::date, hoy))
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, vigente_desde = excluded.vigente_desde;
    RETURN p_datos;
  END IF;
  permitido := CASE p_catalogo
    WHEN 'departamentos' THEN ARRAY['nombre', 'activo']
    WHEN 'regimenes' THEN ARRAY['nombre', 'activo']
    WHEN 'cargos' THEN ARRAY['nombre', 'activo']
    WHEN 'tipos_novedad' THEN ARRAY['nombre', 'activo']
    WHEN 'feriados' THEN ARRAY['nombre', 'fecha', 'activo']
    WHEN 'tipos_permiso' THEN ARRAY['nombre', 'descripcion', 'ambito', 'unidad', 'maximo', 'requiere_respaldo', 'descuenta_vacaciones', 'activo']
    WHEN 'horarios' THEN ARRAY['nombre', 'clase', 'dias_semana', 'hora_entrada', 'hora_salida', 'hora_almuerzo', 'almuerzo_min',
                               'tolerancia_min', 'horas_turno', 'horas_descanso', 'hora_inicio', 'fecha_inicio_ciclo', 'activo',
                               'requiere_revision', 'vigente_desde']
    ELSE NULL END;
  IF permitido IS NULL OR EXISTS (SELECT 1 FROM jsonb_object_keys(p_datos) x WHERE x <> 'id' AND NOT x = ANY (permitido)) THEN
    RAISE EXCEPTION 'FUERA_DE_CATALOGO';
  END IF;
  ident := coalesce(nullif(p_datos ->> 'id', '')::uuid, gen_random_uuid());
  FOR k IN SELECT jsonb_object_keys(p_datos) LOOP
    IF k = 'id' THEN CONTINUE; END IF;
    cols := cols || format(',%I', k);
    vals := vals || format(',r.%I', k);
    sets := sets || CASE WHEN sets = '' THEN '' ELSE ',' END || format('%I=excluded.%I', k, k);
  END LOOP;
  IF sets = '' THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF;
  EXECUTE format('WITH r AS (SELECT * FROM jsonb_populate_record(NULL::public.%I,$1)) INSERT INTO public.%I(id%s) SELECT $2%s FROM r '
                 'ON CONFLICT(id) DO UPDATE SET %s RETURNING to_jsonb(%I.*)', p_catalogo, p_catalogo, cols, vals, sets, p_catalogo)
    INTO resultado USING p_datos, ident;
  RETURN resultado;
END $function$;
