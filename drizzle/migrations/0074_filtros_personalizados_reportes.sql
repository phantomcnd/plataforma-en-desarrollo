-- Filtros de departamento, persona y dimensiones propias de cada reporte.
-- Las consultas conservan el alcance de sitap_visible y los datos sensibles existentes.

-- Las firmas antiguas de public NO se borran: se les cambia el nombre (quedan sin uso y sin permiso de ejecución para las cuentas)
-- para que PostgREST encuentre una sola función por nombre y no haya sobrecargas ambiguas. Las de privado no se tocan: PostgREST no las expone.
DO $renombrar$
DECLARE v record;
BEGIN
  FOR v IN SELECT * FROM (VALUES
    ('reporte_general', 'date,date,uuid'),
    ('reporte_nomina', 'integer,integer'),
    ('reporte_asistencia', 'date,date,integer,integer'),
    ('reporte_indicadores', 'date,date,integer,integer'),
    ('reporte_solicitudes', 'integer,integer'),
    ('reporte_novedades', 'integer,integer')
  ) t(nombre, firma) LOOP
    IF to_regprocedure(format('public.%s(%s)', v.nombre, v.firma)) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION public.%s(%s) RENAME TO %s_anterior_0074', v.nombre, v.firma, v.nombre);
      EXECUTE format('REVOKE ALL ON FUNCTION public.%s_anterior_0074(%s) FROM PUBLIC, anon, authenticated', v.nombre, v.firma);
    END IF;
  END LOOP;
END $renombrar$;

