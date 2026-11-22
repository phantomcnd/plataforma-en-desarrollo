-- 0053 Marcar la asistencia en el sistema (decisión del dueño, 21/11/2026; igual que el panel de Latacunga, pero simple).
-- Cada persona con ficha marca su propio ingreso y salida desde Inicio, con la hora del servidor:
--   mañana: ingreso (entrada) · tarde: salida al almuerzo y regreso del almuerzo · final: salida.
-- Sin lista de IP y sin foto (decisión del dueño). Operativos y administrativos pueden marcar (decisión del dueño).
-- Cambio (idempotente; no borra nada; no toca `auth`; no cambia tablas ni restricciones):
--   - privado.marcaciones_hoy(): las cuatro marcas de HOY de la persona que consulta (hora local de Ecuador) y cuál le toca.
--   - privado.marcar_timbre(): registra en `timbres` la marca que le toca, con la hora del servidor (la persona no elige ni el tipo ni
--     la hora). Una sola marca de cada tipo por día; si la anterior fue hace menos de 1 minuto se rechaza (evita el doble clic).
--     Se guarda con origen «manual» (la columna `origen` solo admite manual/importación y cambiarla exigiría un DROP) y el motivo fijo
--     «Marcado por la propia persona en el sistema»; `registrado_por` es la propia cuenta, que es lo que la distingue del timbre
--     manual de Talento Humano.
--   - public.marcaciones_hoy() y public.marcar_timbre(): envoltorios para la API, solo para cuentas con sesión.
-- Reversa: no hay datos que revertir; las marcas hechas son timbres normales que Talento Humano puede anular con motivo.

CREATE OR REPLACE FUNCTION privado.marcaciones_hoy()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_eid uuid;
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  v_marcas jsonb;
  v_siguiente text;
BEGIN
  PERFORM public.sitap_exigir();
  v_eid := public.sitap_ficha();
  IF v_eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;

  SELECT jsonb_agg(jsonb_build_object('tipo', t.tipo, 'hora', m.hora) ORDER BY t.orden)
    INTO v_marcas
    FROM (VALUES ('entrada', 1), ('salida_almuerzo', 2), ('regreso_almuerzo', 3), ('salida', 4)) AS t(tipo, orden)
    LEFT JOIN LATERAL (
      SELECT to_char(min(ti.momento) AT TIME ZONE 'America/Guayaquil', 'HH24:MI') AS hora
        FROM public.timbres ti
       WHERE ti.empleado_id = v_eid AND ti.fecha = v_hoy AND ti.tipo = t.tipo AND NOT ti.anulado
    ) m ON true;

  SELECT x ->> 'tipo' INTO v_siguiente
    FROM jsonb_array_elements(v_marcas) WITH ORDINALITY AS a(x, n)
   WHERE x ->> 'hora' IS NULL
   ORDER BY n
   LIMIT 1;

  RETURN jsonb_build_object('marcas', v_marcas, 'siguiente', v_siguiente);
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

CREATE OR REPLACE FUNCTION public.marcaciones_hoy()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.marcaciones_hoy() $function$;

CREATE OR REPLACE FUNCTION public.marcar_timbre()
 RETURNS jsonb
 LANGUAGE sql
 VOLATILE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.marcar_timbre() $function$;

REVOKE ALL ON FUNCTION privado.marcaciones_hoy(), privado.marcar_timbre() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.marcaciones_hoy(), privado.marcar_timbre() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.marcaciones_hoy(), public.marcar_timbre() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marcaciones_hoy(), public.marcar_timbre() TO authenticated;
