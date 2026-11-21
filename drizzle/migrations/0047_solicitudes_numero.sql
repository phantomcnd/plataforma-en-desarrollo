-- 0047 Número por solicitud (decisión del dueño, 21/11/2026): cada solicitud lleva un número consecutivo («SOL-00001») para citarla.
-- Se copia la idea de Latacunga (`numero` del permiso, PermisosEmpleados::store); aquí es la propia tabla la que lo asigna, sin disparadores.
-- Cambios (todo idempotente; no borra nada; no toca `auth`):
--   1. Secuencia `public.solicitudes_numero_seq` y columna `solicitudes.numero`.
--   2. Se numeran las solicitudes que ya existen, en el orden en que se crearon (una sola vez; si ya tienen número no se tocan).
--   3. La columna toma su número sola al insertar (DEFAULT), es obligatoria y única.
--   4. `listar_solicitudes`, `bandeja_aprobacion` y `detalle_solicitud` devuelven `numero`, el nombre del permiso y las horas de salida y regreso (se reescriben completas, sin parches).
-- Reversa: las funciones se restauran con el texto de 0019/0035/0039; la columna y la secuencia pueden quedar sin usar (no se borran).

CREATE SEQUENCE IF NOT EXISTS public.solicitudes_numero_seq;
ALTER TABLE public.solicitudes ADD COLUMN IF NOT EXISTS numero text;

DO $mig$
BEGIN
  IF EXISTS (SELECT 1 FROM public.solicitudes WHERE numero IS NULL) THEN
    PERFORM set_config('sitap.rpc', '1', true);
    PERFORM set_config('sitap.motivo', 'Numeración de las solicitudes existentes', true);
    WITH base AS (
      SELECT coalesce(max(substring(numero FROM '[0-9]+$')::int), 0) AS b FROM public.solicitudes WHERE numero IS NOT NULL
    ), orden AS (
      SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.solicitudes WHERE numero IS NULL
    )
    UPDATE public.solicitudes s
       SET numero = 'SOL-' || lpad((base.b + orden.rn)::text, 5, '0')
      FROM orden, base
     WHERE s.id = orden.id;
  END IF;
  -- La secuencia sigue desde el último número usado (si no hay solicitudes, empieza en 1).
  PERFORM setval('public.solicitudes_numero_seq',
                 greatest((SELECT coalesce(max(substring(numero FROM '[0-9]+$')::int), 0) FROM public.solicitudes), 1),
                 EXISTS (SELECT 1 FROM public.solicitudes));
END $mig$;

ALTER TABLE public.solicitudes
  ALTER COLUMN numero SET DEFAULT ('SOL-' || lpad(nextval('public.solicitudes_numero_seq')::text, 5, '0'));
ALTER TABLE public.solicitudes ALTER COLUMN numero SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS solicitudes_numero_unico ON public.solicitudes (numero);