CREATE OR REPLACE FUNCTION privado.reporte_nomina(
  p_departamento_id uuid DEFAULT NULL,
  p_empleado_id uuid DEFAULT NULL,
  p_estado text DEFAULT NULL,
  p_tipo_personal text DEFAULT NULL,
  p_cargo text DEFAULT NULL,
  p_regimen_id uuid DEFAULT NULL,
  p_horario_id uuid DEFAULT NULL,
  p_ingreso_desde date DEFAULT NULL,
  p_ingreso_hasta date DEFAULT NULL,
  p_limite integer DEFAULT 25,
  p_desplazamiento integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE filas jsonb; total bigint;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol()='funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_ingreso_desde IS NOT NULL AND p_ingreso_hasta IS NOT NULL AND p_ingreso_hasta < p_ingreso_desde THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;
  WITH base AS (
    SELECT e.codigo,e.nombres,e.cargo,d.nombre AS departamento,e.tipo_personal,r.nombre AS regimen,
           h.nombre AS horario,e.fecha_ingreso,e.estado,
           CASE WHEN public.sitap_th() THEN s.documento END AS documento
      FROM public.empleados e
      LEFT JOIN public.departamentos d ON d.id=e.departamento_id
      LEFT JOIN public.regimenes r ON r.id=e.regimen_id
      LEFT JOIN public.horarios h ON h.id=e.horario_id
      LEFT JOIN public.empleados_sensibles s ON s.empleado_id=e.id
     WHERE public.sitap_visible(e.id) AND NOT e.es_ejemplo
       AND (p_departamento_id IS NULL OR e.departamento_id=p_departamento_id)
       AND (p_empleado_id IS NULL OR e.id=p_empleado_id)
       AND (p_estado IS NULL OR e.estado=p_estado)
       AND (p_tipo_personal IS NULL OR e.tipo_personal=p_tipo_personal)
       AND (p_cargo IS NULL OR e.cargo=p_cargo)
       AND (p_regimen_id IS NULL OR e.regimen_id=p_regimen_id)
       AND (p_horario_id IS NULL OR e.horario_id=p_horario_id)
       AND (p_ingreso_desde IS NULL OR e.fecha_ingreso>=p_ingreso_desde)
       AND (p_ingreso_hasta IS NULL OR e.fecha_ingreso<=p_ingreso_hasta)
  )
  SELECT count(*),coalesce((SELECT jsonb_agg(x) FROM
    (SELECT * FROM base ORDER BY codigo
      LIMIT least(greatest(coalesce(p_limite,25),1),5000)
     OFFSET greatest(coalesce(p_desplazamiento,0),0)) x),'[]'::jsonb)
    INTO total,filas FROM base;
  RETURN jsonb_build_object('filas',filas,'total',total);
END $$;

CREATE OR REPLACE FUNCTION privado.reporte_asistencia(
  p_desde date,p_hasta date,p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL,
  p_solo_novedades boolean DEFAULT false,p_justificado text DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol()='funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  RETURN (
    WITH base AS (
      SELECT * FROM privado.asistencia_dias(p_desde,p_hasta,p_empleado_id,p_departamento_id)
    ), dias AS (
      SELECT b.*,dep.nombre AS nombre_departamento
        FROM base b LEFT JOIN public.departamentos dep ON dep.id=b.departamento_id
       WHERE NOT p_solo_novedades OR b.atraso>0 OR b.salida_anticipada>0 OR b.exceso_almuerzo>0
         OR b.falta OR b.incompleto
    ), salida AS (
      SELECT fecha,codigo,nombres,nombre_departamento AS departamento,horario,
             (SELECT string_agg(to_char((t->>'momento')::timestamptz AT TIME ZONE 'America/Guayaquil','HH24:MI')||' '
                         || CASE t->>'tipo' WHEN 'entrada' THEN 'entrada' WHEN 'salida' THEN 'salida'
                                            WHEN 'salida_almuerzo' THEN 'sale a almorzar' ELSE 'regresa de almorzar' END,
                         ' · ' ORDER BY t->>'momento') FROM jsonb_array_elements(timbres) t) AS timbres,
             round(atraso) AS minutos_atraso,round(salida_anticipada) AS minutos_salida_anticipada,
             round(exceso_almuerzo) AS exceso_almuerzo,
             CASE WHEN falta THEN 'Sí' ELSE 'No' END AS falta,
             CASE WHEN NOT (atraso>0 OR salida_anticipada>0 OR falta) THEN ''
                  WHEN (atraso>0 AND NOT justificado_atraso) OR (salida_anticipada>0 AND NOT justificado_salida)
                    OR (falta AND NOT justificado_falta) THEN 'No' ELSE 'Sí' END AS justificado
        FROM dias
    ), filtradas AS (
      SELECT * FROM salida
       WHERE p_justificado IS NULL
          OR (p_justificado='justificada' AND justificado='Sí')
          OR (p_justificado='sin_justificar' AND justificado='No')
    )
    SELECT jsonb_build_object(
      'total',(SELECT count(*) FROM filtradas),
      'filas',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM
        (SELECT * FROM filtradas ORDER BY fecha DESC,nombres
          LIMIT least(greatest(coalesce(p_limite,25),1),5000)
         OFFSET greatest(coalesce(p_desplazamiento,0),0)) x),'[]'::jsonb))
  );
END $$;

