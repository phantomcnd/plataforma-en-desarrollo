-- 0071 Importación de personal: no se guarda una vista previa obsoleta (decisión del dueño, 24/11/2026, respuesta a la auditoría).
-- Antes: confirmar_importacion_personal volvía a revisar el archivo con el estado ACTUAL, sin comprobar que fuera lo que la persona vio.
-- Si una ficha cambió entre la vista previa y «Guardar» (por ejemplo, un documento dejó de identificar a alguien), se podía guardar una
-- persona nueva que no se había autorizado, o pisar una edición reciente con los valores del archivo.
-- Ahora:
--   1. previsualizar_importacion_personal devuelve además `huella`: md5 de lo que se muestra más el estado actual de la ficha (y sus datos
--      sensibles) de cada persona que ya existe.
--   2. confirmar_importacion_personal recibe esa huella (p_huella), la recalcula dentro de la misma transacción (con la tabla de personal
--      bloqueada) y, si no coincide, lanza VISTA_OBSOLETA sin guardar nada.
--   3. La firma anterior (jsonb, boolean, text) no se puede quitar sin DROP: se reescribe para que SIEMPRE lance VISTA_OBSOLETA. Así
--      ninguna ruta guarda sin la comprobación.
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas ni datos): reescribe completa privado.previsualizar_importacion_personal (misma
-- firma), crea la función nueva de cuatro parámetros (privado y public) con sus permisos (como la 0024) y deja la anterior como resguardo.
-- La carga de timbres no cambia. Va DESPUÉS de la 0070 (la numeración, no por dependencia).
-- Reversa: volver a aplicar privado.previsualizar_importacion_personal y privado.confirmar_importacion_personal (tres parámetros) de la 0052.

CREATE OR REPLACE FUNCTION privado.previsualizar_importacion_personal(p_filas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  columnas text[] := ARRAY['nombres', 'tipo_documento', 'documento', 'correo', 'cargo', 'departamento',
                           'tipo_personal', 'regimen', 'horario', 'fecha_ingreso'];
  resultado jsonb;
BEGIN
  PERFORM public.sitap_exigir(true);
  IF jsonb_typeof(p_filas) <> 'array' OR jsonb_array_length(p_filas) = 0 OR jsonb_array_length(p_filas) > 5000 THEN
    RAISE EXCEPTION 'ARCHIVO_INVALIDO';
  END IF;
  -- La plantilla manda: cada fila trae exactamente las columnas de la plantilla, ni una más ni una menos.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_filas) f
              WHERE jsonb_typeof(f) <> 'object'
                 OR EXISTS (SELECT 1 FROM jsonb_object_keys(f) k WHERE k <> ALL (columnas))
                 OR EXISTS (SELECT 1 FROM unnest(columnas) c WHERE NOT jsonb_exists(f, c))) THEN
    RAISE EXCEPTION 'PLANTILLA_INVALIDA';
  END IF;

  WITH base AS (
    SELECT t.ord::int AS fila, privado.normalizar_persona(t.item) AS d
      FROM jsonb_array_elements(p_filas) WITH ORDINALITY AS t(item, ord)
  ), con_persona AS (
    SELECT b.fila, b.d, s.empleado_id AS eid
      FROM base b LEFT JOIN public.empleados_sensibles s ON s.documento = b.d ->> 'documento'
  ), evaluadas AS (
    SELECT c.fila, c.d, c.eid,
           privado.validar_persona(c.d, c.eid)
           -- el mismo documento o correo dos veces dentro del archivo
           || CASE WHEN c.d ->> 'documento' IS NOT NULL
                    AND count(*) OVER (PARTITION BY c.d ->> 'documento') > 1 THEN privado.err('documento', 'DOCUMENTO_DUPLICADO') ELSE '[]'::jsonb END
           || CASE WHEN c.d ->> 'correo' IS NOT NULL
                    AND count(*) OVER (PARTITION BY c.d ->> 'correo') > 1 THEN privado.err('correo', 'CORREO_DUPLICADO') ELSE '[]'::jsonb END AS errores
      FROM con_persona c
  ), unicas AS (
    -- un mismo error no se repite en la fila
    SELECT e.fila, e.d, e.eid,
           coalesce((SELECT jsonb_agg(x ORDER BY ord) FROM (
                       SELECT x, min(o) AS ord FROM jsonb_array_elements(e.errores) WITH ORDINALITY AS z(x, o) GROUP BY x) y), '[]'::jsonb) AS errores
      FROM evaluadas e
  )
  SELECT jsonb_build_object(
           'total', count(*),
           'correctas', count(*) FILTER (WHERE jsonb_array_length(u.errores) = 0 AND u.eid IS NULL),
           'existentes', count(*) FILTER (WHERE jsonb_array_length(u.errores) = 0 AND u.eid IS NOT NULL),
           'con_error', count(*) FILTER (WHERE jsonb_array_length(u.errores) > 0),
           'filas', coalesce(jsonb_agg(jsonb_build_object(
                      'fila', u.fila, 'nombres', u.d ->> 'nombres',
                      'estado', CASE WHEN jsonb_array_length(u.errores) > 0 THEN 'error' WHEN u.eid IS NOT NULL THEN 'existente' ELSE 'correcta' END,
                      'errores', u.errores, 'empleado_id', u.eid, 'datos', u.d) ORDER BY u.fila), '[]'::jsonb))
    INTO resultado
    FROM unicas u;
  -- Huella de lo que se muestra: cambia si cambia cualquier fila o su estado, o si se modificó la ficha (o sus datos sensibles) de una
  -- persona que ya existe. Al confirmar se recalcula; si es otra, la vista previa quedó obsoleta y no se guarda nada.
  resultado := resultado || jsonb_build_object('huella', md5(
    resultado::text || coalesce((
      SELECT string_agg(md5(row_to_json(e)::text || coalesce(row_to_json(s)::text, '')), ',' ORDER BY e.id)
        FROM public.empleados e
        LEFT JOIN public.empleados_sensibles s ON s.empleado_id = e.id
       WHERE e.id IN (SELECT (f ->> 'empleado_id')::uuid FROM jsonb_array_elements(resultado -> 'filas') f
                       WHERE nullif(f ->> 'empleado_id', '') IS NOT NULL)), '')));
  RETURN resultado;
