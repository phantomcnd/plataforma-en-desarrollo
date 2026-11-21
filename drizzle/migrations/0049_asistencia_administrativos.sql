-- 0049 Asistencia de raíz: una sola fuente de cálculo (decisiones del dueño, 21/11/2026).
-- Reglas: solo los ADMINISTRATIVOS timbran, por lo que solo a ellos se les calcula atraso, salida anticipada, exceso de almuerzo y falta;
-- los minutos de atraso se cuentan desde la hora de entrada (como hasta ahora). El resto del cálculo es el de REGLAS-NEGOCIO §2.
-- Qué estaba mal (verificado en el texto final de las funciones):
--   - `indicadores`: el filtro de departamento solo afectaba al «personal activo»; atrasos, faltas y solicitudes salían de toda la institución,
--     y no separaba «justificados» de «sin justificar» (REGLAS §8). Tampoco traía los días de vacaciones.
--   - `asistencia_periodo` recorría persona por persona y día por día con ~6 consultas por día (lento con 1.000 personas) y no tenía filtros.
--   - `reporte_asistencia` entregaba el UUID del departamento, no su nombre, y no cumplía las columnas de REGLAS §9; faltaba el reporte
--     «Indicadores por funcionario».
--   - El parámetro `holgura_turno_horas` se podía editar en Catálogos pero no se usaba (la ventana de ±2 h estaba fija en el código).
--   - Una falta se contaba desde las 00:00 del mismo día, aunque la jornada todavía no hubiera terminado.
-- Cambios (todo idempotente; no borra nada; no toca `auth`; no cambia tablas):
--   1. privado.asistencia_dias: ÚNICA fuente de cálculo, por conjuntos (una consulta), con filtro por persona y por departamento.
--   2. privado.asistencia_periodo (misma firma) y privado.indicadores (misma firma) se reescriben sobre ella.
--   3. Nuevo public.asistencia_detalle (pantalla «Asistencia»: fechas, departamento, solo con novedad, paginado en el servidor).
--   4. privado.reporte_asistencia reescrito con las columnas de REGLAS §9; nuevo public.reporte_indicadores («Indicadores por funcionario»).
--   5. La falta (y «salida sin marcar») solo se cuenta cuando la jornada ya terminó.
-- Reversa: restaurar el texto de asistencia_periodo (0022+0034+0035), indicadores (0022) y reporte_asistencia (0023); las funciones nuevas pueden quedar sin usar.

-- Días de una solicitud (puede ser fracción) que caen entre dos fechas, ambas incluidas.
CREATE OR REPLACE FUNCTION privado.dias_en_rango(p_rango tsrange, p_desde date, p_hasta date)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT round(greatest(0, extract(epoch FROM least(upper(p_rango), (p_hasta + 1)::timestamp)
                                             - greatest(lower(p_rango), p_desde::timestamp))) / 86400, 4)
$function$;

