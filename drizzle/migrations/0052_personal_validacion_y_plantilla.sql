-- 0052 Personal: UNA validación, importación solo por plantilla, búsqueda por documento (decisiones del dueño, 21/11/2026).
-- Qué estaba mal (verificado en el texto final de las funciones, 0024 y 0042):
--   - La vista previa de la importación y el guardado validaban cosas distintas: una fila con un cargo que no está en el catálogo salía «correcta»
--     en la vista previa y después se omitía SIN decir el motivo (`EXCEPTION WHEN OTHERS THEN omitidas+1`). Tampoco se validaban el tipo de
--     documento escrito, el tipo de personal, el correo ni la fecha; un «Cédula» con mayúscula o una fecha mal escrita se descartaban en silencio.
--   - Los errores de una fila no decían de qué columna eran.
--   - Se aceptaba cualquier columna extra: no había «plantilla» para el servidor.
--   - `listar_personal` buscaba solo por nombre o código (Latacunga también busca por cédula) y usaba ILIKE con el texto sin escapar (`%` y `_`
--     funcionaban como comodines).
-- Decisión del dueño: el Excel es solo la plantilla descargada: se valida columna por columna y un archivo distinto se rechaza completo;
-- el Excel solo sube datos (no crea cuentas de acceso: el acceso lo da Talento Humano desde «Editar ficha»).
-- Cambios (todo idempotente; no borra nada; no toca `auth`; no cambia tablas):
--   1. Ayudas privadas: texto, clave_texto, fecha_texto, hora_texto, uuid_texto, err.
--   2. privado.normalizar_persona: pasa una fila de la plantilla (nombres de catálogos, «Cédula», 31/01/2024…) a los datos que guarda la ficha.
--   3. privado.validar_persona: ÚNICA validación de una ficha; devuelve TODOS los errores como [{campo, codigo}].
--   4. privado.guardar_funcionario (misma firma) usa la validación y guarda; el primer error sale con su `campo` en el detalle.
--   5. privado.previsualizar_importacion_personal / confirmar_importacion_personal reescritas: exigen la plantilla, validan con la misma función,
--      y al confirmar no se traga errores (si algo falla se cancela todo lo de esa confirmación).
--   6. privado.previsualizar_importacion_timbres: misma plantilla estricta y errores por columna; solo acepta el código de personal administrativo
--      (los operativos no timbran). La confirmación no cambia.
--   7. privado.listar_personal: busca también por documento (solo Talento Humano / Administrador), escapa el texto y avisa quién no tiene acceso.
--   8. Nuevo public.persona_por_documento: «ya existe» al escribir el documento (solo Talento Humano / Administrador).
-- Reversa: restaurar guardar_funcionario (0042), previsualizar/confirmar personal (0024), previsualizar timbres (0028+0030) y listar_personal (0016).