CREATE OR REPLACE FUNCTION privado.listar_solicitudes(
  p_propias boolean DEFAULT false, p_estado text DEFAULT NULL::text, p_tipo text DEFAULT NULL::text,
  p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_mostrar_ejemplo boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE filas jsonb; n bigint;
BEGIN
  PERFORM public.sitap_exigir();
  WITH visibles AS (
    SELECT s.*
      FROM public.solicitudes s
     WHERE public.sitap_visible(s.empleado_id)
       AND (NOT p_propias OR s.empleado_id = public.sitap_ficha())
       AND (NOT s.es_ejemplo OR (p_mostrar_ejemplo AND public.sitap_rol() = 'administrador'))
       AND (p_estado IS NULL OR s.estado_v2 = p_estado)
       AND (p_tipo IS NULL OR s.tipo = p_tipo)
  )
  SELECT (SELECT count(*) FROM visibles),
         coalesce((SELECT jsonb_agg(x) FROM (
           SELECT s.id, s.numero, s.empleado_id, e.nombres, s.tipo, tp.nombre AS tipo_permiso, s.fecha_desde, s.fecha_hasta,
                  s.hora_desde, s.hora_hasta, s.cantidad, s.unidad,
                  s.estado_v2 AS estado, s.sin_jefe, s.es_ejemplo, s.created_at AS enviada_el,
                  (s.estado_v2 = 'aprobada' AND s.fecha_hasta < (now() AT TIME ZONE 'America/Guayaquil')::date) AS ya_gozada
             FROM visibles s JOIN public.empleados e ON e.id = s.empleado_id
             LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
            ORDER BY s.created_at DESC
            LIMIT least(p_limite, 5000) OFFSET p_desplazamiento) x), '[]')
    INTO n, filas;
  RETURN jsonb_build_object('filas', filas, 'total', n);
END $function$;

CREATE OR REPLACE FUNCTION privado.bandeja_aprobacion(
  p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_incluir_suplencia boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE filas jsonb; n bigint;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  WITH por_decidir AS (
    SELECT s.*
      FROM public.solicitudes s
     WHERE NOT s.es_ejemplo
       AND 'aprobar' = ANY(public.sitap_acciones(s.id))
       AND (p_incluir_suplencia OR NOT public.sitap_th() OR NOT s.requiere_primera OR s.estado_v2 = 'aprobada_jefe')
  )
  SELECT (SELECT count(*) FROM por_decidir),
         coalesce((SELECT jsonb_agg(x) FROM (
           SELECT s.id, s.numero, e.nombres, s.tipo, tp.nombre AS tipo_permiso, s.fecha_desde, s.fecha_hasta,
                  s.hora_desde, s.hora_hasta, s.cantidad, s.unidad,
                  s.estado_v2 AS estado, s.sin_jefe, s.created_at AS enviada_el
             FROM por_decidir s JOIN public.empleados e ON e.id = s.empleado_id
             LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
            ORDER BY s.created_at
            LIMIT p_limite OFFSET p_desplazamiento) x), '[]')
    INTO n, filas;
  RETURN jsonb_build_object('filas', filas, 'total', n);
END $function$;

CREATE OR REPLACE FUNCTION privado.detalle_solicitud(p_solicitud_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.solicitudes; resultado jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  SELECT * INTO s FROM public.solicitudes WHERE id = p_solicitud_id;
  IF s.id IS NULL OR NOT public.sitap_visible(s.empleado_id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  resultado := jsonb_build_object(
    'id', s.id,
    'numero', s.numero,
    'planificacion_id', s.planificacion_id,
    'empleado_id', s.empleado_id,
    'nombres', (SELECT nombres FROM public.empleados WHERE id = s.empleado_id),
    'tipo', s.tipo,
    'tipo_permiso', (SELECT nombre FROM public.tipos_permiso WHERE id = s.tipo_permiso_id),
    'fecha_desde', s.fecha_desde,
    'fecha_hasta', s.fecha_hasta,
    'hora_desde', s.hora_desde,
    'hora_hasta', s.hora_hasta,
    'cantidad', s.cantidad,
    'unidad', s.unidad,
    'estado', s.estado_v2,
    'motivo', s.motivo,
    'motivo_resolucion', s.motivo_resolucion,
    'destino', s.destino,
    'adjunto_path', s.adjunto_path,
    'sin_jefe', s.sin_jefe,
    'sin_aprobador', privado.sin_aprobador(s.id),
    'requiere_primera', s.requiere_primera,
    'ya_gozada', s.estado_v2 = 'aprobada' AND s.fecha_hasta < (now() AT TIME ZONE 'America/Guayaquil')::date,
    'reemplazo', (SELECT nombres FROM public.empleados WHERE id = s.reemplazo_id),
    'acciones', public.sitap_acciones(s.id),
    'pasos', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'etapa', p.etapa, 'decision', p.decision,
               'nombre', coalesce(e.nombres, CASE WHEN i.correo IS NOT NULL THEN 'Cuenta del sistema' END, 'No registrado'),
               'fecha', p.decidido_en, 'motivo', p.motivo) ORDER BY p.decidido_en), '[]')
        FROM public.solicitud_pasos p
        LEFT JOIN public.empleados e ON e.usuario_id = p.decidido_por
        LEFT JOIN public.invitaciones i ON i.user_id = p.decidido_por
       WHERE p.solicitud_id = s.id));
  IF public.sitap_th() OR s.empleado_id = public.sitap_ficha() THEN
    resultado := resultado || jsonb_build_object('saldo', public.saldo_vacaciones(s.empleado_id));
  END IF;
  RETURN resultado;
END $function$;
