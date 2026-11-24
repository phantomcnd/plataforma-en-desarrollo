-- 0070 Aprobaciones más claras: datos que la pantalla necesita y lista exacta de quien da la aprobación final
-- (decisión del dueño, 24/11/2026: «sí, hazlo», respuesta a la auditoría de UI, guardado y aprobaciones). Tres funciones de lectura:
--   1. privado.bandeja_aprobacion: cada fila trae `requiere_primera`, para que la confirmación diga si la solicitud «pasará a Talento
--      Humano» (primera aprobación) o «quedará Aprobada» (aprobación final), sin adivinarlo por el estado.
--   2. privado.detalle_solicitud: cada paso trae `como_suplente` (la primera aprobación la dio Talento Humano o el Administrador en
--      lugar del jefe), para que la línea de tiempo lo diga («En lugar del jefe»). El estado técnico `aprobada_jefe` no cambia.
--   3. privado.flujo_aprobacion: «Aprobación final» se arma desde las cuentas con los mismos criterios de privado.sin_aprobador
--      (cuenta activa; Administrador siempre; Talento Humano con ficha activa; sin filtrar fichas de ejemplo, igual que sin_aprobador). Antes salía de las fichas y omitía a un Administrador
--      sin ficha, así que la pantalla podía decir que nadie da la aprobación final.
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas, datos ni permisos): reescribe completas las tres funciones (misma firma;
-- texto de la 0047, la 0066 y la 0062 con solo estas líneas cambiadas; las envolturas public.* no cambian). No cambia ningún dato.
-- Orden: va DESPUÉS de la 0069.
-- Reversa: volver a aplicar privado.bandeja_aprobacion de la 0047, privado.detalle_solicitud de la 0066 y privado.flujo_aprobacion de la 0062.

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
                  s.estado_v2 AS estado, s.sin_jefe, s.requiere_primera, s.created_at AS enviada_el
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
    'enviada_en', s.created_at,
    'jefe_nombre', CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN (
        SELECT j.nombres
          FROM public.empleados e
          JOIN public.departamentos d ON d.id = e.departamento_id
          JOIN public.empleados j ON j.id = d.jefe_id
         WHERE e.id = s.empleado_id) END,
    'ya_gozada', s.estado_v2 = 'aprobada' AND s.fecha_hasta < (now() AT TIME ZONE 'America/Guayaquil')::date,
    'reemplazo', (SELECT nombres FROM public.empleados WHERE id = s.reemplazo_id),
    'acciones', public.sitap_acciones(s.id),
    'pasos', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'etapa', p.etapa, 'decision', p.decision,
               'nombre', coalesce(e.nombres, CASE WHEN i.correo IS NOT NULL THEN 'Cuenta del sistema' END, 'No registrado'),
               'fecha', p.decidido_en, 'motivo', p.motivo,
               'como_suplente', p.como_suplente) ORDER BY p.decidido_en), '[]')
        FROM public.solicitud_pasos p
        LEFT JOIN public.empleados e ON e.usuario_id = p.decidido_por
        LEFT JOIN public.invitaciones i ON i.user_id = p.decidido_por
       WHERE p.solicitud_id = s.id));
  IF public.sitap_th() OR s.empleado_id = public.sitap_ficha() THEN
    resultado := resultado || jsonb_build_object('saldo', public.saldo_vacaciones(s.empleado_id));
  END IF;
  RETURN resultado;
END $function$;

CREATE OR REPLACE FUNCTION privado.flujo_aprobacion()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_admin boolean;
BEGIN
  PERFORM public.sitap_exigir();
  IF NOT public.sitap_th() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  v_admin := public.sitap_rol() = 'administrador';
  RETURN (
    WITH personas AS (
      SELECT e.id, e.codigo, e.nombres, e.cargo, e.departamento_id, coalesce(r.role::text, '') AS rol,
             CASE
               WHEN r.user_id IS NOT NULL THEN
                 CASE WHEN EXISTS (SELECT 1 FROM public.invitaciones i WHERE i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada')
                      THEN 'activa' ELSE 'inactiva' END
               WHEN EXISTS (SELECT 1 FROM public.invitaciones i
                             WHERE i.empleado_id = e.id AND i.estado = 'pendiente' AND i.user_id IS NULL AND i.activa)
                    THEN 'sin_ingresar'
               ELSE 'sin_cuenta'
             END AS cuenta
        FROM public.empleados e
        LEFT JOIN public.user_roles r ON r.user_id = e.usuario_id
       WHERE e.activo AND (NOT e.es_ejemplo OR v_admin)
    )
    SELECT jsonb_build_object(
      'departamentos', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
                 'id', d.id, 'nombre', d.nombre,
                 'jefe', (SELECT jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombres', p.nombres, 'cargo', p.cargo,
                                                    'rol', p.rol, 'cuenta', p.cuenta)
                            FROM personas p WHERE p.id = d.jefe_id),
                 'personas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombres', p.nombres,
                                                                           'cargo', p.cargo, 'rol', p.rol, 'cuenta', p.cuenta)
                                                        ORDER BY p.nombres)
                                         FROM personas p
                                        WHERE p.departamento_id = d.id AND p.id IS DISTINCT FROM d.jefe_id), '[]'::jsonb))
               ORDER BY d.nombre)
          FROM public.departamentos d WHERE d.activo), '[]'::jsonb),
      'sin_departamento', coalesce((
        SELECT jsonb_agg(jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombres', p.nombres, 'cargo', p.cargo,
                                            'rol', p.rol, 'cuenta', p.cuenta)
                         ORDER BY p.nombres)
          FROM personas p
         WHERE p.departamento_id IS NULL
            OR NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.id = p.departamento_id AND d.activo)), '[]'::jsonb),
      -- Quién puede dar la aprobación final: EXACTAMENTE las cuentas que cuenta privado.sin_aprobador (0069): cuenta activa y aceptada,
      -- rol Talento Humano o Administrador, el Administrador entra siempre (aunque no tenga ficha), Talento Humano necesita una ficha
      -- activa y nadie con la ficha desactivada. No se filtran las fichas de ejemplo: sin_aprobador tampoco lo hace, y una cuenta que
      -- puede aprobar debe figurar aquí. Se arma desde las cuentas, no desde las fichas.
      'aprobacion_final', coalesce((
        SELECT jsonb_agg(jsonb_build_object('id', a.user_id, 'nombres', a.nombres, 'rol', a.rol) ORDER BY a.rol DESC, a.nombres)
          FROM (
            SELECT r.user_id, r.role::text AS rol,
                   coalesce((SELECT e.nombres FROM public.empleados e WHERE e.usuario_id = r.user_id ORDER BY e.activo DESC LIMIT 1), i.correo) AS nombres
              FROM public.user_roles r
              JOIN public.invitaciones i ON i.user_id = r.user_id AND i.activa AND i.estado = 'aceptada'
             WHERE r.role IN ('talento_humano', 'administrador')
               AND (r.role = 'administrador' OR EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = r.user_id AND a.activo))
               AND NOT EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = r.user_id AND NOT a.activo)) a), '[]'::jsonb)));
END $function$;