-- ---------------------------------------------------------------- 1. Ayudas
CREATE OR REPLACE FUNCTION privado.texto(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT nullif(btrim(p), '') $$;

-- Para comparar lo que escribió la persona con las listas: sin mayúsculas, sin tildes, sin espacios de más.
CREATE OR REPLACE FUNCTION privado.clave_texto(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(translate(btrim(coalesce(p, '')), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))
$$;

-- 2024-01-31 o 31/01/2024 → fecha; cualquier otra cosa (o una fecha que no existe) → NULL.
CREATE OR REPLACE FUNCTION privado.fecha_texto(p text) RETURNS date LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE t text := btrim(coalesce(p, ''));
BEGIN
  IF t ~ '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$' THEN
    RETURN make_date(split_part(t, '-', 1)::int, split_part(t, '-', 2)::int, split_part(t, '-', 3)::int);
  ELSIF t ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$' THEN
    RETURN make_date(split_part(t, '/', 3)::int, split_part(t, '/', 2)::int, split_part(t, '/', 1)::int);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END $$;

-- 08:30 u 8:30 o 08:30:00 → hora; si no, NULL.
CREATE OR REPLACE FUNCTION privado.hora_texto(p text) RETURNS time LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE t text := btrim(coalesce(p, ''));
BEGIN
  IF t ~ '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?$' THEN RETURN t::time; END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION privado.uuid_texto(p text) RETURNS uuid LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN RETURN p::uuid; EXCEPTION WHEN OTHERS THEN RETURN NULL; END $$;

-- Un error de validación: la columna (campo) y el código.
CREATE OR REPLACE FUNCTION privado.err(p_campo text, p_codigo text) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_build_array(jsonb_build_object('campo', p_campo, 'codigo', p_codigo))
$$;

-- ---------------------------------------------------------------- 2. Fila de la plantilla → datos de la ficha
CREATE OR REPLACE FUNCTION privado.normalizar_persona(p_item jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'nombres', privado.texto(p_item ->> 'nombres'),
    'tipo_documento', CASE privado.clave_texto(p_item ->> 'tipo_documento')
                        WHEN 'cedula' THEN 'cedula' WHEN 'pasaporte' THEN 'pasaporte'
                        ELSE privado.texto(p_item ->> 'tipo_documento') END,
    'documento', privado.texto(p_item ->> 'documento'),
    'correo', lower(privado.texto(p_item ->> 'correo')),
    'cargo', coalesce((SELECT c.nombre FROM public.cargos c
                        WHERE c.activo AND privado.clave_texto(c.nombre) = privado.clave_texto(p_item ->> 'cargo') LIMIT 1),
                      privado.texto(p_item ->> 'cargo')),
    'departamento_id', (SELECT d.id FROM public.departamentos d
                         WHERE d.activo AND privado.clave_texto(d.nombre) = privado.clave_texto(p_item ->> 'departamento') LIMIT 1),
    'tipo_personal', CASE privado.clave_texto(p_item ->> 'tipo_personal')
                       WHEN 'operativo' THEN 'operativo' WHEN 'administrativo' THEN 'administrativo'
                       ELSE privado.texto(p_item ->> 'tipo_personal') END,
    'regimen_id', (SELECT r.id FROM public.regimenes r
                    WHERE r.activo AND privado.clave_texto(r.nombre) = privado.clave_texto(p_item ->> 'regimen') LIMIT 1),
    'horario_id', (SELECT h.id FROM public.horarios h
                    WHERE h.activo AND privado.clave_texto(h.nombre) = privado.clave_texto(p_item ->> 'horario') LIMIT 1),
    'fecha_ingreso', coalesce(privado.fecha_texto(p_item ->> 'fecha_ingreso')::text, privado.texto(p_item ->> 'fecha_ingreso'))))
$function$;

-- ---------------------------------------------------------------- 3. ÚNICA validación de una ficha
CREATE OR REPLACE FUNCTION privado.validar_persona(p_datos jsonb, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  errores jsonb := '[]'::jsonb;
  k text;
  v_nombres text := privado.texto(p_datos ->> 'nombres');
  v_tipo_doc text := p_datos ->> 'tipo_documento';
  v_doc text := privado.texto(p_datos ->> 'documento');
  v_correo text := lower(privado.texto(p_datos ->> 'correo'));
BEGIN
  -- Solo los datos de la ficha (nada más entra por aquí).
  FOR k IN SELECT jsonb_object_keys(p_datos) LOOP
    IF k NOT IN ('nombres', 'cargo', 'departamento_id', 'tipo_personal', 'regimen_id', 'horario_id',
                 'fecha_ingreso', 'tipo_documento', 'documento', 'correo') THEN
      errores := errores || privado.err(k, 'CAMPO_REQUERIDO');
    END IF;
  END LOOP;

  -- Nombres
  IF v_nombres IS NULL THEN errores := errores || privado.err('nombres', 'CAMPO_REQUERIDO');
  ELSIF length(v_nombres) < 3 OR length(v_nombres) > 120 OR v_nombres !~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ''’. -]+$' THEN
    errores := errores || privado.err('nombres', 'DATO_INVALIDO');
  END IF;

  -- Documento
  IF v_tipo_doc IS NULL OR v_tipo_doc NOT IN ('cedula', 'pasaporte') THEN
    errores := errores || privado.err('tipo_documento', 'CAMPO_REQUERIDO');
  END IF;
  IF v_doc IS NULL THEN
    errores := errores || privado.err('documento', 'CAMPO_REQUERIDO');
  ELSIF v_tipo_doc = 'cedula' AND NOT public.sitap_cedula_valida(v_doc) THEN
    errores := errores || privado.err('documento', 'CEDULA_INVALIDA');
  ELSIF v_tipo_doc = 'pasaporte' AND v_doc !~ '^[A-Za-z0-9]{8,13}$' THEN
    errores := errores || privado.err('documento', 'DATO_INVALIDO');
  ELSIF EXISTS (SELECT 1 FROM public.empleados_sensibles s WHERE s.documento = v_doc AND s.empleado_id IS DISTINCT FROM p_empleado_id) THEN
    errores := errores || privado.err('documento', 'DOCUMENTO_DUPLICADO');
  END IF;

  -- Correo (opcional; si viene, bien escrito y de una sola persona)
  IF v_correo IS NOT NULL THEN
    IF v_correo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(v_correo) > 254 THEN
      errores := errores || privado.err('correo', 'DATO_INVALIDO');
    ELSIF EXISTS (SELECT 1 FROM public.empleados_sensibles s
                   WHERE lower(s.correo) = v_correo AND s.empleado_id IS DISTINCT FROM p_empleado_id) THEN
      errores := errores || privado.err('correo', 'CORREO_DUPLICADO');
    END IF;
  END IF;

  -- Puesto: cada dato debe existir y estar activo en su catálogo
  IF privado.texto(p_datos ->> 'cargo') IS NULL THEN errores := errores || privado.err('cargo', 'CAMPO_REQUERIDO');
  ELSIF NOT EXISTS (SELECT 1 FROM public.cargos c WHERE c.nombre = privado.texto(p_datos ->> 'cargo') AND c.activo) THEN
    errores := errores || privado.err('cargo', 'FUERA_DE_CATALOGO');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.id = privado.uuid_texto(p_datos ->> 'departamento_id') AND d.activo) THEN
    errores := errores || privado.err('departamento_id', 'FUERA_DE_CATALOGO');
  END IF;
  IF coalesce(p_datos ->> 'tipo_personal', '') NOT IN ('operativo', 'administrativo') THEN
    errores := errores || privado.err('tipo_personal', 'CAMPO_REQUERIDO');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.regimenes r WHERE r.id = privado.uuid_texto(p_datos ->> 'regimen_id') AND r.activo) THEN
    errores := errores || privado.err('regimen_id', 'FUERA_DE_CATALOGO');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.horarios h WHERE h.id = privado.uuid_texto(p_datos ->> 'horario_id') AND h.activo) THEN
    errores := errores || privado.err('horario_id', 'FUERA_DE_CATALOGO');
  END IF;

  -- Fecha de ingreso
  IF privado.texto(p_datos ->> 'fecha_ingreso') IS NULL THEN errores := errores || privado.err('fecha_ingreso', 'CAMPO_REQUERIDO');
  ELSIF privado.fecha_texto(p_datos ->> 'fecha_ingreso') IS NULL THEN errores := errores || privado.err('fecha_ingreso', 'FECHAS_INVALIDAS');
  END IF;
  RETURN errores;
