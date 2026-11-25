-- 0075 Vacaciones por régimen, claridad del flujo de jefes y timbre fuera del horario.
-- Las tasas se guardan en el catálogo de regímenes para que el saldo se calcule en PostgreSQL:
-- Código del Trabajo 1,25 días/mes; LOSEP y COESCOP 2,5 días/mes. Regímenes previos no estándar
-- conservan la tasa que resulte del parámetro anual existente al momento de migrar.
-- Las solicitudes propias de un Jefe siguen directo a Talento Humano o Administración; la interfaz lo explica.
-- Una salida posterior a su hora programada ya no aparece como «A tiempo».
-- No se borran datos ni se toca auth. Reversa: restaurar las funciones anteriores; conservar la tasa del régimen.

SELECT set_config('sitap.rpc', '1', true),
       set_config('sitap.motivo', 'Tasa mensual de vacaciones por régimen laboral', true);

ALTER TABLE public.regimenes
  ADD COLUMN IF NOT EXISTS dias_vacaciones_mes numeric(6,2);

INSERT INTO public.regimenes(nombre, dias_vacaciones_mes)
VALUES ('COESCOP', 2.50)
ON CONFLICT (nombre) DO NOTHING;

UPDATE public.regimenes
   SET dias_vacaciones_mes = CASE
     WHEN translate(lower(trim(nombre)), 'áéíóúü', 'aeiouu') = 'losep' THEN 2.50
     WHEN translate(lower(trim(nombre)), 'áéíóúü', 'aeiouu') = 'coescop' THEN 2.50
     ELSE 1.25
   END
 WHERE dias_vacaciones_mes IS NULL
   AND regexp_replace(translate(lower(trim(nombre)), 'áéíóúü', 'aeiouu'), '[^a-z0-9]+', '', 'g')
       IN ('losep', 'coescop', 'codigodetrabajo', 'codigodeltrabajo');

UPDATE public.regimenes r
   SET dias_vacaciones_mes = coalesce(
     (SELECT p.valor / 12 FROM public.parametros p WHERE p.clave = 'dias_vacaciones_anio'),
     2.50
   )
 WHERE r.dias_vacaciones_mes IS NULL;

ALTER TABLE public.regimenes
  ALTER COLUMN dias_vacaciones_mes SET NOT NULL;

DO $constraint$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'regimenes_dias_vacaciones_mes_positivo'
       AND conrelid = 'public.regimenes'::regclass
  ) THEN
    ALTER TABLE public.regimenes
      ADD CONSTRAINT regimenes_dias_vacaciones_mes_positivo CHECK (dias_vacaciones_mes > 0);
  END IF;
END
$constraint$;
CREATE OR REPLACE FUNCTION privado.saldo_vacaciones(p_funcionario_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  eid uuid := coalesce(p_funcionario_id, public.sitap_ficha());
  hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_base date;
  v_mensual numeric;
  v_maximo numeric;
  s numeric := 0;
  ganados numeric := 0;
  tomados numeric := 0;
  credito numeric;
  comprometidos numeric;
  ev record;
BEGIN
  PERFORM public.sitap_exigir();
  IF eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;
  IF NOT public.sitap_visible(eid) OR (NOT public.sitap_th() AND eid IS DISTINCT FROM public.sitap_ficha()) THEN
    RAISE EXCEPTION 'SIN_PERMISO';
  END IF;

  SELECT greatest(privado.inicio_saldo_automatico(), date_trunc('month', e.fecha_ingreso)::date), r.dias_vacaciones_mes
    INTO v_base, v_mensual
    FROM public.empleados e
    JOIN public.regimenes r ON r.id = e.regimen_id
   WHERE e.id = eid;
  SELECT valor INTO v_maximo FROM public.parametros WHERE clave = 'maximo_acumulable_dias';
  IF v_base IS NULL OR v_mensual IS NULL OR v_maximo IS NULL THEN
    RETURN jsonb_build_object('estado', 'sin_parametros', 'saldo', NULL, 'disponible', NULL, 'parametros_configurados', false);
  END IF;

  -- Línea de tiempo: el último día de cada mes ya terminado suma; correcciones y solicitudes suman o restan en su fecha.
  -- El mismo día, primero lo que resta y después lo que suma (así el máximo no se come días ganados).
  FOR ev IN
    SELECT z.fecha, z.delta, z.credito
      FROM (
        SELECT (m + interval '1 month' - interval '1 day')::date AS fecha, v_mensual AS delta, true AS credito
          FROM generate_series(v_base::timestamp, hoy::timestamp, interval '1 month') AS g(m)
         WHERE (m + interval '1 month' - interval '1 day')::date <= hoy
        UNION ALL
        SELECT (a.creado_en AT TIME ZONE 'America/Guayaquil')::date, a.dias, false
          FROM public.ajustes_saldo a
         WHERE a.empleado_id = eid AND a.tipo = 'correccion'
        UNION ALL
        SELECT (p.decidido_en AT TIME ZONE 'America/Guayaquil')::date,
               CASE WHEN p.etapa = 'final' THEN -q.dias_descuento ELSE q.dias_descuento END, false
          FROM public.solicitud_pasos p
          JOIN public.solicitudes q ON q.id = p.solicitud_id
         WHERE q.empleado_id = eid AND q.descuenta_vacaciones AND q.fecha_desde >= v_base
           AND ((p.etapa = 'final' AND p.decision = 'aprobada')
                OR (p.etapa = 'anulacion' AND EXISTS (SELECT 1 FROM public.solicitud_pasos f
                                                       WHERE f.solicitud_id = q.id AND f.etapa = 'final' AND f.decision = 'aprobada')))
      ) z
     WHERE z.fecha <= hoy
     ORDER BY z.fecha, z.credito
  LOOP
    IF ev.credito THEN
      credito := greatest(0, least(ev.delta, v_maximo - s));
      ganados := ganados + credito;
      s := s + credito;
    ELSE
      s := s + ev.delta;
    END IF;
  END LOOP;

  SELECT coalesce(sum(q.dias_descuento), 0) INTO tomados
    FROM public.solicitudes q
   WHERE q.empleado_id = eid AND q.descuenta_vacaciones AND q.estado_v2 = 'aprobada' AND q.fecha_desde >= v_base;
  SELECT coalesce(sum(dias_descuento), 0) INTO comprometidos
    FROM public.solicitudes WHERE empleado_id = eid AND estado_v2 IN ('pendiente', 'aprobada_jefe');

  RETURN jsonb_build_object(
           'estado', 'registrado', 'fecha_base', v_base, 'por_mes', v_mensual, 'ganados', round(ganados, 4),
           'tomados', round(tomados, 4), 'saldo', round(s, 4), 'maximo', v_maximo, 'en_maximo', s >= v_maximo,
           'comprometidos', comprometidos, 'disponible', greatest(0, round(s - comprometidos, 4)),
           'parametros_configurados', true);
END $function$;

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
    IF p_datos ->> 'clave' NOT IN ('maximo_acumulable_dias', 'horas_por_dia', 'dias_alerta_planificacion',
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
    WHEN 'regimenes' THEN ARRAY['nombre', 'dias_vacaciones_mes', 'activo']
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
  IF p_catalogo = 'regimenes' AND coalesce(nullif(p_datos ->> 'dias_vacaciones_mes', '')::numeric, 0) <= 0 THEN
    RAISE EXCEPTION 'CAMPO_REQUERIDO' USING DETAIL = jsonb_build_object('campo', 'dias_vacaciones_mes')::text;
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
             WHEN t.tipo = 'salida' AND date_trunc('minute', m.momento) > t.programada THEN 'despues_de_horario'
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
