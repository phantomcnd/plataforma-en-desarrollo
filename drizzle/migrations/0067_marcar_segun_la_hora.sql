-- 0067 Marcar asistencia según la hora, sin márgenes: cada marca vale en su tramo del día (decisión del dueño, 23/11/2026).
-- Qué pasaba: a las 20:19 la tarjeta dejó marcar el ingreso de las 08:00 y lo mostró «A tiempo» con visto verde. El atraso salía del cálculo de
-- asistencia, que solo leía marcas entre el inicio de la jornada menos un margen y su fin más ese margen («holgura_turno_horas», 2 h): una
-- marca fuera de esa ventana no se veía, el atraso daba 0 y el estado salía «a_tiempo». Pero las horas de timbre ya están definidas
-- (08:00 · 13:00 · 14:00 · 17:00) y el dueño dijo que NO existen márgenes de ninguna hora: se quita el margen de todo el sistema.
-- Ahora (personal administrativo con horario completo, en un día de trabajo; decisiones del dueño confirmadas el 23/11/2026):
--   - Cada marca vale en su tramo del día: el ingreso, hasta la salida al almuerzo (13:00); la salida al almuerzo, desde las 13:00 hasta el
--     regreso (14:00); el regreso, hasta la salida final (17:00); la salida final, desde las 17:00 hasta el fin del día. Sin hora de almuerzo
--     en el horario, el ingreso y el regreso valen hasta la salida final. El ingreso se puede marcar desde el inicio del día: nada de «desde
--     dos horas antes».
--   - Una marca que no se hizo en su tramo se salta: queda «sin_marca» y la tarjeta ofrece la que corresponde a la hora actual (a las 15:00
--     sin haber marcado nada, el regreso; de noche, solo la salida). Nunca se ofrece una marca anterior a una ya registrada.
--   - El atraso del ingreso y del regreso se calcula con la hora real de la marca contra la programada (minutos enteros, sin tolerancia):
--     una marca tarde nunca sale con visto verde, ni siquiera una puesta por Talento Humano a cualquier hora.
--   - El cálculo de asistencia (privado.asistencia_dias, única fuente) lee todas las marcas del día de trabajo, sin margen. En los turnos
--     rotativos, desde que empieza el turno hasta que termina. «No marcó la salida» solo sale cuando el día ya pasó.
--   - El parámetro «holgura_turno_horas» deja de usarse y de ofrecerse (guardar_catalogo ya no lo acepta); la fila queda en la base
--     porque no se borra nada.
--   - Operativos y quienes no tienen horario completo marcan como hasta ahora (sin evaluación).
-- Cambio (idempotente; no borra nada; no toca `auth`; no cambia ningún dato; no cambia permisos): reescribe completas privado.asistencia_dias,
-- privado.guardar_catalogo y privado.marcaciones_hoy (mismas firmas; las envolturas public.* no cambian). La respuesta de marcaciones_hoy suma
-- «vencida» en cada marca. privado.marcar_timbre no cambia: ya usa lo que dice marcaciones_hoy.
-- Reversa: volver a aplicar privado.asistencia_dias y privado.marcaciones_hoy de la 0060 y privado.guardar_catalogo de la 0063.