CREATE OR REPLACE FUNCTION privado.reporte_indicadores(
  p_desde date,p_hasta date,p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol()='funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta<p_desde OR p_hasta-p_desde>366 THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;
  RETURN (
    WITH a AS (
      SELECT empleado_id,count(*) FILTER (WHERE atraso>0) AS atrasos,
             round(coalesce(sum(atraso),0)) AS minutos_atraso,
             count(*) FILTER (WHERE falta) AS faltas,
             count(*) FILTER (WHERE salida_anticipada>0) AS salidas_anticipadas
        FROM privado.asistencia_dias(p_desde,p_hasta,p_empleado_id,p_departamento_id)
       GROUP BY empleado_id
    ), p AS (
      SELECT s.empleado_id,
             round(sum(CASE WHEN s.unidad='dias' THEN privado.dias_en_rango(s.rango,p_desde,p_hasta) ELSE 0 END),2) AS permisos_dias,
             round(sum(CASE WHEN s.unidad='horas' AND s.fecha_desde BETWEEN p_desde AND p_hasta THEN s.cantidad ELSE 0 END),2) AS permisos_horas
        FROM public.solicitudes s
       WHERE s.tipo IN ('permiso_personal','permiso_institucional') AND s.estado_v2='aprobada'
         AND NOT s.es_ejemplo AND public.sitap_visible(s.empleado_id)
         AND (p_departamento_id IS NULL OR s.departamento_id=p_departamento_id)
         AND (p_empleado_id IS NULL OR s.empleado_id=p_empleado_id)
         AND s.fecha_desde<=p_hasta AND s.fecha_hasta>=p_desde
       GROUP BY s.empleado_id
    ), v AS (
      SELECT s.empleado_id,round(sum(privado.dias_en_rango(s.rango,p_desde,p_hasta)),2) AS vacaciones_dias
        FROM public.solicitudes s
       WHERE s.tipo='vacaciones' AND s.estado_v2='aprobada' AND NOT s.es_ejemplo
         AND public.sitap_visible(s.empleado_id)
         AND (p_departamento_id IS NULL OR s.departamento_id=p_departamento_id)
         AND (p_empleado_id IS NULL OR s.empleado_id=p_empleado_id)
         AND s.fecha_desde<=p_hasta AND s.fecha_hasta>=p_desde
       GROUP BY s.empleado_id
    ), filas AS (
      SELECT e.codigo,e.nombres,dep.nombre AS departamento,
             CASE WHEN e.tipo_personal='administrativo' THEN to_jsonb(coalesce(a.atrasos,0)) ELSE to_jsonb('No aplica'::text) END AS atrasos,
             CASE WHEN e.tipo_personal='administrativo' THEN to_jsonb(coalesce(a.minutos_atraso,0)) ELSE to_jsonb('No aplica'::text) END AS minutos_atraso,
             CASE WHEN e.tipo_personal='administrativo' THEN to_jsonb(coalesce(a.faltas,0)) ELSE to_jsonb('No aplica'::text) END AS faltas,
             CASE WHEN e.tipo_personal='administrativo' THEN to_jsonb(coalesce(a.salidas_anticipadas,0)) ELSE to_jsonb('No aplica'::text) END AS salidas_anticipadas,
             coalesce(p.permisos_dias,0) AS permisos_dias,coalesce(p.permisos_horas,0) AS permisos_horas,
             coalesce(v.vacaciones_dias,0) AS vacaciones_dias
        FROM public.empleados e
        LEFT JOIN public.departamentos dep ON dep.id=e.departamento_id
        LEFT JOIN a ON a.empleado_id=e.id LEFT JOIN p ON p.empleado_id=e.id LEFT JOIN v ON v.empleado_id=e.id
       WHERE NOT e.es_ejemplo AND public.sitap_visible(e.id)
         AND e.fecha_ingreso<=p_hasta AND (e.fecha_baja IS NULL OR e.fecha_baja>p_desde)
         AND (p_departamento_id IS NULL OR e.departamento_id=p_departamento_id)
         AND (p_empleado_id IS NULL OR e.id=p_empleado_id)
    )
    SELECT jsonb_build_object(
      'total',(SELECT count(*) FROM filas),
      'filas',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM
        (SELECT * FROM filas ORDER BY codigo LIMIT least(greatest(coalesce(p_limite,25),1),5000)
          OFFSET greatest(coalesce(p_desplazamiento,0),0)) x),'[]'::jsonb))
  );
END $$;

