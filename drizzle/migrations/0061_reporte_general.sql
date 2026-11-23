-- 0061 Reporte general para la pantalla de Indicadores con gráficos (decisión del dueño, 23/11/2026).
-- El dueño pidió ver en detalle lo que pasa en el sistema: cuántas personas llegaron atrasadas, faltaron o salieron antes, el
-- porcentaje de puntualidad, cuántas pidieron permisos y de qué tipo (enfermedad, calamidad…), cuántas pidieron o usaron
-- vacaciones y cuántos días le quedan a cada persona. Antes solo había tarjetas con conteos (`indicadores`).
-- Una sola lectura arma todo, con las mismas reglas de siempre (los atrasos salen de privado.asistencia_dias, única fuente;
-- los saldos de privado.saldo_vacaciones):
--   resumen · por_departamento · por_mes · top_atrasos · solicitudes_por_tipo · solicitudes_por_estado · vacaciones · saldos.
-- Quién ve qué (reglas de siempre): Talento Humano y el Administrador, toda la institución; el Jefe, su equipo y SIN saldos
-- (el saldo es dato sensible, REGLAS-NEGOCIO §1); el funcionario no tiene reportes.
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas ni datos): privado/public.reporte_general(desde, hasta, departamento).
-- Reversa: la función puede quedar sin usar.

