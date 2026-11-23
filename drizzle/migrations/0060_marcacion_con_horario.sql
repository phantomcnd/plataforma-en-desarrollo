-- 0060 Marcar asistencia con el horario: sin tolerancia y sin marcar antes de la hora (decisión del dueño, 23/11/2026).
-- Antes: «Registrar ingreso/salida» aceptaba cualquier hora y la tarjeta mostraba un visto verde aunque la persona llegara tarde.
-- Ahora (personal administrativo con horario completo, en un día de trabajo; decisiones del dueño confirmadas el 23/11/2026):
--   - Ingreso 08:00 · salida al almuerzo 13:00 · regreso 14:00 · salida 17:00, sin tolerancia: desde 08:01 ya es atraso.
--   - Puede marcar el ingreso y el regreso tarde, pero queda como ATRASO (en rojo, con los minutos); no hay visto verde.
--   - El ingreso tampoco se acepta antes del margen («holgura_turno_horas», 2 h): el cálculo de asistencia no ve marcas
--     anteriores y la tarjeta diría «a tiempo» mientras el reporte diría «falta».
--   - No puede marcar la salida al almuerzo antes de su hora ni la salida antes del fin de la jornada (ANTES_DE_HORA, con la hora).
--     Si tiene un permiso o vacación aprobada que cubre el resto de la jornada, sí puede marcar la salida antes.
--   - Operativos y quienes no tienen horario completo marcan como hasta ahora (sin cálculo de atrasos; decisión del 21/11/2026).
-- Cambio (idempotente; no borra nada; no toca `auth`; no quita columnas ni restricciones):
--   1. horarios.hora_almuerzo (time, opcional): a qué hora se sale a almorzar. El regreso es esa hora + almuerzo_min.
--   2. privado.guardar_catalogo (misma firma): acepta hora_almuerzo y exige que el almuerzo quede dentro de la jornada
--      (ALMUERZO_FUERA_DE_JORNADA); al completar un horario «por revisar», rige desde ese día (vigente_desde = hoy).
--   3. privado.asistencia_dias (misma firma), ÚNICA fuente de cálculo: sin tolerancia (tolerancia_min ya no se usa); minutos
--      enteros; exceso de almuerzo = lo que pase de almuerzo_min o, si el horario tiene hora_almuerzo, lo que pase de la hora de
--      regreso (lo mayor); no cuenta días antes de que el horario rija (vigente_desde), para que el primer día no salgan faltas
--      de días en que nadie marcaba.
--   4. privado.jornada_hoy(): las cuatro horas de hoy de una persona (o nada si hoy no aplica).
--   5. privado.marcaciones_hoy() y privado.marcar_timbre() (mismas firmas): cada marca trae su hora programada, los minutos y
--      su estado (a_tiempo / tarde / temprano / registrada); `desde` dice a qué hora se habilita la que toca.
--   6. Dato: el horario «Administrativo 08:00-17:00» (hoy «por revisar») se completa con lunes a viernes, almuerzo 13:00 de
--      60 minutos, y rige desde hoy. Solo se llenan los datos vacíos y solo si sigue «por revisar» con 08:00 y 17:00.
-- Reversa: restaurar guardar_catalogo (0042), asistencia_dias (0049), marcaciones_hoy y marcar_timbre (0053); la columna puede
-- quedar sin usar y el horario volver a «por revisar» desde Ajustes.

ALTER TABLE public.horarios ADD COLUMN IF NOT EXISTS hora_almuerzo time;

-- ---------------------------------------------------------------- 2. Guardar un catálogo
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
    WHEN 'departamentos' THEN ARRAY['nombre', 'jefe_id', 'activo']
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
  IF p_catalogo = 'departamentos' AND nullif(p_datos ->> 'jefe_id', '') IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.empleados e JOIN public.user_roles r ON r.user_id = e.usuario_id
        WHERE e.id = (p_datos ->> 'jefe_id')::uuid AND e.activo AND r.role = 'jefe') THEN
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

-- ---------------------------------------------------------------- 3. Cálculo de asistencia (única fuente)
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
  -- Cuánto antes y después del turno se buscan timbres (parámetro de Ajustes; 2 horas si no está configurado).
  holgura := make_interval(secs => (3600 * coalesce((SELECT valor FROM public.parametros WHERE clave = 'holgura_turno_horas'), 2))::double precision);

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
    -- Los timbres válidos alrededor del turno (en minutos enteros: 08:00:40 cuenta como 08:00).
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