-- ---------------------------------------------------------------- 1. Cálculo de asistencia (única fuente), sin margen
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
BEGIN
  PERFORM public.sitap_exigir();
  IF p_desde IS NULL OR p_hasta IS NULL OR p_hasta < p_desde OR p_hasta - p_desde > 366 THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;
  RETURN QUERY
  WITH personas AS (
    -- Solo administrativos con un horario completo (los horarios «por revisar» no se calculan).
    SELECT e.id, e.codigo, e.nombres, e.departamento_id, e.fecha_ingreso, e.activo, e.fecha_baja,
           h.nombre AS horario, h.clase, h.dias_semana, h.hora_entrada, h.hora_salida, h.almuerzo_min, h.hora_almuerzo,
           h.horas_turno, h.horas_descanso, h.hora_inicio, h.fecha_inicio_ciclo, h.vigente_desde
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
    -- Cada día del periodo desde el ingreso (y desde que rige el horario), hasta el día anterior a la baja.
    SELECT p.*, g.d::date AS dia
      FROM personas p
     CROSS JOIN LATERAL generate_series(greatest(p_desde, p.fecha_ingreso, coalesce(p.vigente_desde, p.fecha_ingreso))::timestamp,
                                        p_hasta::timestamp, interval '1 day') AS g(d)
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
    -- Los timbres válidos del día, sin márgenes (en minutos enteros: 08:00:40 cuenta como 08:00). Horario semanal: todo el día de
    -- trabajo (hasta el fin de la jornada si ésta pasa de medianoche); turno rotativo: desde que empieza hasta que termina.
    SELECT t.*, m.ent, m.sal, m.als, m.alr, m.tim
      FROM turnos t
     CROSS JOIN LATERAL (
       SELECT date_trunc('minute', min(b.momento) FILTER (WHERE b.tipo = 'entrada')) AS ent,
              date_trunc('minute', max(b.momento) FILTER (WHERE b.tipo = 'salida')) AS sal,
              date_trunc('minute', min(b.momento) FILTER (WHERE b.tipo = 'salida_almuerzo')) AS als,
              date_trunc('minute', max(b.momento) FILTER (WHERE b.tipo = 'regreso_almuerzo')) AS alr,
              coalesce(jsonb_agg(jsonb_build_object('tipo', b.tipo, 'momento', b.momento) ORDER BY b.momento), '[]'::jsonb) AS tim
         FROM public.timbres b
        WHERE b.empleado_id = t.id AND NOT b.anulado
          AND b.momento >= (CASE WHEN t.clase = 'semanal' THEN t.dia::timestamp ELSE t.ini END) AT TIME ZONE 'America/Guayaquil'
          AND b.momento <  (CASE WHEN t.clase = 'semanal' THEN greatest(t.dia::timestamp + interval '1 day', t.fin) ELSE t.fin END) AT TIME ZONE 'America/Guayaquil') m
  )
  SELECT m.dia, m.id, m.codigo, m.nombres, m.departamento_id, m.horario, m.tim,
         k.atraso, k.salida_anticipada, k.exceso_almuerzo,
         k.atraso + k.salida_anticipada + k.exceso_almuerzo,
         (m.ent IS NULL AND NOT k.cubierta AND k.terminada),
         j.ja, j.js, j.jf,
         -- «No marcó la salida» solo cuando el día ya pasó (la salida se puede marcar hasta el final del día).
         (m.ent IS NOT NULL AND m.sal IS NULL
          AND CASE WHEN m.clase = 'semanal' THEN m.dia < (now() AT TIME ZONE 'America/Guayaquil')::date ELSE k.terminada END),
         k.cubierta
    FROM medidas m
   CROSS JOIN LATERAL (
     SELECT -- Atraso, sin tolerancia (decisión del dueño, 23/11/2026): minutos desde la hora de entrada.
            greatest(0, extract(epoch FROM m.ent - (m.ini AT TIME ZONE 'America/Guayaquil')) / 60)::numeric AS atraso,
            CASE WHEN m.sal IS NOT NULL
                 THEN greatest(0, extract(epoch FROM (m.fin AT TIME ZONE 'America/Guayaquil') - m.sal) / 60) ELSE 0 END AS salida_anticipada,
            -- Exceso de almuerzo: lo que dura de más o, si el horario dice a qué hora se sale, lo que se pasa de la hora de regreso.
            CASE WHEN m.clase = 'semanal' AND m.als IS NOT NULL AND m.alr IS NOT NULL
                 THEN greatest(0, extract(epoch FROM m.alr - m.als) / 60 - coalesce(m.almuerzo_min, 0),
                               CASE WHEN m.hora_almuerzo IS NOT NULL
                                    THEN extract(epoch FROM m.alr - ((m.dia + m.hora_almuerzo + make_interval(mins => coalesce(m.almuerzo_min, 0)))
                                                                     AT TIME ZONE 'America/Guayaquil')) / 60
                                    ELSE 0 END)
                 ELSE 0 END AS exceso_almuerzo,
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

-- ---------------------------------------------------------------- 2. Parámetros: sin el margen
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
                                   'margen_alerta_maximo_dias', 'dias_justificacion') THEN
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

-- ---------------------------------------------------------------- 3. Marcas de hoy
CREATE OR REPLACE FUNCTION privado.marcaciones_hoy()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_eid uuid;
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_ahora timestamptz := now();
  j record;
  v_atraso numeric;
  v_exceso numeric;
  v_anticipada numeric;
  v_ult int;
  v_marcas jsonb;
  v_siguiente text;
  v_desde timestamptz;
