-- 0072 Timbres solo dentro del horario programado (decisión del dueño, 24/11/2026).
-- Antes, una salida al almuerzo podía habilitarse si el horario no tenía hora de almuerzo; y las marcas
-- de ingreso/regreso podían registrarse antes de su hora programada. La tarjeta también mostraba el reloj
-- del dispositivo, que puede diferir del que usa el servidor para guardar el timbre.
-- Ahora:
--   - En horarios administrativos semanales completos, cada marca se habilita desde su hora programada.
--   - Si hoy no es un día laborable del horario, no se permite registrar desde la tarjeta.
--   - Sin hora/duración de almuerzo válida, se bloquean la salida al almuerzo y el regreso con un mensaje claro.
--   - Horarios semanales incompletos, aún no vigentes o que cruzan medianoche se bloquean explícitamente; no caen al flujo sin horario.
--   - El RPC vuelve a comprobar estas reglas bajo bloqueo de la ficha antes de insertar el timbre.
--   - Un bloqueo de escritura serializa este RPC con Talento Humano e importaciones de timbres.
--   - marcaciones_hoy devuelve la hora del servidor y las marcas tempranas existentes se identifican como tales.
--   - Operativos y personas sin horario semanal asignado conservan el flujo anterior; configuraciones semanales incompletas se bloquean.
-- Cambio idempotente; no toca datos, tablas, auth ni permisos. No usa DROP ni modifica las envolturas public.*.
-- Va después de 0071.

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
  v_tiene_horario_semanal boolean := false;
  v_horario_semanal boolean := false;
  v_horario_no_vigente boolean := false;
  v_horario_nocturno boolean := false;
  v_bloqueo text;
  v_aviso_almuerzo boolean := false;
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

  -- Distingue la ausencia de horario de una configuración semanal que no debe abrir el timbraje sin límites.
  -- Solo se evalúa a quien jornada_hoy evalúa (administrativo, ficha real, horario semanal): operativos y fichas de ejemplo
  -- con un horario semanal conservan el flujo anterior y no deben quedar bloqueados por un horario que no se les calcula.
  SELECT e.tipo_personal = 'administrativo' AND NOT e.es_ejemplo AND h.clase = 'semanal',
         e.tipo_personal = 'administrativo' AND NOT e.es_ejemplo AND h.clase = 'semanal'
           AND NOT h.requiere_revision AND cardinality(h.dias_semana) > 0
           AND h.hora_entrada IS NOT NULL AND h.hora_salida IS NOT NULL,
         coalesce(h.vigente_desde, e.fecha_ingreso) > v_hoy OR e.fecha_ingreso > v_hoy,
         h.hora_salida <= h.hora_entrada
    INTO v_tiene_horario_semanal, v_horario_semanal, v_horario_no_vigente, v_horario_nocturno
    FROM public.empleados e
    JOIN public.horarios h ON h.id = e.horario_id
   WHERE e.id = v_eid;
  v_tiene_horario_semanal := coalesce(v_tiene_horario_semanal, false);
  v_horario_semanal := coalesce(v_horario_semanal, false);
  v_horario_no_vigente := coalesce(v_horario_no_vigente, false);
  v_horario_nocturno := coalesce(v_horario_nocturno, false);

  SELECT * INTO j FROM privado.jornada_hoy(v_eid);
  IF v_tiene_horario_semanal AND NOT v_horario_semanal THEN
    v_bloqueo := 'HORARIO_SEMANAL_INCOMPLETO';
  ELSIF v_horario_semanal AND v_horario_no_vigente THEN
    v_bloqueo := 'HORARIO_NO_VIGENTE';
  ELSIF v_horario_semanal AND v_horario_nocturno THEN
    -- jornada_hoy aún no puede reconstruir la fecha de inicio de un turno nocturno. Bloquear es seguro:
    -- permitirlo sin horario abre el RPC a timbres falsos fuera de hora.
    v_bloqueo := 'HORARIO_NOCTURNO_NO_SOPORTADO';
  ELSIF v_horario_semanal AND j.entrada IS NULL THEN
    v_bloqueo := 'DIA_SIN_JORNADA';
  END IF;

  -- Los minutos salen del cálculo de asistencia (única fuente); sin jornada no se evalúa.
  IF j.entrada IS NOT NULL THEN
    SELECT x.atraso, x.exceso_almuerzo, x.salida_anticipada
      INTO v_atraso, v_exceso, v_anticipada
      FROM privado.asistencia_dias(v_hoy, v_hoy, v_eid, NULL) x
     LIMIT 1;
  END IF;

  -- La última marca ya registrada hoy (1 ingreso, 2 salida al almuerzo, 3 regreso, 4 salida): lo anterior ya no se ofrece.
  SELECT coalesce(max(CASE ti.tipo WHEN 'entrada' THEN 1 WHEN 'salida_almuerzo' THEN 2 WHEN 'regreso_almuerzo' THEN 3 WHEN 'salida' THEN 4 END), 0)
    INTO v_ult
    FROM public.timbres ti
   WHERE ti.empleado_id = v_eid AND ti.fecha = v_hoy AND NOT ti.anulado;

  SELECT jsonb_agg(jsonb_build_object(
           'tipo', t.tipo, 'orden', t.orden,
           'hora', to_char(m.momento AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
           'programada', to_char(t.programada AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
           'minutos', CASE
             WHEN m.momento IS NULL OR j.entrada IS NULL THEN NULL
             WHEN t.programada IS NOT NULL AND date_trunc('minute', m.momento) < t.programada
               THEN round(extract(epoch FROM t.programada - date_trunc('minute', m.momento)) / 60)
             ELSE round(t.minutos)
           END,
           'vencida', t.vencida,
           'estado', CASE
             WHEN m.momento IS NULL THEN CASE WHEN t.vencida THEN 'sin_marca' END
             WHEN j.entrada IS NULL OR t.programada IS NULL THEN 'registrada'
             WHEN date_trunc('minute', m.momento) < t.programada THEN 'temprano'
             WHEN t.minutos > 0 AND t.tipo IN ('entrada', 'regreso_almuerzo') THEN 'tarde'
             WHEN t.minutos > 0 THEN 'temprano'
             ELSE 'a_tiempo'
           END) ORDER BY t.orden)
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
                  WHEN t0.tipo = 'salida_almuerzo'
                    THEN greatest(0, extract(epoch FROM t0.programada - date_trunc('minute', m.momento)) / 60)
                  WHEN t0.tipo IN ('entrada', 'regreso_almuerzo')
                    THEN greatest(coalesce(t0.calculado, 0), extract(epoch FROM date_trunc('minute', m.momento) - t0.programada) / 60)
                  ELSE coalesce(t0.calculado, 0) END AS minutos
    ) t;

  -- La primera marca sin registrar, posterior a la última y cuyo plazo aún no pasó.
  SELECT x ->> 'tipo' INTO v_siguiente
    FROM jsonb_array_elements(v_marcas) WITH ORDINALITY AS z(x, n)
   WHERE x ->> 'hora' IS NULL
     AND (x ->> 'orden')::int > v_ult
     AND NOT (x ->> 'vencida')::boolean
   ORDER BY n
   LIMIT 1;

  -- Si el horario está incompleto, no se inventa una hora para las dos marcas de almuerzo.
  IF j.entrada IS NOT NULL
     AND (j.almuerzo IS NULL OR j.regreso IS NULL OR j.almuerzo <= j.entrada
          OR j.regreso <= j.almuerzo OR j.regreso >= j.salida)
     AND v_ult > 0 THEN
    v_aviso_almuerzo := true;
    IF v_bloqueo IS NULL AND v_siguiente IN ('salida_almuerzo', 'regreso_almuerzo') THEN
      v_bloqueo := 'HORARIO_ALMUERZO_INCOMPLETO';
    END IF;
  END IF;

  -- Ninguna marca programada se habilita antes de su hora. La salida puede adelantarse con permiso aprobado.
  v_desde := CASE
    WHEN j.entrada IS NULL THEN NULL
    WHEN v_siguiente = 'entrada' THEN j.entrada
    WHEN v_siguiente = 'salida_almuerzo' THEN j.almuerzo
    WHEN v_siguiente = 'regreso_almuerzo' THEN j.regreso
    WHEN v_siguiente = 'salida' THEN j.salida
  END;
  IF v_desde IS NOT NULL AND (v_desde <= v_ahora
     OR (v_siguiente = 'salida' AND EXISTS (
           SELECT 1 FROM public.solicitudes s
            WHERE s.empleado_id = v_eid AND s.estado_v2 = 'aprobada' AND s.tipo <> 'justificacion'
              AND s.rango @> tsrange((now() AT TIME ZONE 'America/Guayaquil')::timestamp,
                                     (j.salida AT TIME ZONE 'America/Guayaquil')::timestamp, '[)')))) THEN
    v_desde := NULL;
  END IF;

  RETURN jsonb_build_object(
    'marcas', v_marcas,
    'siguiente', v_siguiente,
    'con_horario', j.entrada IS NOT NULL,
    'desde', to_char(v_desde AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
    'ahora', to_char(v_ahora AT TIME ZONE 'America/Guayaquil', 'HH24:MI'),
    'aviso_almuerzo', v_aviso_almuerzo,
    'bloqueo', v_bloqueo
  );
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

  -- Serializa la lectura del siguiente tipo con la inserción de los demás flujos de timbres.
  LOCK TABLE public.timbres IN SHARE ROW EXCLUSIVE MODE;

  -- Se bloquea la ficha para que dos pedidos a la vez no registren la misma marca.
  PERFORM 1 FROM public.empleados e WHERE e.id = v_eid AND e.activo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CUENTA_INACTIVA'; END IF;

  -- La decisión se toma en el servidor y dentro de la misma operación que inserta el timbre.
  v_estado := privado.marcaciones_hoy();
  IF v_estado ->> 'bloqueo' = 'DIA_SIN_JORNADA' THEN RAISE EXCEPTION 'DIA_SIN_JORNADA'; END IF;
  IF v_estado ->> 'bloqueo' = 'HORARIO_ALMUERZO_INCOMPLETO' THEN RAISE EXCEPTION 'HORARIO_ALMUERZO_INCOMPLETO'; END IF;
  IF v_estado ->> 'bloqueo' = 'HORARIO_SEMANAL_INCOMPLETO' THEN RAISE EXCEPTION 'HORARIO_SEMANAL_INCOMPLETO'; END IF;
  IF v_estado ->> 'bloqueo' = 'HORARIO_NO_VIGENTE' THEN RAISE EXCEPTION 'HORARIO_NO_VIGENTE'; END IF;
  IF v_estado ->> 'bloqueo' = 'HORARIO_NOCTURNO_NO_SOPORTADO' THEN RAISE EXCEPTION 'HORARIO_NOCTURNO_NO_SOPORTADO'; END IF;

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