END $function$;

-- ---------------------------------------------------------------- 4. Guardar una ficha (alta o edición)
CREATE OR REPLACE FUNCTION privado.guardar_funcionario(p_datos jsonb, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  errores jsonb;
  eid uuid;
  v_codigo text;
  v_dep public.departamentos;
  v_doc text := privado.texto(p_datos ->> 'documento');
BEGIN
  PERFORM public.sitap_exigir(true);
  PERFORM set_config('sitap.rpc', '1', true);
  IF p_empleado_id IS NOT NULL AND NOT public.sitap_visible(p_empleado_id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;

  errores := privado.validar_persona(p_datos, p_empleado_id);
  IF jsonb_array_length(errores) > 0 THEN
    RAISE EXCEPTION '%', errores -> 0 ->> 'codigo' USING DETAIL = jsonb_build_object('campo', errores -> 0 ->> 'campo')::text;
  END IF;

  SELECT * INTO v_dep FROM public.departamentos WHERE id = (p_datos ->> 'departamento_id')::uuid;
  PERFORM pg_advisory_xact_lock(884421);
  IF p_empleado_id IS NULL THEN
    SELECT 'BCL-' || lpad((coalesce(max(substring(codigo FROM '[0-9]+$')::int), 0) + 1)::text, 3, '0') INTO v_codigo FROM public.empleados;
    INSERT INTO public.empleados(codigo, nombres, identificacion, cargo, departamento, departamento_id, tipo_personal,
                                 regimen_id, horario_id, fecha_ingreso)
    VALUES (v_codigo, privado.texto(p_datos ->> 'nombres'), v_doc, privado.texto(p_datos ->> 'cargo'), v_dep.nombre, v_dep.id,
            p_datos ->> 'tipo_personal', (p_datos ->> 'regimen_id')::uuid, (p_datos ->> 'horario_id')::uuid,
            privado.fecha_texto(p_datos ->> 'fecha_ingreso'))
    RETURNING id INTO eid;
  ELSE
    eid := p_empleado_id;
    UPDATE public.empleados
       SET nombres = privado.texto(p_datos ->> 'nombres'), cargo = privado.texto(p_datos ->> 'cargo'),
           departamento_id = v_dep.id, tipo_personal = p_datos ->> 'tipo_personal',
           regimen_id = (p_datos ->> 'regimen_id')::uuid, horario_id = (p_datos ->> 'horario_id')::uuid,
           fecha_ingreso = privado.fecha_texto(p_datos ->> 'fecha_ingreso'), updated_at = now()
     WHERE id = eid;
  END IF;
  INSERT INTO public.empleados_sensibles(empleado_id, tipo_documento, documento, correo)
  VALUES (eid, p_datos ->> 'tipo_documento', v_doc, lower(privado.texto(p_datos ->> 'correo')))
  ON CONFLICT (empleado_id) DO UPDATE
     SET tipo_documento = excluded.tipo_documento, documento = excluded.documento, requiere_revision = false,
         -- El correo no se borra con una celda vacía y, si la persona ya tiene cuenta, no se cambia desde la ficha ni desde el Excel
         -- (el correo de ingreso lo cambia el Administrador).
         correo = CASE WHEN EXISTS (SELECT 1 FROM public.empleados q WHERE q.id = eid AND q.usuario_id IS NOT NULL)
                       THEN public.empleados_sensibles.correo
                       ELSE coalesce(excluded.correo, public.empleados_sensibles.correo) END;
  RETURN public.ficha_personal(eid);
EXCEPTION WHEN unique_violation THEN
  -- Otra persona guardó el mismo documento en el mismo instante.
  RAISE EXCEPTION 'DOCUMENTO_DUPLICADO' USING DETAIL = jsonb_build_object('campo', 'documento')::text;
END $function$;

-- ---------------------------------------------------------------- 5. Importación de personal: solo con la plantilla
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
  RETURN resultado;
END $function$;

CREATE OR REPLACE FUNCTION privado.confirmar_importacion_personal(
  p_filas jsonb, p_sobrescribir_existentes boolean DEFAULT false, p_archivo text DEFAULT NULL::text)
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

-- ---------------------------------------------------------------- 6. Importación de timbres: misma plantilla estricta, errores por columna
CREATE OR REPLACE FUNCTION privado.previsualizar_importacion_timbres(p_filas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  columnas text[] := ARRAY['codigo', 'fecha', 'hora', 'tipo'];
  resultado jsonb;
BEGIN
  PERFORM public.sitap_exigir(true);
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
           privado.fecha_texto(t.item ->> 'fecha') AS fecha,
           privado.hora_texto(t.item ->> 'hora') AS hora,
           CASE privado.clave_texto(t.item ->> 'tipo')
             WHEN 'entrada' THEN 'entrada'
             WHEN 'salida' THEN 'salida'
             WHEN 'salida al almuerzo' THEN 'salida_almuerzo' WHEN 'salida_almuerzo' THEN 'salida_almuerzo'
             WHEN 'regreso del almuerzo' THEN 'regreso_almuerzo' WHEN 'regreso_almuerzo' THEN 'regreso_almuerzo'
           END AS tipo
      FROM jsonb_array_elements(p_filas) WITH ORDINALITY AS t(item, ord)
  ), con_persona AS (
    SELECT b.*, e.id AS eid, e.nombres,
           CASE WHEN b.fecha IS NOT NULL AND b.hora IS NOT NULL THEN (b.fecha + b.hora) AT TIME ZONE 'America/Guayaquil' END AS momento
      FROM base b
      LEFT JOIN public.empleados e ON privado.clave_texto(e.codigo) = privado.clave_texto(b.codigo) AND e.activo
                                   AND e.tipo_personal = 'administrativo'  -- solo el personal administrativo timbra
  ), evaluadas AS (
    SELECT c.*,
           (CASE WHEN c.eid IS NULL THEN privado.err('codigo', 'FUERA_DE_CATALOGO') ELSE '[]'::jsonb END)
           || (CASE WHEN c.fecha IS NULL THEN privado.err('fecha', 'FECHAS_INVALIDAS') ELSE '[]'::jsonb END)
           || (CASE WHEN c.hora IS NULL THEN privado.err('hora', 'FECHAS_INVALIDAS') ELSE '[]'::jsonb END)
           || (CASE WHEN c.tipo IS NULL THEN privado.err('tipo', 'FUERA_DE_CATALOGO') ELSE '[]'::jsonb END)
           || (CASE WHEN c.momento IS NOT NULL AND c.tipo IS NOT NULL AND c.eid IS NOT NULL
                     AND (EXISTS (SELECT 1 FROM public.timbres t WHERE t.empleado_id = c.eid AND t.momento = c.momento AND t.tipo = c.tipo AND NOT t.anulado)
                          OR count(*) OVER (PARTITION BY c.eid, c.momento, c.tipo) > 1)
                    THEN privado.err('fecha', 'TIMBRE_DUPLICADO') ELSE '[]'::jsonb END) AS errores
      FROM con_persona c
  )
  SELECT jsonb_build_object(
           'total', count(*),
           'correctas', count(*) FILTER (WHERE jsonb_array_length(v.errores) = 0),
           'con_error', count(*) FILTER (WHERE jsonb_array_length(v.errores) > 0),
           'filas', coalesce(jsonb_agg(jsonb_build_object(
                      'fila', v.fila, 'codigo', v.codigo, 'nombres', v.nombres, 'momento', v.momento, 'tipo', v.tipo,
                      'estado', CASE WHEN jsonb_array_length(v.errores) > 0 THEN 'error' ELSE 'correcta' END,
                      'errores', v.errores, 'empleado_id', v.eid) ORDER BY v.fila), '[]'::jsonb))
    INTO resultado
    FROM evaluadas v;
  RETURN resultado;
END $function$;

-- ---------------------------------------------------------------- 7. Lista de personal: búsqueda por documento, sin comodines, y quién no tiene acceso
CREATE OR REPLACE FUNCTION privado.listar_personal(
  p_buscar text DEFAULT ''::text, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0,
  p_departamento_id uuid DEFAULT NULL::uuid, p_estado text DEFAULT NULL::text, p_mostrar_ejemplo boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  buscado text := lower(btrim(coalesce(p_buscar, '')));
BEGIN
  PERFORM public.sitap_exigir();
  RETURN (
    WITH visibles AS (
      SELECT e.*
        FROM public.empleados e
       WHERE public.sitap_visible(e.id)
         AND (NOT e.es_ejemplo OR (p_mostrar_ejemplo AND public.sitap_rol() = 'administrador'))
         AND (p_departamento_id IS NULL OR e.departamento_id = p_departamento_id)
         AND (p_estado IS NULL OR e.estado = p_estado)
         AND (buscado = ''
              OR strpos(lower(e.nombres), buscado) > 0
              OR strpos(lower(e.codigo), buscado) > 0
              -- el documento solo lo buscan Talento Humano y el Administrador (el Jefe no ve documentos)
              OR (public.sitap_th() AND EXISTS (SELECT 1 FROM public.empleados_sensibles s
                                                 WHERE s.empleado_id = e.id AND strpos(lower(s.documento), buscado) > 0)))
    )
    SELECT jsonb_build_object(
             'total', (SELECT count(*) FROM visibles),
             'filas', coalesce((SELECT jsonb_agg(x) FROM (
                         SELECT e.id, e.codigo, e.nombres, e.cargo, e.tipo_personal, e.estado, e.activo, e.es_ejemplo,
                                e.departamento_id, d.nombre AS departamento, h.nombre AS horario, e.fecha_ingreso,
                                (e.usuario_id IS NOT NULL) AS tiene_acceso
                           FROM visibles e
                           LEFT JOIN public.departamentos d ON d.id = e.departamento_id
                           LEFT JOIN public.horarios h ON h.id = e.horario_id
                          ORDER BY e.codigo
                          LIMIT least(greatest(p_limite, 1), 5000) OFFSET greatest(p_desplazamiento, 0)) x), '[]'::jsonb)));
END $function$;

-- ---------------------------------------------------------------- 8. «Ya existe»: al escribir el documento
CREATE OR REPLACE FUNCTION privado.persona_por_documento(p_documento text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE r jsonb;
BEGIN
  PERFORM public.sitap_exigir(true);
  SELECT jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nombres', e.nombres, 'activo', e.activo) INTO r
    FROM public.empleados_sensibles s JOIN public.empleados e ON e.id = s.empleado_id
   WHERE s.documento = privado.texto(p_documento);
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.persona_por_documento(p_documento text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.persona_por_documento(p_documento) $function$;

REVOKE ALL ON FUNCTION privado.texto(text), privado.clave_texto(text), privado.fecha_texto(text), privado.hora_texto(text),
  privado.uuid_texto(text), privado.err(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.texto(text), privado.clave_texto(text), privado.fecha_texto(text), privado.hora_texto(text),
  privado.uuid_texto(text), privado.err(text, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION privado.normalizar_persona(jsonb), privado.validar_persona(jsonb, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION privado.persona_por_documento(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.persona_por_documento(text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.persona_por_documento(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.persona_por_documento(text) TO authenticated;
