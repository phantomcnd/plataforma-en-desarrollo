-- 0054 Carga masiva del saldo inicial de vacaciones desde la plantilla de Excel (decisión del dueño, 21/11/2026).
-- Hasta ahora el saldo inicial solo se podía registrar persona por persona, en su ficha. Latacunga lo carga por Excel con una vista previa
-- (que no guarda nada) y una confirmación. Aquí se hace igual que la carga de personal y de timbres: solo con la plantilla, se revisa fila por
-- fila y no se guarda nada hasta confirmar.
-- Cambio (idempotente; no borra nada; no toca `auth`; no cambia tablas ni restricciones):
--   - privado.previsualizar_importacion_saldos(filas, fecha de corte): revisa cada fila (código, días) y dice si está lista, si la persona
--     YA tiene saldo inicial (se omite: el saldo inicial es uno solo por persona, lo demás son correcciones desde la ficha) o si tiene error.
--   - privado.confirmar_importacion_saldos(filas, fecha de corte, archivo): vuelve a revisar y guarda como saldo inicial (tipo «inicial») las
--     filas listas, con el motivo «Carga masiva del saldo inicial desde Excel (archivo)», y deja el lote en `importaciones`.
--   - public.previsualizar_importacion_saldos / public.confirmar_importacion_saldos: envoltorios para la API, solo con sesión.
-- Mismas reglas que registrar_ajuste_saldo (0017): solo Talento Humano o Administrador; nadie registra su propio saldo; la fecha de corte no
-- puede ser futura ni anterior al ingreso de la persona; los días no pueden ser negativos; solo personas activas.
-- Reversa: no hay datos que revertir; cada saldo cargado es un ajuste normal que se corrige desde la ficha con «Corregir saldo».

CREATE OR REPLACE FUNCTION privado.previsualizar_importacion_saldos(p_filas jsonb, p_fecha_corte date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  columnas text[] := ARRAY['codigo', 'nombres', 'dias'];
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  resultado jsonb;
BEGIN
  PERFORM public.sitap_exigir(true);
  IF p_fecha_corte IS NULL OR p_fecha_corte > v_hoy THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  IF jsonb_typeof(p_filas) <> 'array' OR jsonb_array_length(p_filas) = 0 OR jsonb_array_length(p_filas) > 5000 THEN
    RAISE EXCEPTION 'ARCHIVO_INVALIDO';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_filas) f
              WHERE jsonb_typeof(f) <> 'object'
                 OR EXISTS (SELECT 1 FROM jsonb_object_keys(f) k WHERE k <> ALL (columnas))
                 OR EXISTS (SELECT 1 FROM unnest(columnas) c WHERE NOT jsonb_exists(f, c))) THEN
    RAISE EXCEPTION 'PLANTILLA_INVALIDA';
  END IF;

  WITH base AS (
    SELECT t.ord::int AS fila,
           privado.texto(t.item ->> 'codigo') AS codigo,
           -- 12,5 o 12.5; hasta 4 cifras enteras y 4 decimales; sin signo (un saldo inicial no es negativo).
           CASE WHEN replace(btrim(coalesce(t.item ->> 'dias', '')), ',', '.') ~ '^[0-9]{1,4}(\.[0-9]{1,4})?$'
                THEN replace(btrim(t.item ->> 'dias'), ',', '.')::numeric END AS dias
      FROM jsonb_array_elements(p_filas) WITH ORDINALITY AS t(item, ord)
  ), con_persona AS (
    SELECT b.*, e.id AS eid, e.nombres, e.fecha_ingreso,
           EXISTS (SELECT 1 FROM public.ajustes_saldo a WHERE a.empleado_id = e.id AND a.tipo = 'inicial') AS ya_tiene
      FROM base b
      LEFT JOIN public.empleados e ON privado.clave_texto(e.codigo) = privado.clave_texto(b.codigo) AND e.activo
  ), evaluadas AS (
    SELECT c.*,
           (CASE WHEN c.eid IS NULL THEN privado.err('codigo', 'FUERA_DE_CATALOGO') ELSE '[]'::jsonb END)
           || (CASE WHEN c.eid IS NOT NULL AND c.eid = public.sitap_ficha() THEN privado.err('codigo', 'AUTOAPROBACION') ELSE '[]'::jsonb END)
           || (CASE WHEN c.eid IS NOT NULL AND count(*) OVER (PARTITION BY c.eid) > 1 THEN privado.err('codigo', 'ESTADO_INVALIDO') ELSE '[]'::jsonb END)
           || (CASE WHEN c.eid IS NOT NULL AND c.fecha_ingreso > p_fecha_corte THEN privado.err('codigo', 'FECHAS_INVALIDAS') ELSE '[]'::jsonb END)
           || (CASE WHEN c.dias IS NULL THEN privado.err('dias', 'CAMPO_REQUERIDO') ELSE '[]'::jsonb END) AS errores
      FROM con_persona c
  )
  SELECT jsonb_build_object(
           'total', count(*),
           'correctas', count(*) FILTER (WHERE jsonb_array_length(v.errores) = 0 AND NOT coalesce(v.ya_tiene, false)),
           'existentes', count(*) FILTER (WHERE jsonb_array_length(v.errores) = 0 AND coalesce(v.ya_tiene, false)),
           'con_error', count(*) FILTER (WHERE jsonb_array_length(v.errores) > 0),
           'filas', coalesce(jsonb_agg(jsonb_build_object(
                      'fila', v.fila, 'codigo', v.codigo, 'nombres', v.nombres, 'dias', v.dias,
                      'estado', CASE WHEN jsonb_array_length(v.errores) > 0 THEN 'error'
                                     WHEN coalesce(v.ya_tiene, false) THEN 'existente' ELSE 'correcta' END,
                      'errores', v.errores, 'empleado_id', v.eid) ORDER BY v.fila), '[]'::jsonb))
    INTO resultado
    FROM evaluadas v;
  RETURN resultado;