CREATE OR REPLACE FUNCTION privado.reporte_general(p_desde date, p_hasta date, p_departamento_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_th boolean;
  r_asistencia jsonb;
  r_solicitudes jsonb;
  r_saldos jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta < p_desde OR p_hasta - p_desde > 366 THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  v_th := public.sitap_th();

  -- ---------- Asistencia (solo personal administrativo con horario completo: el que timbra)
  WITH a AS MATERIALIZED (
    SELECT d.*, jsonb_path_exists(d.timbres, '$[*] ? (@.tipo == "entrada")') AS con_entrada
      FROM privado.asistencia_dias(p_desde, p_hasta, NULL, p_departamento_id) d
  )
  SELECT jsonb_build_object(
    'resumen', (SELECT jsonb_build_object(
        'personas_evaluadas', count(DISTINCT empleado_id),
        'dias_con_entrada', count(*) FILTER (WHERE con_entrada),
        'dias_a_tiempo', count(*) FILTER (WHERE con_entrada AND atraso = 0),
        'atrasos', count(*) FILTER (WHERE atraso > 0),
        'minutos_atraso', round(coalesce(sum(atraso), 0)),
        'atrasos_sin_justificar', count(*) FILTER (WHERE atraso > 0 AND NOT justificado_atraso),
        'personas_con_atraso', count(DISTINCT empleado_id) FILTER (WHERE atraso > 0),
        'faltas', count(*) FILTER (WHERE falta),
        'faltas_sin_justificar', count(*) FILTER (WHERE falta AND NOT justificado_falta),
        'personas_con_falta', count(DISTINCT empleado_id) FILTER (WHERE falta),
        'salidas_anticipadas', count(*) FILTER (WHERE salida_anticipada > 0),
        'excesos_almuerzo', count(*) FILTER (WHERE exceso_almuerzo > 0),
        'dias_con_permiso', count(*) FILTER (WHERE cobertura)) FROM a),
    'por_departamento', coalesce((SELECT jsonb_agg(x ORDER BY x ->> 'departamento') FROM (
        SELECT jsonb_build_object('departamento', coalesce(dep.nombre, 'Sin departamento'),
                                  'dias_con_entrada', count(*) FILTER (WHERE a.con_entrada),
                                  'dias_a_tiempo', count(*) FILTER (WHERE a.con_entrada AND a.atraso = 0),
                                  'atrasos', count(*) FILTER (WHERE a.atraso > 0),
                                  'faltas', count(*) FILTER (WHERE a.falta),
                                  'salidas_anticipadas', count(*) FILTER (WHERE a.salida_anticipada > 0)) AS x
          FROM a LEFT JOIN public.departamentos dep ON dep.id = a.departamento_id
         GROUP BY dep.nombre) q), '[]'::jsonb),
    'por_mes', coalesce((SELECT jsonb_agg(jsonb_build_object('mes', to_char(m.mes, 'YYYY-MM'),
                                   'atrasos', coalesce(x.atrasos, 0), 'faltas', coalesce(x.faltas, 0),
                                   'salidas_anticipadas', coalesce(x.salidas, 0)) ORDER BY m.mes)
          FROM generate_series(date_trunc('month', p_desde), date_trunc('month', p_hasta), interval '1 month') m(mes)
          LEFT JOIN (SELECT date_trunc('month', a.fecha) AS mes, count(*) FILTER (WHERE a.atraso > 0) AS atrasos,
                            count(*) FILTER (WHERE a.falta) AS faltas, count(*) FILTER (WHERE a.salida_anticipada > 0) AS salidas
                       FROM a GROUP BY 1) x ON x.mes = m.mes), '[]'::jsonb),
    'top_atrasos', coalesce((SELECT jsonb_agg(x ORDER BY (x ->> 'atrasos')::int DESC, (x ->> 'minutos')::numeric DESC) FROM (
        SELECT jsonb_build_object('codigo', a.codigo, 'nombres', a.nombres, 'atrasos', count(*), 'minutos', round(sum(a.atraso))) AS x
          FROM a WHERE a.atraso > 0
         GROUP BY a.codigo, a.nombres
         ORDER BY count(*) DESC, sum(a.atraso) DESC
         LIMIT 10) q), '[]'::jsonb))
    INTO r_asistencia;

  -- ---------- Solicitudes que caen en el periodo
  WITH s AS MATERIALIZED (
    SELECT q.*, CASE q.tipo WHEN 'vacaciones' THEN 'Vacaciones'
                            WHEN 'justificacion' THEN 'Justificación de atraso o falta'
                            ELSE coalesce(tp.nombre, 'Permiso') END AS nombre_categoria,
           CASE WHEN q.unidad = 'horas' THEN 0 ELSE privado.dias_en_rango(q.rango, p_desde, p_hasta) END AS dias_periodo
      FROM public.solicitudes q
      LEFT JOIN public.tipos_permiso tp ON tp.id = q.tipo_permiso_id
     WHERE NOT q.es_ejemplo AND public.sitap_visible(q.empleado_id)
       AND (p_departamento_id IS NULL OR q.departamento_id = p_departamento_id)
       AND q.fecha_desde <= p_hasta AND q.fecha_hasta >= p_desde
  )
  SELECT jsonb_build_object(
    'solicitudes_por_tipo', coalesce((SELECT jsonb_agg(x ORDER BY (x ->> 'solicitudes')::int DESC, x ->> 'categoria') FROM (
        SELECT jsonb_build_object('categoria', s.nombre_categoria, 'tipo', min(s.tipo),
                                  'solicitudes', count(*), 'personas', count(DISTINCT s.empleado_id),
                                  'aprobadas', count(*) FILTER (WHERE s.estado_v2 = 'aprobada'),
                                  'en_tramite', count(*) FILTER (WHERE s.estado_v2 IN ('pendiente', 'aprobada_jefe')),
                                  'rechazadas', count(*) FILTER (WHERE s.estado_v2 = 'rechazada'),
                                  'dias', round(coalesce(sum(s.dias_periodo) FILTER (WHERE s.estado_v2 = 'aprobada'), 0), 2),
                                  'horas', round(coalesce(sum(s.cantidad) FILTER (WHERE s.estado_v2 = 'aprobada' AND s.unidad = 'horas'), 0), 2)) AS x
          FROM s WHERE s.estado_v2 <> 'anulada'
         GROUP BY s.nombre_categoria) q), '[]'::jsonb),
    'solicitudes_por_estado', (SELECT jsonb_build_object(
        'en_tramite', count(*) FILTER (WHERE estado_v2 IN ('pendiente', 'aprobada_jefe')),
        'aprobadas', count(*) FILTER (WHERE estado_v2 = 'aprobada'),
        'rechazadas', count(*) FILTER (WHERE estado_v2 = 'rechazada'),
        'anuladas', count(*) FILTER (WHERE estado_v2 = 'anulada')) FROM s),
    'vacaciones', (SELECT jsonb_build_object(
        'personas_pidieron', count(DISTINCT empleado_id) FILTER (WHERE estado_v2 NOT IN ('rechazada', 'anulada')),
        'personas_tomaron', count(DISTINCT empleado_id) FILTER (WHERE estado_v2 = 'aprobada' AND fecha_desde <= least(p_hasta, hoy)),
        'dias_tomados', round(coalesce(sum(privado.dias_en_rango(rango, p_desde, least(p_hasta, hoy))) FILTER (WHERE estado_v2 = 'aprobada'), 0), 2),
        'dias_programados', round(coalesce(sum(privado.dias_en_rango(rango, greatest(p_desde, hoy + 1), p_hasta)) FILTER (WHERE estado_v2 = 'aprobada'), 0), 2),
        'en_tramite', count(*) FILTER (WHERE estado_v2 IN ('pendiente', 'aprobada_jefe')))
        FROM s WHERE tipo = 'vacaciones'))
    INTO r_solicitudes;

  -- ---------- Días que le quedan a cada persona (solo Talento Humano y Administrador)
  IF v_th THEN
    WITH sal AS (
      SELECT e.codigo, e.nombres, dep.nombre AS departamento, privado.saldo_vacaciones(e.id) AS j
        FROM public.empleados e
        LEFT JOIN public.departamentos dep ON dep.id = e.departamento_id
       WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
         AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)
    )
    SELECT jsonb_build_object(
      'resumen', jsonb_build_object(
          'personas', count(*),
          'dias_total', round(coalesce(sum((j ->> 'saldo')::numeric), 0), 2),
          'promedio', round(coalesce(avg((j ->> 'saldo')::numeric), 0), 2),
          'en_maximo', count(*) FILTER (WHERE (j ->> 'en_maximo')::boolean),
          'sin_dias', count(*) FILTER (WHERE coalesce((j ->> 'saldo')::numeric, 0) <= 0)),
      'filas', coalesce(jsonb_agg(jsonb_build_object(
          'codigo', codigo, 'nombres', nombres, 'departamento', departamento,
          'ganados', round(coalesce((j ->> 'ganados')::numeric, 0), 2), 'tomados', round(coalesce((j ->> 'tomados')::numeric, 0), 2),
          'saldo', round(coalesce((j ->> 'saldo')::numeric, 0), 2), 'disponible', round(coalesce((j ->> 'disponible')::numeric, 0), 2))
          ORDER BY nombres), '[]'::jsonb))
      INTO r_saldos FROM sal;
  END IF;

  RETURN jsonb_build_object(
           'personal_activo', (SELECT count(*) FROM public.empleados e
                                WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
                                  AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)),
           'asistencia', r_asistencia, 'saldos', r_saldos) || r_solicitudes;
END $function$;

CREATE OR REPLACE FUNCTION public.reporte_general(p_desde date, p_hasta date, p_departamento_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.reporte_general(p_desde, p_hasta, p_departamento_id) $function$;

REVOKE ALL ON FUNCTION privado.reporte_general(date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.reporte_general(date, date, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.reporte_general(date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reporte_general(date, date, uuid) TO authenticated;
