-- 0068 Cobertura de la asistencia: a quién se evalúa y a quién no, y quién no ha marcado su ingreso ahora mismo (decisiones del dueño, 23/11/2026).
-- Qué pasaba: los atrasos, faltas e indicadores solo evalúan a las personas administrativas con un horario completo (privado.asistencia_dias
-- descarta en silencio a quien no tiene horario, o lo tiene «por revisar» o incompleto). Nada en el servidor ni en las pantallas lo decía:
-- Talento Humano veía «0 faltas» sin saber que parte del personal no se estaba evaluando. Y durante el día la falta no se cuenta (solo al
-- terminar la jornada), así que a las 10:00 la tarjeta «Hoy» decía «0» aunque nadie hubiera llegado.
-- Ahora: privado.cobertura_asistencia(departamento) dice
--   - evaluados / sin_horario / no_marcan: cuántas personas administrativas activas se evalúan, cuántas no por no tener un horario completo
--     y cuántas no marcan porque no son administrativas (misma regla que asistencia_dias para «horario completo»);
--   - sin_ingreso y sin_ingreso_nombres (hasta 10), EN VIVO: las personas con jornada hoy que ya empezó, que todavía no terminó, que no han
--     marcado el ingreso y a las que no cubre un permiso o vacación aprobada. Es solo informativo: no cambia la regla de la falta, que sigue
--     contándose cuando la jornada termina (en ese momento dejan de salir aquí y pasan a «faltas»). Solo horarios semanales (los rotativos
--     no tienen un «hoy» fijo).
-- Quién la ve (reglas de siempre): Talento Humano y el Administrador, toda la institución; el Jefe, su equipo (sitap_visible); el funcionario no.
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas ni datos): dos funciones nuevas, privado.cobertura_asistencia(uuid) y su
-- envoltura public.cobertura_asistencia(uuid). No reescribe ninguna función existente.
-- Reversa: las funciones pueden quedar sin usar.

CREATE OR REPLACE FUNCTION privado.cobertura_asistencia(p_departamento_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_sin_ingreso int;
  v_nombres jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;

  -- En vivo: jornada de hoy ya empezada y sin terminar, sin ingreso marcado y sin permiso o vacación aprobada que la cubra.
  WITH ahora AS (
    SELECT e.nombres
      FROM public.empleados e
     CROSS JOIN LATERAL privado.jornada_hoy(e.id) j
     WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
       AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)
       AND j.entrada <= now() AND now() < j.salida
       AND NOT EXISTS (SELECT 1 FROM public.timbres ti
                        WHERE ti.empleado_id = e.id AND ti.fecha = v_hoy AND ti.tipo = 'entrada' AND NOT ti.anulado)
       AND NOT EXISTS (SELECT 1 FROM public.solicitudes s
                        WHERE s.empleado_id = e.id AND s.estado_v2 = 'aprobada' AND s.tipo <> 'justificacion'
                          AND s.rango @> tsrange(j.entrada AT TIME ZONE 'America/Guayaquil', j.salida AT TIME ZONE 'America/Guayaquil', '[)'))
  )
  SELECT count(*), coalesce((SELECT jsonb_agg(x.nombres) FROM (SELECT a2.nombres FROM ahora a2 ORDER BY a2.nombres LIMIT 10) x), '[]'::jsonb)
    INTO v_sin_ingreso, v_nombres
    FROM ahora;

  RETURN (
    SELECT jsonb_build_object(
             'evaluados', count(*) FILTER (WHERE t.tipo = 'administrativo' AND t.completo),
             'sin_horario', count(*) FILTER (WHERE t.tipo = 'administrativo' AND NOT t.completo),
             'no_marcan', count(*) FILTER (WHERE t.tipo <> 'administrativo'),
             'sin_ingreso', v_sin_ingreso,
             'sin_ingreso_nombres', v_nombres)
      FROM (
        SELECT e.tipo_personal AS tipo,
               coalesce(h.id IS NOT NULL AND NOT h.requiere_revision
                        AND ((h.clase = 'semanal' AND h.dias_semana IS NOT NULL AND h.hora_entrada IS NOT NULL AND h.hora_salida IS NOT NULL)
                             OR (h.clase = 'rotativo' AND h.horas_turno > 0 AND h.horas_descanso >= 0
                                 AND h.hora_inicio IS NOT NULL AND h.fecha_inicio_ciclo IS NOT NULL)), false) AS completo
          FROM public.empleados e
          LEFT JOIN public.horarios h ON h.id = e.horario_id
         WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
           AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)) t);
END $function$;

CREATE OR REPLACE FUNCTION public.cobertura_asistencia(p_departamento_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT privado.cobertura_asistencia(p_departamento_id) $function$;

REVOKE ALL ON FUNCTION privado.cobertura_asistencia(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.cobertura_asistencia(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.cobertura_asistencia(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cobertura_asistencia(uuid) TO authenticated;