END $function$;

CREATE OR REPLACE FUNCTION privado.confirmar_importacion_personal(
  p_filas jsonb, p_huella text, p_sobrescribir_existentes boolean DEFAULT false, p_archivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  vista jsonb;
  f jsonb;
  v_aplicadas int := 0;
  v_omitidas int := 0;
BEGIN
  PERFORM public.sitap_exigir(true);
  LOCK TABLE public.empleados IN SHARE ROW EXCLUSIVE MODE;
  vista := privado.previsualizar_importacion_personal(p_filas);
  -- Solo se guarda lo que la persona vio: si algo cambió desde la vista previa (una ficha, un catálogo, una fila), se detiene todo.
  IF p_huella IS NULL OR p_huella IS DISTINCT FROM vista ->> 'huella' THEN RAISE EXCEPTION 'VISTA_OBSOLETA'; END IF;
  FOR f IN SELECT value FROM jsonb_array_elements(vista -> 'filas') LOOP
    IF f ->> 'estado' = 'error' OR (f ->> 'estado' = 'existente' AND NOT p_sobrescribir_existentes) THEN
      v_omitidas := v_omitidas + 1;
    ELSE
      -- Ya validada con la misma función que usa el guardado: si algo falla aquí se cancela toda la confirmación (no se omite en silencio).
      PERFORM privado.guardar_funcionario(f -> 'datos', nullif(f ->> 'empleado_id', '')::uuid);
      v_aplicadas := v_aplicadas + 1;
    END IF;
  END LOOP;
  PERFORM set_config('sitap.rpc', '1', true);
  INSERT INTO public.importaciones(tipo, archivo, recibidas, aplicadas, omitidas, resumen)
  VALUES ('personal', p_archivo, jsonb_array_length(p_filas), v_aplicadas, v_omitidas, vista);
  RETURN jsonb_build_object('aplicadas', v_aplicadas, 'omitidas', v_omitidas);
END $function$;

-- La firma anterior no se puede quitar (no se usa DROP): se deja, pero ya no guarda nada. Siempre pide revisar de nuevo, así nadie
-- puede saltarse la comprobación llamándola sin la huella.
CREATE OR REPLACE FUNCTION privado.confirmar_importacion_personal(
  p_filas jsonb, p_sobrescribir_existentes boolean DEFAULT false, p_archivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RAISE EXCEPTION 'VISTA_OBSOLETA';
END $function$;

CREATE OR REPLACE FUNCTION public.confirmar_importacion_personal(
  p_filas jsonb, p_huella text, p_sobrescribir_existentes boolean DEFAULT false, p_archivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$SELECT * FROM privado.confirmar_importacion_personal(p_filas, p_huella, p_sobrescribir_existentes, p_archivo)$function$;

REVOKE EXECUTE ON FUNCTION public.confirmar_importacion_personal(jsonb, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmar_importacion_personal(jsonb, text, boolean, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION privado.confirmar_importacion_personal(jsonb, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.confirmar_importacion_personal(jsonb, text, boolean, text) TO authenticated;