REVOKE ALL ON FUNCTION privado.asistencia_dias(date, date, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- 4. Las cuatro horas de hoy de una persona
-- Solo para administrativos con horario semanal completo que ya rige, en un día de trabajo que no es feriado.
CREATE OR REPLACE FUNCTION privado.jornada_hoy(p_eid uuid)
 RETURNS TABLE(entrada timestamptz, almuerzo timestamptz, regreso timestamptz, salida timestamptz)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH hoy AS (SELECT (now() AT TIME ZONE 'America/Guayaquil')::date AS d)
  SELECT (hoy.d + h.hora_entrada) AT TIME ZONE 'America/Guayaquil',
         (hoy.d + h.hora_almuerzo) AT TIME ZONE 'America/Guayaquil',
         (hoy.d + h.hora_almuerzo + make_interval(mins => coalesce(h.almuerzo_min, 0))) AT TIME ZONE 'America/Guayaquil',
         (hoy.d + h.hora_salida) AT TIME ZONE 'America/Guayaquil'
    FROM hoy, public.empleados e
    JOIN public.horarios h ON h.id = e.horario_id
   WHERE e.id = p_eid AND e.tipo_personal = 'administrativo' AND NOT e.es_ejemplo
     AND NOT h.requiere_revision AND h.clase = 'semanal' AND h.dias_semana IS NOT NULL
     AND h.hora_entrada IS NOT NULL AND h.hora_salida IS NOT NULL AND h.hora_salida > h.hora_entrada
     AND coalesce(h.vigente_desde, e.fecha_ingreso) <= hoy.d AND e.fecha_ingreso <= hoy.d
     AND extract(isodow FROM hoy.d)::int = ANY (h.dias_semana)
     AND NOT EXISTS (SELECT 1 FROM public.feriados f WHERE f.fecha = hoy.d AND f.activo)
$function$;

REVOKE ALL ON FUNCTION privado.jornada_hoy(uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- 5. Marcas de hoy y marcar
CREATE OR REPLACE FUNCTION privado.marcaciones_hoy()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_eid uuid;
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  j record;
  v_atraso numeric;
  v_exceso numeric;
  v_anticipada numeric;
  v_marcas jsonb;
  v_siguiente text;
  v_desde timestamptz;
  v_holgura interval := make_interval(secs => (3600 * coalesce((SELECT valor FROM public.parametros WHERE clave = 'holgura_turno_horas'), 2))::double precision);
BEGIN
  PERFORM public.sitap_exigir();
  v_eid := public.sitap_ficha();
  IF v_eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;

  SELECT * INTO j FROM privado.jornada_hoy(v_eid);
  -- Los minutos salen del cálculo de asistencia (única fuente); sin jornada no se evalúa.
  IF j.entrada IS NOT NULL THEN
    SELECT x.atraso, x.exceso_almuerzo, x.salida_anticipada INTO v_atraso, v_exceso, v_anticipada FROM privado.asistencia_dias(v_hoy, v_hoy, v_eid, NULL) x LIMIT 1;
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
           'tipo', t.tipo, 'hora', to_char(m.momento AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
           'programada', to_char(t.programada AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
           'minutos', CASE WHEN m.momento IS NULL OR j.entrada IS NULL THEN NULL ELSE round(t.minutos) END,
           'estado', CASE WHEN m.momento IS NULL THEN NULL
                          WHEN j.entrada IS NULL THEN 'registrada'
                          WHEN t.minutos > 0 AND t.tipo IN ('entrada', 'regreso_almuerzo') THEN 'tarde'
                          WHEN t.minutos > 0 THEN 'temprano'
                          ELSE 'a_tiempo' END) ORDER BY t.orden)
    INTO v_marcas
    FROM (VALUES ('entrada', 1, j.entrada, v_atraso),
                 ('salida_almuerzo', 2, j.almuerzo, NULL::numeric),
                 ('regreso_almuerzo', 3, j.regreso, v_exceso),
                 ('salida', 4, j.salida, v_anticipada)) AS t0(tipo, orden, programada, calculado)
    LEFT JOIN LATERAL (
      SELECT min(ti.momento) AS momento FROM public.timbres ti
       WHERE ti.empleado_id = v_eid AND ti.fecha = v_hoy AND ti.tipo = t0.tipo AND NOT ti.anulado
    ) m ON true
    CROSS JOIN LATERAL (
      SELECT t0.tipo, t0.orden, t0.programada,
             -- La salida al almuerzo no tiene atraso: solo se mide si fue antes de la hora (marcada por Talento Humano o importada).
             CASE WHEN t0.tipo = 'salida_almuerzo'
                  THEN CASE WHEN t0.programada IS NULL OR m.momento IS NULL THEN 0
                            ELSE greatest(0, extract(epoch FROM t0.programada - date_trunc('minute', m.momento)) / 60) END
                  ELSE coalesce(t0.calculado, 0) END AS minutos
    ) t;

  SELECT x ->> 'tipo' INTO v_siguiente
    FROM jsonb_array_elements(v_marcas) WITH ORDINALITY AS z(x, n)
   WHERE x ->> 'hora' IS NULL
   ORDER BY n
   LIMIT 1;

  -- Antes de su hora no se puede salir a almorzar ni terminar la jornada (salvo un permiso aprobado que cubra el resto del día),
  -- y el ingreso no se acepta antes del margen de la jornada (el mismo con que el cálculo de asistencia busca las marcas).
  v_desde := CASE v_siguiente WHEN 'entrada' THEN j.entrada - v_holgura WHEN 'salida_almuerzo' THEN j.almuerzo
                              WHEN 'salida' THEN j.salida END;
  IF v_desde IS NOT NULL AND (v_desde <= now()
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

CREATE OR REPLACE FUNCTION privado.marcar_timbre()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_eid uuid;
  v_ahora timestamptz := now();
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_estado jsonb;
  v_tipo text;
BEGIN
  PERFORM public.sitap_exigir();
  v_eid := public.sitap_ficha();
  IF v_eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;

  -- Se bloquea la ficha para que dos pedidos a la vez no registren la misma marca.
  PERFORM 1 FROM public.empleados e WHERE e.id = v_eid AND e.activo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CUENTA_INACTIVA'; END IF;

  v_estado := privado.marcaciones_hoy();
  v_tipo := v_estado ->> 'siguiente';
  IF v_tipo IS NULL THEN RAISE EXCEPTION 'JORNADA_COMPLETA'; END IF;
  IF v_estado ->> 'desde' IS NOT NULL THEN
    RAISE EXCEPTION 'ANTES_DE_HORA' USING DETAIL = jsonb_build_object('hora', v_estado ->> 'desde')::text;
  END IF;

  IF EXISTS (SELECT 1 FROM public.timbres ti
              WHERE ti.empleado_id = v_eid AND NOT ti.anulado AND ti.momento > v_ahora - interval '1 minute') THEN
    RAISE EXCEPTION 'MARCACION_REPETIDA';
  END IF;

  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', 'Marcado por la propia persona en el sistema', true);
  INSERT INTO public.timbres(empleado_id, momento, fecha, tipo, origen, motivo, es_ejemplo)
  SELECT e.id, v_ahora, v_hoy, v_tipo, 'manual', 'Marcado por la propia persona en el sistema', e.es_ejemplo
    FROM public.empleados e WHERE e.id = v_eid;

  RETURN jsonb_build_object('tipo', v_tipo) || privado.marcaciones_hoy();
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'MARCACION_REPETIDA';
END $function$;

-- ---------------------------------------------------------------- 6. Dato: horario administrativo completo
SELECT set_config('sitap.rpc', '1', true),
       set_config('sitap.motivo', 'Horario administrativo: 08:00, almuerzo 13:00 a 14:00, 17:00 (decisión del dueño, 23/11/2026)', true);
UPDATE public.horarios
   SET dias_semana = coalesce(dias_semana, ARRAY[1, 2, 3, 4, 5]),
       hora_almuerzo = coalesce(hora_almuerzo, time '13:00'),
       almuerzo_min = coalesce(almuerzo_min, 60),
       almuerzo = true,
       requiere_revision = false,
       vigente_desde = (now() AT TIME ZONE 'America/Guayaquil')::date
 WHERE nombre = 'Administrativo 08:00-17:00' AND clase = 'semanal' AND requiere_revision
   AND hora_entrada = time '08:00' AND hora_salida = time '17:00';