CREATE OR REPLACE FUNCTION privado.asistencia_dias(
  p_desde date, p_hasta date, p_empleado_id uuid DEFAULT NULL::uuid, p_departamento_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(fecha date, empleado_id uuid, codigo text, nombres text, departamento_id uuid, horario text, timbres jsonb,
               atraso numeric, salida_anticipada numeric, exceso_almuerzo numeric, min_no_trabajados numeric,
               falta boolean, justificado_atraso boolean, justificado_salida boolean, justificado_falta boolean,
               incompleto boolean, cobertura boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  holgura interval;
BEGIN
  PERFORM public.sitap_exigir();
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta < p_desde OR p_hasta - p_desde > 366 THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;
  -- Cuánto antes y después del turno se buscan timbres (parámetro de Catálogos; 2 horas si no está configurado).
  holgura := make_interval(secs => (3600 * coalesce((SELECT valor FROM public.parametros WHERE clave = 'holgura_turno_horas'), 2))::double precision);

  RETURN QUERY
  WITH personas AS (
    -- Solo administrativos con un horario completo (los horarios «por revisar» no se calculan).
    SELECT e.id, e.codigo, e.nombres, e.departamento_id, e.fecha_ingreso, e.activo, e.fecha_baja,
           h.nombre AS horario, h.clase, h.dias_semana, h.hora_entrada, h.hora_salida, h.tolerancia_min, h.almuerzo_min,
           h.horas_turno, h.horas_descanso, h.hora_inicio, h.fecha_inicio_ciclo
      FROM public.empleados e
      JOIN public.horarios h ON h.id = e.horario_id
     WHERE e.tipo_personal = 'administrativo'
       AND NOT e.es_ejemplo
       AND NOT h.requiere_revision
       AND (p_empleado_id IS NULL OR e.id = p_empleado_id)
       AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)
       AND ((h.clase = 'semanal' AND h.dias_semana IS NOT NULL AND h.hora_entrada IS NOT NULL AND h.hora_salida IS NOT NULL)
            OR (h.clase = 'rotativo' AND h.horas_turno > 0 AND h.horas_descanso >= 0
                AND h.hora_inicio IS NOT NULL AND h.fecha_inicio_ciclo IS NOT NULL))
       AND public.sitap_visible(e.id)
  ), dias AS (
    -- Cada día del periodo desde el ingreso, hasta el día anterior a la baja.
    SELECT p.*, g.d::date AS dia
      FROM personas p
     CROSS JOIN LATERAL generate_series(greatest(p_desde, p.fecha_ingreso)::timestamp, p_hasta::timestamp, interval '1 day') AS g(d)
     WHERE p.activo OR p.fecha_baja IS NULL OR g.d::date < p.fecha_baja
  ), turnos AS (
    -- Inicio y fin de la jornada de ese día, y solo los días en que se trabaja
    -- (semanal: día de la semana marcado y no feriado; rotativo: el turno pertenece al día en que empieza).
    SELECT d.*, t.ini, t.fin
      FROM dias d
     CROSS JOIN LATERAL (
       SELECT s.ini,
              CASE WHEN d.clase = 'semanal'
                   THEN CASE WHEN d.dia + d.hora_salida <= s.ini THEN d.dia + d.hora_salida + interval '1 day' ELSE d.dia + d.hora_salida END
                   ELSE s.ini + make_interval(secs => (d.horas_turno * 3600)::double precision) END AS fin
         FROM (SELECT CASE WHEN d.clase = 'semanal'
                           THEN d.dia + d.hora_entrada
                           ELSE (d.fecha_inicio_ciclo + d.hora_inicio)
                                + make_interval(secs => (ceil(extract(epoch FROM d.dia::timestamp - (d.fecha_inicio_ciclo + d.hora_inicio))
                                                              / ((d.horas_turno + d.horas_descanso) * 3600))
                                                       * ((d.horas_turno + d.horas_descanso) * 3600))::double precision)
                      END AS ini) s) t
     WHERE CASE WHEN d.clase = 'semanal'
                THEN extract(isodow FROM d.dia)::int = ANY (d.dias_semana)
                     AND NOT EXISTS (SELECT 1 FROM public.feriados f WHERE f.fecha = d.dia AND f.activo)
                ELSE t.ini::date = d.dia END
  ), medidas AS (
    -- Los timbres válidos alrededor del turno.
    SELECT t.*, m.ent, m.sal, m.als, m.alr, m.tim
      FROM turnos t
     CROSS JOIN LATERAL (
       SELECT min(b.momento) FILTER (WHERE b.tipo = 'entrada') AS ent,
              max(b.momento) FILTER (WHERE b.tipo = 'salida') AS sal,
              min(b.momento) FILTER (WHERE b.tipo = 'salida_almuerzo') AS als,
              max(b.momento) FILTER (WHERE b.tipo = 'regreso_almuerzo') AS alr,
              coalesce(jsonb_agg(jsonb_build_object('tipo', b.tipo, 'momento', b.momento) ORDER BY b.momento), '[]'::jsonb) AS tim
         FROM public.timbres b
        WHERE b.empleado_id = t.id AND NOT b.anulado
          AND b.momento >= (t.ini - holgura) AT TIME ZONE 'America/Guayaquil'
          AND b.momento <  (t.fin + holgura) AT TIME ZONE 'America/Guayaquil') m
  )
  SELECT m.dia, m.id, m.codigo, m.nombres, m.departamento_id, m.horario, m.tim,
         k.atraso, k.salida_anticipada, k.exceso_almuerzo,
         k.atraso + k.salida_anticipada + k.exceso_almuerzo,
         (m.ent IS NULL AND NOT k.cubierta AND k.terminada),
         j.ja, j.js, j.jf,
         (m.ent IS NOT NULL AND m.sal IS NULL AND k.terminada),
         k.cubierta
    FROM medidas m
   CROSS JOIN LATERAL (
     SELECT -- Atraso: la entrada es posterior a la hora de entrada más la tolerancia; los minutos se cuentan desde la hora de entrada.
            CASE WHEN m.ent > (m.ini + make_interval(mins => m.tolerancia_min)) AT TIME ZONE 'America/Guayaquil'
                 THEN greatest(0, extract(epoch FROM m.ent - (m.ini AT TIME ZONE 'America/Guayaquil')) / 60) ELSE 0 END AS atraso,
            CASE WHEN m.sal IS NOT NULL
                 THEN greatest(0, extract(epoch FROM (m.fin AT TIME ZONE 'America/Guayaquil') - m.sal) / 60) ELSE 0 END AS salida_anticipada,
            CASE WHEN m.clase = 'semanal' AND m.als IS NOT NULL AND m.alr IS NOT NULL
                 THEN greatest(0, extract(epoch FROM m.alr - m.als) / 60 - coalesce(m.almuerzo_min, 0)) ELSE 0 END AS exceso_almuerzo,
            -- Un permiso o vacación aprobada que cubre toda la jornada justifica automáticamente.
            EXISTS (SELECT 1 FROM public.solicitudes s
                     WHERE s.empleado_id = m.id AND s.estado_v2 = 'aprobada' AND s.tipo <> 'justificacion'
                       AND s.rango @> tsrange(m.ini, m.fin, '[)')) AS cubierta,
            -- La falta solo se sabe cuando la jornada ya terminó.
            (m.fin AT TIME ZONE 'America/Guayaquil') <= now() AS terminada) k
   CROSS JOIN LATERAL (
     SELECT EXISTS (SELECT 1 FROM public.solicitudes s
                     WHERE s.empleado_id = m.id AND s.estado_v2 = 'aprobada'
                       AND ((s.tipo = 'justificacion' AND s.fecha_desde = m.dia AND s.justifica = 'atraso')
                            OR (s.tipo <> 'justificacion' AND k.atraso > 0
                                AND s.rango @> tsrange(m.ini, m.ent AT TIME ZONE 'America/Guayaquil', '[)')))) AS ja,
            EXISTS (SELECT 1 FROM public.solicitudes s
                     WHERE s.empleado_id = m.id AND s.estado_v2 = 'aprobada'
                       AND ((s.tipo = 'justificacion' AND s.fecha_desde = m.dia AND s.justifica = 'salida_anticipada')
                            OR (s.tipo <> 'justificacion' AND k.salida_anticipada > 0
                                AND s.rango @> tsrange(m.sal AT TIME ZONE 'America/Guayaquil', m.fin, '[)')))) AS js,
            EXISTS (SELECT 1 FROM public.solicitudes s
                     WHERE s.empleado_id = m.id AND s.estado_v2 = 'aprobada'
                       AND s.tipo = 'justificacion' AND s.fecha_desde = m.dia AND s.justifica = 'falta') AS jf) j;
END $function$;

REVOKE ALL ON FUNCTION privado.asistencia_dias(date, date, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION privado.dias_en_rango(tsrange, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.dias_en_rango(tsrange, date, date) TO authenticated, service_role;

-- Misma firma de siempre: ahora es una página de asistencia_dias (la más reciente primero).
CREATE OR REPLACE FUNCTION privado.asistencia_periodo(
  p_desde date, p_hasta date, p_empleado_id uuid DEFAULT NULL::uuid, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH dias AS (SELECT * FROM privado.asistencia_dias(p_desde, p_hasta, p_empleado_id, NULL))
  SELECT jsonb_build_object(
           'total', (SELECT count(*) FROM dias),
           'filas', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (
                       SELECT * FROM dias ORDER BY fecha DESC, nombres
                        LIMIT least(p_limite, 5000) OFFSET greatest(p_desplazamiento, 0)) x), '[]'::jsonb))
$function$;

-- Pantalla «Asistencia»: fechas, departamento y «solo con atraso, salida anticipada o falta». El funcionario solo ve lo suyo;
-- los demás roles pueden pedir a una persona (p_empleado_id), por ejemplo para «Mi asistencia».
CREATE OR REPLACE FUNCTION privado.asistencia_detalle(
  p_desde date, p_hasta date, p_departamento_id uuid DEFAULT NULL::uuid, p_solo_novedades boolean DEFAULT false,
  p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE propia uuid;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN
    propia := public.sitap_ficha();
    IF propia IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;
  ELSE
    -- «Mi asistencia» manda su propia ficha; asistencia_dias ya limita a quien la persona puede ver.
    propia := p_empleado_id;
  END IF;
  RETURN (
    WITH dias AS (
      SELECT * FROM privado.asistencia_dias(p_desde, p_hasta, propia, p_departamento_id)
       WHERE NOT p_solo_novedades OR atraso > 0 OR salida_anticipada > 0 OR falta
    )
    SELECT jsonb_build_object(
             'total', (SELECT count(*) FROM dias),
             'filas', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (
                         SELECT * FROM dias ORDER BY fecha DESC, nombres
                          LIMIT least(p_limite, 5000) OFFSET greatest(p_desplazamiento, 0)) x), '[]'::jsonb)));
END $function$;

CREATE OR REPLACE FUNCTION public.asistencia_detalle(
  p_desde date, p_hasta date, p_departamento_id uuid DEFAULT NULL::uuid, p_solo_novedades boolean DEFAULT false,
  p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.asistencia_detalle(p_desde, p_hasta, p_departamento_id, p_solo_novedades, p_limite, p_desplazamiento, p_empleado_id) $function$;

-- Indicadores de Talento Humano (REGLAS §8): todo filtrado por departamento y rango; justificados y sin justificar separados.
CREATE OR REPLACE FUNCTION privado.indicadores(p_desde date, p_hasta date, p_departamento_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  r_asistencia jsonb;
  r_solicitudes jsonb;
  r_vacaciones jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;

  SELECT jsonb_build_object(
           'atrasos', count(*) FILTER (WHERE atraso > 0),
           'atrasos_sin_justificar', count(*) FILTER (WHERE atraso > 0 AND NOT justificado_atraso),
           'minutos_atraso', coalesce(sum(atraso), 0),
           'minutos_atraso_sin_justificar', coalesce(sum(atraso) FILTER (WHERE NOT justificado_atraso), 0),
           'faltas', count(*) FILTER (WHERE falta),
           'faltas_sin_justificar', count(*) FILTER (WHERE falta AND NOT justificado_falta),
           'salidas_anticipadas', count(*) FILTER (WHERE salida_anticipada > 0),
           'salidas_sin_justificar', count(*) FILTER (WHERE salida_anticipada > 0 AND NOT justificado_salida))
    INTO r_asistencia
    FROM privado.asistencia_dias(p_desde, p_hasta, NULL, p_departamento_id);

  SELECT jsonb_build_object(
           'pendientes', count(*) FILTER (WHERE estado_v2 IN ('pendiente', 'aprobada_jefe')),
           'aprobadas', count(*) FILTER (WHERE estado_v2 = 'aprobada'),
           'rechazadas', count(*) FILTER (WHERE estado_v2 = 'rechazada'))
    INTO r_solicitudes
    FROM public.solicitudes s
   WHERE NOT s.es_ejemplo AND public.sitap_visible(s.empleado_id)
     AND (p_departamento_id IS NULL OR s.departamento_id = p_departamento_id)
     AND s.fecha_solicitud BETWEEN p_desde AND p_hasta;

  -- Días de vacaciones aprobadas dentro del rango: hasta hoy (tomados) y después de hoy (programados).
  SELECT jsonb_build_object(
           'vacaciones_dias', coalesce(sum(privado.dias_en_rango(s.rango, p_desde, least(p_hasta, hoy))), 0),
           'vacaciones_programadas', coalesce(sum(privado.dias_en_rango(s.rango, greatest(p_desde, hoy + 1), p_hasta)), 0))
    INTO r_vacaciones
    FROM public.solicitudes s
   WHERE s.tipo = 'vacaciones' AND s.estado_v2 = 'aprobada' AND NOT s.es_ejemplo AND public.sitap_visible(s.empleado_id)
     AND (p_departamento_id IS NULL OR s.departamento_id = p_departamento_id)
     AND s.fecha_desde <= p_hasta AND s.fecha_hasta >= p_desde;

  RETURN jsonb_build_object(
           'personal_activo', (SELECT count(*) FROM public.empleados e
                                WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
                                  AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)))
         || r_asistencia || r_solicitudes || r_vacaciones;
END $function$;

-- Reporte «Asistencia detallada» (REGLAS §9): una fila por persona y día, con los nombres que ve el usuario.
CREATE OR REPLACE FUNCTION privado.reporte_asistencia(
  p_desde date, p_hasta date, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  RETURN (
    WITH dias AS (SELECT * FROM privado.asistencia_dias(p_desde, p_hasta, NULL, NULL))
    SELECT jsonb_build_object(
             'total', (SELECT count(*) FROM dias),
             'filas', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (
                 SELECT d.fecha, d.codigo, d.nombres, dep.nombre AS departamento, d.horario,
                        (SELECT string_agg(to_char((t ->> 'momento')::timestamptz AT TIME ZONE 'America/Guayaquil', 'HH24:MI') || ' '
                                           || CASE t ->> 'tipo' WHEN 'entrada' THEN 'entrada' WHEN 'salida' THEN 'salida'
                                                                 WHEN 'salida_almuerzo' THEN 'sale a almorzar' ELSE 'regresa de almorzar' END,
                                           ' · ' ORDER BY t ->> 'momento')
                           FROM jsonb_array_elements(d.timbres) t) AS timbres,
                        round(d.atraso) AS minutos_atraso,
                        round(d.salida_anticipada) AS minutos_salida_anticipada,
                        CASE WHEN d.falta THEN 'Sí' ELSE 'No' END AS falta,
                        CASE WHEN NOT (d.atraso > 0 OR d.salida_anticipada > 0 OR d.falta) THEN ''
                             WHEN (d.atraso > 0 AND NOT d.justificado_atraso) OR (d.salida_anticipada > 0 AND NOT d.justificado_salida)
                                  OR (d.falta AND NOT d.justificado_falta) THEN 'No'
                             ELSE 'Sí' END AS justificado
                   FROM dias d LEFT JOIN public.departamentos dep ON dep.id = d.departamento_id
                  ORDER BY d.fecha DESC, d.nombres
                  LIMIT least(p_limite, 5000) OFFSET greatest(p_desplazamiento, 0)) x), '[]'::jsonb)));
END $function$;

-- Reporte «Indicadores por funcionario» (REGLAS §9). Atrasos, faltas y salidas solo existen para quien timbra (administrativos); a los demás se les dice «No aplica».
CREATE OR REPLACE FUNCTION privado.reporte_indicadores(
  p_desde date, p_hasta date, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta < p_desde OR p_hasta - p_desde > 366 THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  RETURN (
    WITH a AS (
      SELECT empleado_id,
             count(*) FILTER (WHERE atraso > 0) AS atrasos,
             round(coalesce(sum(atraso), 0)) AS minutos_atraso,
             count(*) FILTER (WHERE falta) AS faltas,
             count(*) FILTER (WHERE salida_anticipada > 0) AS salidas_anticipadas
        FROM privado.asistencia_dias(p_desde, p_hasta, NULL, NULL)
       GROUP BY empleado_id
    ), p AS (
      SELECT s.empleado_id,
             round(sum(CASE WHEN s.unidad = 'dias' THEN privado.dias_en_rango(s.rango, p_desde, p_hasta) ELSE 0 END), 2) AS permisos_dias,
             round(sum(CASE WHEN s.unidad = 'horas' AND s.fecha_desde BETWEEN p_desde AND p_hasta THEN s.cantidad ELSE 0 END), 2) AS permisos_horas
        FROM public.solicitudes s
       WHERE s.tipo IN ('permiso_personal', 'permiso_institucional') AND s.estado_v2 = 'aprobada'
         AND s.fecha_desde <= p_hasta AND s.fecha_hasta >= p_desde
       GROUP BY s.empleado_id
    ), v AS (
      SELECT s.empleado_id, round(sum(privado.dias_en_rango(s.rango, p_desde, p_hasta)), 2) AS vacaciones_dias
        FROM public.solicitudes s
       WHERE s.tipo = 'vacaciones' AND s.estado_v2 = 'aprobada' AND s.fecha_desde <= p_hasta AND s.fecha_hasta >= p_desde
       GROUP BY s.empleado_id
    ), filas AS (
      SELECT e.codigo, e.nombres, dep.nombre AS departamento,
             CASE WHEN e.tipo_personal = 'administrativo' THEN to_jsonb(coalesce(a.atrasos, 0)) ELSE to_jsonb('No aplica'::text) END AS atrasos,
             CASE WHEN e.tipo_personal = 'administrativo' THEN to_jsonb(coalesce(a.minutos_atraso, 0)) ELSE to_jsonb('No aplica'::text) END AS minutos_atraso,
             CASE WHEN e.tipo_personal = 'administrativo' THEN to_jsonb(coalesce(a.faltas, 0)) ELSE to_jsonb('No aplica'::text) END AS faltas,
             CASE WHEN e.tipo_personal = 'administrativo' THEN to_jsonb(coalesce(a.salidas_anticipadas, 0)) ELSE to_jsonb('No aplica'::text) END AS salidas_anticipadas,
             coalesce(p.permisos_dias, 0) AS permisos_dias,
             coalesce(p.permisos_horas, 0) AS permisos_horas,
             coalesce(v.vacaciones_dias, 0) AS vacaciones_dias
        FROM public.empleados e
        LEFT JOIN public.departamentos dep ON dep.id = e.departamento_id
        LEFT JOIN a ON a.empleado_id = e.id
        LEFT JOIN p ON p.empleado_id = e.id
        LEFT JOIN v ON v.empleado_id = e.id
       WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
    )
    SELECT jsonb_build_object(
             'total', (SELECT count(*) FROM filas),
             'filas', coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (
                         SELECT * FROM filas ORDER BY codigo
                          LIMIT least(p_limite, 5000) OFFSET greatest(p_desplazamiento, 0)) x), '[]'::jsonb)));
END $function$;

CREATE OR REPLACE FUNCTION public.reporte_indicadores(
  p_desde date, p_hasta date, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.reporte_indicadores(p_desde, p_hasta, p_limite, p_desplazamiento) $function$;

-- Permisos de las funciones nuevas: mismos que las demás (la capa privada solo la usan las funciones públicas).
REVOKE ALL ON FUNCTION privado.asistencia_detalle(date, date, uuid, boolean, integer, integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.asistencia_detalle(date, date, uuid, boolean, integer, integer, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION privado.reporte_indicadores(date, date, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.reporte_indicadores(date, date, integer, integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.asistencia_detalle(date, date, uuid, boolean, integer, integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.asistencia_detalle(date, date, uuid, boolean, integer, integer, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.reporte_indicadores(date, date, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reporte_indicadores(date, date, integer, integer) TO authenticated;