END $function$;

CREATE OR REPLACE FUNCTION privado.confirmar_importacion_saldos(p_filas jsonb, p_fecha_corte date, p_archivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_vista jsonb;
  v_fila jsonb;
  v_lote uuid;
  v_aplicadas int := 0;
  v_omitidas int := 0;
  v_motivo text;
BEGIN
  PERFORM public.sitap_exigir(true);
  -- Se bloquea la tabla para que dos cargas a la vez no registren dos saldos iniciales de la misma persona.
  LOCK TABLE public.ajustes_saldo IN SHARE ROW EXCLUSIVE MODE;
  v_vista := privado.previsualizar_importacion_saldos(p_filas, p_fecha_corte);
  v_motivo := 'Carga masiva del saldo inicial desde Excel' || coalesce(' (' || left(p_archivo, 80) || ')', '');
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', v_motivo, true);
  INSERT INTO public.importaciones(tipo, archivo, recibidas, resumen)
  VALUES ('saldos', p_archivo, jsonb_array_length(p_filas), v_vista) RETURNING id INTO v_lote;

  FOR v_fila IN SELECT value FROM jsonb_array_elements(v_vista -> 'filas') LOOP
    IF v_fila ->> 'estado' <> 'correcta' THEN
      v_omitidas := v_omitidas + 1;
      CONTINUE;
    END IF;
    INSERT INTO public.ajustes_saldo(empleado_id, tipo, dias, fecha_corte, motivo, es_ejemplo)
    SELECT e.id, 'inicial', (v_fila ->> 'dias')::numeric, p_fecha_corte, v_motivo, e.es_ejemplo
      FROM public.empleados e WHERE e.id = (v_fila ->> 'empleado_id')::uuid;
    v_aplicadas := v_aplicadas + 1;
  END LOOP;

  UPDATE public.importaciones SET aplicadas = v_aplicadas, omitidas = v_omitidas WHERE id = v_lote;
  RETURN jsonb_build_object('lote_id', v_lote, 'aplicadas', v_aplicadas, 'omitidas', v_omitidas);
END $function$;

CREATE OR REPLACE FUNCTION public.previsualizar_importacion_saldos(p_filas jsonb, p_fecha_corte date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT privado.previsualizar_importacion_saldos(p_filas, p_fecha_corte) $function$;

CREATE OR REPLACE FUNCTION public.confirmar_importacion_saldos(p_filas jsonb, p_fecha_corte date, p_archivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT privado.confirmar_importacion_saldos(p_filas, p_fecha_corte, p_archivo) $function$;

REVOKE ALL ON FUNCTION privado.previsualizar_importacion_saldos(jsonb, date), privado.confirmar_importacion_saldos(jsonb, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.previsualizar_importacion_saldos(jsonb, date), privado.confirmar_importacion_saldos(jsonb, date, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.previsualizar_importacion_saldos(jsonb, date), public.confirmar_importacion_saldos(jsonb, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.previsualizar_importacion_saldos(jsonb, date), public.confirmar_importacion_saldos(jsonb, date, text) TO authenticated;