CREATE OR REPLACE FUNCTION public.reporte_indicadores(
  p_desde date,p_hasta date,p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
  SELECT privado.reporte_indicadores(p_desde,p_hasta,p_departamento_id,p_empleado_id,p_limite,p_desplazamiento)
$$;

CREATE OR REPLACE FUNCTION privado.reporte_solicitudes(
  p_desde date DEFAULT NULL,p_hasta date DEFAULT NULL,p_departamento_id uuid DEFAULT NULL,
  p_empleado_id uuid DEFAULT NULL,p_estado text DEFAULT NULL,p_tipo text DEFAULT NULL,
  p_tipo_permiso_id uuid DEFAULT NULL,p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE filas jsonb; total bigint;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol()='funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_desde IS NOT NULL AND p_hasta IS NOT NULL
     AND (p_hasta<p_desde OR p_hasta-p_desde>366) THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  WITH base AS (
    SELECT s.id,s.numero,s.empleado_id,e.nombres,e.codigo,dep.nombre AS departamento,s.tipo,
           tp.nombre AS tipo_permiso,s.fecha_desde,s.fecha_hasta,
           to_char(s.fecha_desde,'DD/MM/YYYY')||coalesce(' '||to_char(s.hora_desde,'HH24:MI'),'') AS desde,
           to_char(s.fecha_hasta,'DD/MM/YYYY')||coalesce(' '||to_char(s.hora_hasta,'HH24:MI'),'') AS hasta,
           CASE WHEN s.tipo='justificacion' THEN ''
                ELSE replace(rtrim(rtrim(s.cantidad::numeric(10,2)::text,'0'),'.'),'.',',')
                     ||CASE WHEN s.unidad='horas' THEN CASE WHEN s.cantidad=1 THEN ' hora' ELSE ' horas' END
                             ELSE CASE WHEN s.cantidad=1 THEN ' día' ELSE ' días' END END END AS duracion,
           s.cantidad,s.unidad,s.estado_v2 AS estado,s.sin_jefe,s.es_ejemplo,s.created_at AS enviada_el,
           coalesce(pr.nombre,'') AS aprobo_primero,coalesce(fi.nombre,'') AS aprobo_final,
           (s.estado_v2='aprobada' AND s.fecha_hasta<(now() AT TIME ZONE 'America/Guayaquil')::date) AS ya_gozada
      FROM public.solicitudes s JOIN public.empleados e ON e.id=s.empleado_id
      LEFT JOIN public.departamentos dep ON dep.id=s.departamento_id
      LEFT JOIN public.tipos_permiso tp ON tp.id=s.tipo_permiso_id
      LEFT JOIN LATERAL (
        SELECT coalesce(a.nombres,'Cuenta del sistema') AS nombre
          FROM public.solicitud_pasos p LEFT JOIN public.empleados a ON a.usuario_id=p.decidido_por
         WHERE p.solicitud_id=s.id AND p.etapa='primera' AND p.decision='aprobada'
         ORDER BY p.decidido_en DESC LIMIT 1
      ) pr ON true
      LEFT JOIN LATERAL (
        SELECT coalesce(a.nombres,'Cuenta del sistema') AS nombre
          FROM public.solicitud_pasos p LEFT JOIN public.empleados a ON a.usuario_id=p.decidido_por
         WHERE p.solicitud_id=s.id AND p.etapa='final' AND p.decision='aprobada'
         ORDER BY p.decidido_en DESC LIMIT 1
      ) fi ON true
     WHERE public.sitap_visible(s.empleado_id) AND NOT s.es_ejemplo
       AND (p_departamento_id IS NULL OR s.departamento_id=p_departamento_id)
       AND (p_empleado_id IS NULL OR s.empleado_id=p_empleado_id)
       AND (p_estado IS NULL OR s.estado_v2=p_estado)
       AND (p_tipo IS NULL OR s.tipo=p_tipo)
       AND (p_tipo_permiso_id IS NULL OR s.tipo_permiso_id=p_tipo_permiso_id)
       AND (p_desde IS NULL OR s.fecha_hasta>=p_desde)
       AND (p_hasta IS NULL OR s.fecha_desde<=p_hasta)
  )
  SELECT count(*),coalesce((SELECT jsonb_agg(x) FROM
    (SELECT numero,codigo,nombres,departamento,tipo,tipo_permiso,desde,hasta,duracion,estado,aprobo_primero,aprobo_final
       FROM base ORDER BY enviada_el DESC
      LIMIT least(greatest(coalesce(p_limite,25),1),5000)
     OFFSET greatest(coalesce(p_desplazamiento,0),0)) x),'[]'::jsonb)
    INTO total,filas FROM base;
  RETURN jsonb_build_object('filas',filas,'total',total);
END $$;

CREATE OR REPLACE FUNCTION privado.reporte_novedades(
  p_desde date DEFAULT NULL,p_hasta date DEFAULT NULL,p_departamento_id uuid DEFAULT NULL,
  p_empleado_id uuid DEFAULT NULL,p_tipo_novedad_id uuid DEFAULT NULL,p_estado text DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE filas jsonb; total bigint;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol()='funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_desde IS NOT NULL AND p_hasta IS NOT NULL
     AND (p_hasta<p_desde OR p_hasta-p_desde>366) THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  WITH base AS (
    SELECT e.nombres,e.codigo,dep.nombre AS departamento,q.fecha,q.fecha_desde,q.fecha_hasta,
           coalesce(t.nombre,q.tipo) AS tipo,q.estado,q.minutos,q.justificada,
           CASE WHEN public.sitap_th() THEN q.descripcion END AS descripcion
      FROM public.novedades q JOIN public.empleados e ON e.id=q.empleado_id
      LEFT JOIN public.departamentos dep ON dep.id=e.departamento_id
      LEFT JOIN public.tipos_novedad t ON t.id=q.tipo_novedad_id
     WHERE public.sitap_visible(q.empleado_id) AND NOT q.es_ejemplo
       AND (p_departamento_id IS NULL OR e.departamento_id=p_departamento_id)
       AND (p_empleado_id IS NULL OR q.empleado_id=p_empleado_id)
       AND (p_tipo_novedad_id IS NULL OR q.tipo_novedad_id=p_tipo_novedad_id)
       AND (p_estado IS NULL OR q.estado=p_estado)
       AND (p_desde IS NULL OR coalesce(q.fecha_hasta,q.fecha_desde,q.fecha)>=p_desde)
       AND (p_hasta IS NULL OR coalesce(q.fecha_desde,q.fecha)<=p_hasta)
  )
  SELECT count(*),coalesce((SELECT jsonb_agg(x) FROM
    (SELECT nombres,codigo,departamento,fecha,fecha_desde,fecha_hasta,tipo,estado,minutos,justificada,descripcion
       FROM base ORDER BY fecha DESC,nombres
      LIMIT least(greatest(coalesce(p_limite,25),1),5000)
     OFFSET greatest(coalesce(p_desplazamiento,0),0)) x),'[]'::jsonb)
    INTO total,filas FROM base;
  RETURN jsonb_build_object('filas',filas,'total',total);
END $$;

-- El resumen del tablero admite el mismo filtro individual que los listados.
CREATE OR REPLACE FUNCTION privado.reporte_general(
  p_desde date,p_hasta date,p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE
  hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_th boolean;
  r_asistencia jsonb;
  r_solicitudes jsonb;
  r_saldos jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol()='funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta<p_desde OR p_hasta-p_desde>366 THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  v_th:=public.sitap_th();
  WITH a AS MATERIALIZED (
    SELECT d.*,jsonb_path_exists(d.timbres,'$[*] ? (@.tipo == "entrada")') AS con_entrada
      FROM privado.asistencia_dias(p_desde,p_hasta,p_empleado_id,p_departamento_id) d
  )
  SELECT jsonb_build_object(
    'resumen',(SELECT jsonb_build_object(
      'personas_evaluadas',count(DISTINCT empleado_id),'dias_con_entrada',count(*) FILTER(WHERE con_entrada),
      'dias_a_tiempo',count(*) FILTER(WHERE con_entrada AND atraso=0),'atrasos',count(*) FILTER(WHERE atraso>0),
      'minutos_atraso',round(coalesce(sum(atraso),0)),
      'atrasos_sin_justificar',count(*) FILTER(WHERE atraso>0 AND NOT justificado_atraso),
      'personas_con_atraso',count(DISTINCT empleado_id) FILTER(WHERE atraso>0),
      'faltas',count(*) FILTER(WHERE falta),'faltas_sin_justificar',count(*) FILTER(WHERE falta AND NOT justificado_falta),
      'personas_con_falta',count(DISTINCT empleado_id) FILTER(WHERE falta),
      'salidas_anticipadas',count(*) FILTER(WHERE salida_anticipada>0),
      'excesos_almuerzo',count(*) FILTER(WHERE exceso_almuerzo>0),
      'dias_con_permiso',count(*) FILTER(WHERE cobertura)) FROM a),
    'por_departamento',coalesce((SELECT jsonb_agg(x ORDER BY x->>'departamento') FROM (
      SELECT jsonb_build_object('departamento',coalesce(dep.nombre,'Sin departamento'),
        'dias_con_entrada',count(*) FILTER(WHERE a.con_entrada),
        'dias_a_tiempo',count(*) FILTER(WHERE a.con_entrada AND a.atraso=0),
        'atrasos',count(*) FILTER(WHERE a.atraso>0),'faltas',count(*) FILTER(WHERE a.falta),
        'salidas_anticipadas',count(*) FILTER(WHERE a.salida_anticipada>0)) AS x
        FROM a LEFT JOIN public.departamentos dep ON dep.id=a.departamento_id GROUP BY dep.nombre) q),'[]'::jsonb),
    'por_mes',coalesce((SELECT jsonb_agg(jsonb_build_object('mes',to_char(m.mes,'YYYY-MM'),
      'atrasos',coalesce(x.atrasos,0),'faltas',coalesce(x.faltas,0),
      'salidas_anticipadas',coalesce(x.salidas,0)) ORDER BY m.mes)
      FROM generate_series(date_trunc('month',p_desde),date_trunc('month',p_hasta),interval '1 month') m(mes)
      LEFT JOIN (SELECT date_trunc('month',a.fecha) AS mes,count(*) FILTER(WHERE a.atraso>0) AS atrasos,
        count(*) FILTER(WHERE a.falta) AS faltas,count(*) FILTER(WHERE a.salida_anticipada>0) AS salidas
        FROM a GROUP BY 1) x ON x.mes=m.mes),'[]'::jsonb),
    'top_atrasos',coalesce((SELECT jsonb_agg(x ORDER BY (x->>'atrasos')::int DESC,(x->>'minutos')::numeric DESC) FROM (
      SELECT jsonb_build_object('codigo',a.codigo,'nombres',a.nombres,'atrasos',count(*),'minutos',round(sum(a.atraso))) AS x
        FROM a WHERE a.atraso>0 GROUP BY a.codigo,a.nombres ORDER BY count(*) DESC,sum(a.atraso) DESC LIMIT 10) q),'[]'::jsonb))
    INTO r_asistencia;
  WITH s AS MATERIALIZED (
    SELECT q.*,CASE q.tipo WHEN 'vacaciones' THEN 'Vacaciones'
      WHEN 'justificacion' THEN 'Justificación de atraso o falta' ELSE coalesce(tp.nombre,'Permiso') END AS nombre_categoria,
      CASE WHEN q.unidad='horas' THEN 0 ELSE privado.dias_en_rango(q.rango,p_desde,p_hasta) END AS dias_periodo
      FROM public.solicitudes q LEFT JOIN public.tipos_permiso tp ON tp.id=q.tipo_permiso_id
     WHERE NOT q.es_ejemplo AND public.sitap_visible(q.empleado_id)
       AND (p_departamento_id IS NULL OR q.departamento_id=p_departamento_id)
       AND (p_empleado_id IS NULL OR q.empleado_id=p_empleado_id)
       AND q.fecha_desde<=p_hasta AND q.fecha_hasta>=p_desde
  )
  SELECT jsonb_build_object(
    'solicitudes_por_tipo',coalesce((SELECT jsonb_agg(x ORDER BY (x->>'solicitudes')::int DESC,x->>'categoria') FROM (
      SELECT jsonb_build_object('categoria',s.nombre_categoria,'tipo',min(s.tipo),'solicitudes',count(*),
        'personas',count(DISTINCT s.empleado_id),'aprobadas',count(*) FILTER(WHERE s.estado_v2='aprobada'),
        'en_tramite',count(*) FILTER(WHERE s.estado_v2 IN ('pendiente','aprobada_jefe')),
        'rechazadas',count(*) FILTER(WHERE s.estado_v2='rechazada'),
        'dias',round(coalesce(sum(s.dias_periodo) FILTER(WHERE s.estado_v2='aprobada'),0),2),
        'horas',round(coalesce(sum(s.cantidad) FILTER(WHERE s.estado_v2='aprobada' AND s.unidad='horas'),0),2)) AS x
        FROM s WHERE s.estado_v2<>'anulada' GROUP BY s.nombre_categoria) q),'[]'::jsonb),
    'solicitudes_por_estado',(SELECT jsonb_build_object(
      'en_tramite',count(*) FILTER(WHERE estado_v2 IN ('pendiente','aprobada_jefe')),
      'aprobadas',count(*) FILTER(WHERE estado_v2='aprobada'),'rechazadas',count(*) FILTER(WHERE estado_v2='rechazada'),
      'anuladas',count(*) FILTER(WHERE estado_v2='anulada')) FROM s),
    'vacaciones',(SELECT jsonb_build_object(
      'personas_pidieron',count(DISTINCT empleado_id) FILTER(WHERE estado_v2 NOT IN ('rechazada','anulada')),
      'personas_tomaron',count(DISTINCT empleado_id) FILTER(WHERE estado_v2='aprobada' AND fecha_desde<=least(p_hasta,hoy)),
      'dias_tomados',round(coalesce(sum(privado.dias_en_rango(rango,p_desde,least(p_hasta,hoy))) FILTER(WHERE estado_v2='aprobada'),0),2),
      'dias_programados',round(coalesce(sum(privado.dias_en_rango(rango,greatest(p_desde,hoy+1),p_hasta)) FILTER(WHERE estado_v2='aprobada'),0),2),
      'en_tramite',count(*) FILTER(WHERE estado_v2 IN ('pendiente','aprobada_jefe'))) FROM s WHERE tipo='vacaciones'))
    INTO r_solicitudes;
  IF v_th THEN
    WITH sal AS (
      SELECT e.codigo,e.nombres,dep.nombre AS departamento,privado.saldo_vacaciones(e.id) AS j
        FROM public.empleados e LEFT JOIN public.departamentos dep ON dep.id=e.departamento_id
       WHERE e.activo AND NOT e.es_ejemplo AND public.sitap_visible(e.id)
         AND (p_departamento_id IS NULL OR e.departamento_id=p_departamento_id)
         AND (p_empleado_id IS NULL OR e.id=p_empleado_id)
    )
    SELECT jsonb_build_object('resumen',jsonb_build_object(
      'personas',count(*),'dias_total',round(coalesce(sum((j->>'saldo')::numeric),0),2),
      'promedio',round(coalesce(avg((j->>'saldo')::numeric),0),2),
      'en_maximo',count(*) FILTER(WHERE (j->>'en_maximo')::boolean),
      'sin_dias',count(*) FILTER(WHERE coalesce((j->>'saldo')::numeric,0)<=0)),
      'filas',coalesce(jsonb_agg(jsonb_build_object('codigo',codigo,'nombres',nombres,'departamento',departamento,
        'ganados',round(coalesce((j->>'ganados')::numeric,0),2),'tomados',round(coalesce((j->>'tomados')::numeric,0),2),
        'saldo',round(coalesce((j->>'saldo')::numeric,0),2),'disponible',round(coalesce((j->>'disponible')::numeric,0),2)
        ) ORDER BY nombres),'[]'::jsonb)) INTO r_saldos FROM sal;
  END IF;
  RETURN jsonb_build_object(
    'personal_activo',(SELECT count(*) FROM public.empleados e WHERE e.activo AND NOT e.es_ejemplo
      AND public.sitap_visible(e.id) AND (p_departamento_id IS NULL OR e.departamento_id=p_departamento_id)
      AND (p_empleado_id IS NULL OR e.id=p_empleado_id)),
    'asistencia',r_asistencia,'saldos',r_saldos)||r_solicitudes;
END $$;

CREATE OR REPLACE FUNCTION public.reporte_nomina(
  p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL,p_estado text DEFAULT NULL,
  p_tipo_personal text DEFAULT NULL,p_cargo text DEFAULT NULL,p_regimen_id uuid DEFAULT NULL,
  p_horario_id uuid DEFAULT NULL,p_ingreso_desde date DEFAULT NULL,p_ingreso_hasta date DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
  SELECT privado.reporte_nomina(p_departamento_id,p_empleado_id,p_estado,p_tipo_personal,p_cargo,
    p_regimen_id,p_horario_id,p_ingreso_desde,p_ingreso_hasta,p_limite,p_desplazamiento)
$$;

CREATE OR REPLACE FUNCTION public.reporte_asistencia(
  p_desde date,p_hasta date,p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL,
  p_solo_novedades boolean DEFAULT false,p_justificado text DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
  SELECT privado.reporte_asistencia(p_desde,p_hasta,p_departamento_id,p_empleado_id,p_solo_novedades,
    p_justificado,p_limite,p_desplazamiento)
$$;

CREATE OR REPLACE FUNCTION public.reporte_solicitudes(
  p_desde date DEFAULT NULL,p_hasta date DEFAULT NULL,p_departamento_id uuid DEFAULT NULL,
  p_empleado_id uuid DEFAULT NULL,p_estado text DEFAULT NULL,p_tipo text DEFAULT NULL,
  p_tipo_permiso_id uuid DEFAULT NULL,p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
  SELECT privado.reporte_solicitudes(p_desde,p_hasta,p_departamento_id,p_empleado_id,p_estado,p_tipo,
    p_tipo_permiso_id,p_limite,p_desplazamiento)
$$;

CREATE OR REPLACE FUNCTION public.reporte_novedades(
  p_desde date DEFAULT NULL,p_hasta date DEFAULT NULL,p_departamento_id uuid DEFAULT NULL,
  p_empleado_id uuid DEFAULT NULL,p_tipo_novedad_id uuid DEFAULT NULL,p_estado text DEFAULT NULL,
  p_limite integer DEFAULT 25,p_desplazamiento integer DEFAULT 0
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
  SELECT privado.reporte_novedades(p_desde,p_hasta,p_departamento_id,p_empleado_id,p_tipo_novedad_id,
    p_estado,p_limite,p_desplazamiento)
$$;

CREATE OR REPLACE FUNCTION public.reporte_general(
  p_desde date,p_hasta date,p_departamento_id uuid DEFAULT NULL,p_empleado_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
  SELECT privado.reporte_general(p_desde,p_hasta,p_departamento_id,p_empleado_id)
$$;

REVOKE ALL ON FUNCTION privado.reporte_nomina(uuid,uuid,text,text,text,uuid,uuid,date,date,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION privado.reporte_nomina(uuid,uuid,text,text,text,uuid,uuid,date,date,integer,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.reporte_nomina(uuid,uuid,text,text,text,uuid,uuid,date,date,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reporte_nomina(uuid,uuid,text,text,text,uuid,uuid,date,date,integer,integer) TO authenticated;
REVOKE ALL ON FUNCTION privado.reporte_asistencia(date,date,uuid,uuid,boolean,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION privado.reporte_asistencia(date,date,uuid,uuid,boolean,text,integer,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.reporte_asistencia(date,date,uuid,uuid,boolean,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reporte_asistencia(date,date,uuid,uuid,boolean,text,integer,integer) TO authenticated;
REVOKE ALL ON FUNCTION privado.reporte_indicadores(date,date,uuid,uuid,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION privado.reporte_indicadores(date,date,uuid,uuid,integer,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.reporte_indicadores(date,date,uuid,uuid,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reporte_indicadores(date,date,uuid,uuid,integer,integer) TO authenticated;
REVOKE ALL ON FUNCTION privado.reporte_solicitudes(date,date,uuid,uuid,text,text,uuid,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION privado.reporte_solicitudes(date,date,uuid,uuid,text,text,uuid,integer,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.reporte_solicitudes(date,date,uuid,uuid,text,text,uuid,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reporte_solicitudes(date,date,uuid,uuid,text,text,uuid,integer,integer) TO authenticated;
REVOKE ALL ON FUNCTION privado.reporte_novedades(date,date,uuid,uuid,uuid,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION privado.reporte_novedades(date,date,uuid,uuid,uuid,text,integer,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.reporte_novedades(date,date,uuid,uuid,uuid,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reporte_novedades(date,date,uuid,uuid,uuid,text,integer,integer) TO authenticated;
REVOKE ALL ON FUNCTION privado.reporte_general(date,date,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION privado.reporte_general(date,date,uuid,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.reporte_general(date,date,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reporte_general(date,date,uuid,uuid) TO authenticated;
