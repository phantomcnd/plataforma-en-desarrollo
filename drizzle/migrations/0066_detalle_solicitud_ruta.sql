-- 0066 Detalle de la solicitud: fecha de envío y nombre del jefe a quien le toca (decisión del dueño, 23/11/2026).
-- La línea de tiempo del detalle (como la «Ruta de solicitud» de Latacunga) necesita dos datos que el servidor no daba:
--   - enviada_en: cuándo se envió la solicitud (solicitudes.created_at), para el primer paso «Solicitud enviada».
--   - jefe_nombre: nombre del jefe del departamento de la persona, solo mientras la solicitud espera su primera
--     aprobación (estado pendiente y requiere_primera); en cualquier otro caso, nulo.
-- Cambio (idempotente; no borra nada; no toca `auth` ni permisos): reescribe completa privado.detalle_solicitud (misma firma,
-- mismas claves de antes más estas dos; la envoltura public.detalle_solicitud no cambia). No cambia ningún dato.
-- Reversa: volver a aplicar privado.detalle_solicitud de la 0047.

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