BEGIN
  PERFORM public.sitap_exigir();
  v_eid := public.sitap_ficha();
  IF v_eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;

  SELECT * INTO j FROM privado.jornada_hoy(v_eid);
  -- Los minutos salen del cálculo de asistencia (única fuente); sin jornada no se evalúa.
  IF j.entrada IS NOT NULL THEN
    SELECT x.atraso, x.exceso_almuerzo, x.salida_anticipada INTO v_atraso, v_exceso, v_anticipada FROM privado.asistencia_dias(v_hoy, v_hoy, v_eid, NULL) x LIMIT 1;
  END IF;

  -- La última marca ya registrada hoy (1 ingreso, 2 salida al almuerzo, 3 regreso, 4 salida): lo anterior ya no se ofrece.
  SELECT coalesce(max(CASE ti.tipo WHEN 'entrada' THEN 1 WHEN 'salida_almuerzo' THEN 2 WHEN 'regreso_almuerzo' THEN 3 WHEN 'salida' THEN 4 END), 0)
    INTO v_ult
    FROM public.timbres ti
   WHERE ti.empleado_id = v_eid AND ti.fecha = v_hoy AND NOT ti.anulado;

  SELECT jsonb_agg(jsonb_build_object(
           'tipo', t.tipo, 'orden', t.orden, 'hora', to_char(m.momento AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
           'programada', to_char(t.programada AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
           'minutos', CASE WHEN m.momento IS NULL OR j.entrada IS NULL THEN NULL ELSE round(t.minutos) END,
           'vencida', t.vencida,
           'estado', CASE WHEN m.momento IS NULL THEN CASE WHEN t.vencida THEN 'sin_marca' END
                          WHEN j.entrada IS NULL THEN 'registrada'
                          WHEN t.minutos > 0 AND t.tipo IN ('entrada', 'regreso_almuerzo') THEN 'tarde'
                          WHEN t.minutos > 0 THEN 'temprano'
                          ELSE 'a_tiempo' END) ORDER BY t.orden)
    INTO v_marcas
    FROM (VALUES ('entrada', 1, j.entrada, v_atraso, coalesce(j.almuerzo, j.salida)),
                 ('salida_almuerzo', 2, j.almuerzo, NULL::numeric, coalesce(j.regreso, j.salida)),
                 ('regreso_almuerzo', 3, j.regreso, v_exceso, j.salida),
                 ('salida', 4, j.salida, v_anticipada, ((v_hoy + 1)::timestamp AT TIME ZONE 'America/Guayaquil'))) AS t0(tipo, orden, programada, calculado, hasta)
    LEFT JOIN LATERAL (
      SELECT min(ti.momento) AS momento FROM public.timbres ti
       WHERE ti.empleado_id = v_eid AND ti.fecha = v_hoy AND ti.tipo = t0.tipo AND NOT ti.anulado
    ) m ON true
    CROSS JOIN LATERAL (
      SELECT t0.tipo, t0.orden, t0.programada,
             -- Sin marca: vencida si ya pasó su plazo o si ya hay una marca posterior (solo con jornada del día).
             (j.entrada IS NOT NULL AND m.momento IS NULL AND (t0.orden < v_ult OR v_ahora >= t0.hasta)) AS vencida,
             CASE WHEN m.momento IS NULL OR t0.programada IS NULL THEN coalesce(t0.calculado, 0)
                  -- La salida al almuerzo no tiene atraso: solo se mide si fue antes de la hora (marcada por Talento Humano o importada).
                  WHEN t0.tipo = 'salida_almuerzo'
                  THEN greatest(0, extract(epoch FROM t0.programada - date_trunc('minute', m.momento)) / 60)
                  -- Ingreso y regreso: la hora real de la marca contra la programada (no depende de la ventana del cálculo).
                  WHEN t0.tipo IN ('entrada', 'regreso_almuerzo')
                  THEN greatest(coalesce(t0.calculado, 0), extract(epoch FROM date_trunc('minute', m.momento) - t0.programada) / 60)
                  ELSE coalesce(t0.calculado, 0) END AS minutos
    ) t;

  -- La que toca: la primera sin marca, posterior a la última registrada y cuyo plazo no pasó.
  SELECT x ->> 'tipo' INTO v_siguiente
    FROM jsonb_array_elements(v_marcas) WITH ORDINALITY AS z(x, n)
   WHERE x ->> 'hora' IS NULL AND (x ->> 'orden')::int > v_ult AND NOT (x ->> 'vencida')::boolean
   ORDER BY n
   LIMIT 1;
  -- Antes de su hora no se puede salir a almorzar ni terminar la jornada (salvo un permiso aprobado que cubra el resto del día).
  -- El ingreso y el regreso no tienen hora de inicio: se pueden marcar en cualquier momento de su tramo.
  v_desde := CASE v_siguiente WHEN 'salida_almuerzo' THEN j.almuerzo WHEN 'salida' THEN j.salida END;
  IF v_desde IS NOT NULL AND (v_desde <= v_ahora
     OR (v_siguiente = 'salida' AND EXISTS (
           SELECT 1 FROM public.solicitudes s
            WHERE s.empleado_id = v_eid AND s.estado_v2 = 'aprobada' AND s.tipo <> 'justificacion'
              AND s.rango @> tsrange((now() AT TIME ZONE 'America/Guayaquil')::timestamp,
                                     (j.salida AT TIME ZONE 'America/Guayaquil')::timestamp, '[)')))) THEN
    v_desde := NULL;
  END IF;

  RETURN jsonb_build_object('marcas', v_marcas, 'siguiente', v_siguiente, 'con_horario', j.entrada IS NOT NULL,
                            'desde', to_char(v_desde AT TIME ZONE 'America/Guayaquil', 'HH24:MI'));
END $function$;
