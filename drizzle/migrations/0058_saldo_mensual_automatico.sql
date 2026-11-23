-- 0058 Saldo de vacaciones automático: 2,5 días por cada mes (decisión del dueño, 23/11/2026).
-- Antes: el saldo partía de un «saldo inicial» que Talento Humano registraba a mano o con el Excel de saldos; sin él la persona
-- no podía pedir vacaciones («no_registrado») y el saldo crecía cada día (días por año ÷ 365).
-- Ahora (decisiones del dueño, todas confirmadas el 23/11/2026):
--   - Todos empiezan el 1 de enero de 2026 con 0 días; quien entró después, desde el primer día de su mes de ingreso.
--   - Gana «días de vacaciones por año» ÷ 12 (30 ÷ 12 = 2,5) al TERMINAR cada mes: el mes de ingreso cuenta completo y no se dan
--     días por adelantado (ejemplo: entra el 20 de marzo → el 31 de marzo tiene 2,5; el 30 de abril, 5).
--   - Lo que la persona traía de años anteriores, si hace falta, se suma con «Corrección» en su ficha (admite negativos).
--   - El saldo sigue acumulándose de un año a otro con el «máximo acumulable» (60): al llegar, deja de crecer.
--   - Descuentan las vacaciones y permisos aprobados que descuentan vacaciones y empiezan desde la fecha base (como antes).
--   - El «saldo inicial» y la carga de saldos por Excel dejan de usarse: un saldo inicial que ya exista queda en el historial
--     pero no entra en el cálculo (ver LECTURA-0058 antes de aplicar).
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas ni datos):
--   1. privado.inicio_saldo_automatico(): la fecha desde la que se cuenta (1 de enero de 2026), en un solo lugar.
--   2. privado.saldo_vacaciones (misma firma, misma salida y además `por_mes` y `tomados`): reescrita completa. Todo el
--      sistema la usa (crear y aprobar solicitudes, vista previa, detalle, alertas), así que cambia en todas partes a la vez.
--   3. privado.registrar_ajuste_saldo (misma firma): solo acepta «correccion»; «inicial» ya no existe (FUERA_DE_CATALOGO).
-- Reversa: restaurar el texto de saldo_vacaciones y registrar_ajuste_saldo de la 0016/0017 (vigentes hasta la 0057).

CREATE OR REPLACE FUNCTION privado.inicio_saldo_automatico()
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT date '2026-01-01' $function$;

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

  SELECT greatest(privado.inicio_saldo_automatico(), date_trunc('month', e.fecha_ingreso)::date) INTO v_base
    FROM public.empleados e WHERE e.id = eid;
  SELECT valor / 12 INTO v_mensual FROM public.parametros WHERE clave = 'dias_vacaciones_anio';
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

CREATE OR REPLACE FUNCTION privado.registrar_ajuste_saldo(
  p_empleado_id uuid, p_tipo text, p_dias numeric, p_fecha_corte date, p_motivo text, p_solicitud_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE ident uuid;
BEGIN
  PERFORM public.sitap_exigir(true);
  -- El saldo se calcula solo: lo único que se registra a mano es una corrección (suma o resta días, con motivo).
  IF p_tipo IS DISTINCT FROM 'correccion' THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF;
  IF p_empleado_id = public.sitap_ficha() THEN RAISE EXCEPTION 'AUTOAPROBACION'; END IF;
  IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  IF coalesce(p_dias, 0) = 0 THEN RAISE EXCEPTION 'CAMPO_REQUERIDO' USING DETAIL = jsonb_build_object('campo', 'dias')::text; END IF;
  PERFORM 1 FROM public.empleados WHERE id = p_empleado_id AND activo FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CUENTA_INACTIVA'; END IF;
  IF p_fecha_corte > (now() AT TIME ZONE 'America/Guayaquil')::date
     OR p_fecha_corte < (SELECT fecha_ingreso FROM public.empleados WHERE id = p_empleado_id) THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', p_motivo, true);
  INSERT INTO public.ajustes_saldo(empleado_id, tipo, dias, fecha_corte, motivo, solicitud_id, es_ejemplo)
  SELECT id, 'correccion', p_dias, p_fecha_corte, p_motivo, p_solicitud_id, es_ejemplo FROM public.empleados WHERE id = p_empleado_id
  RETURNING id INTO ident;
  RETURN ident;
END $function$;

REVOKE ALL ON FUNCTION privado.inicio_saldo_automatico() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.inicio_saldo_automatico() TO authenticated, service_role;
