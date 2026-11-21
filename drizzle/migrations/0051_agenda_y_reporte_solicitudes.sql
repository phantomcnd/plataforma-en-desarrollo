-- 0051 Agenda y reporte de solicitudes de raíz (hallazgos del 21/11/2026, contra REGLAS-NEGOCIO §7.1 y §9).
-- Qué estaba mal (verificado en el texto final de las funciones):
--   - `agenda_mes` mezclaba las justificaciones (que también son solicitudes desde 0034) con vacaciones y permisos; por eso el «quién está ausente hoy»
--     del Jefe contaba una justificación aprobada como una ausencia. REGLAS §7.1: la agenda muestra vacaciones y permisos pendientes y aprobados.
--   - `reporte_solicitudes` solo llamaba a `listar_solicitudes`: sin departamento, sin quién aprobó primero ni quién dio la aprobación final,
--     que son las columnas que pide REGLAS §9.
-- Cambios (idempotente; no borra nada; no toca `auth`; no cambia tablas):
--   1. privado.agenda_mes: sin justificaciones; trae el número y el nombre del tipo de permiso; una sola consulta para total y filas.
--   2. privado.reporte_solicitudes: número, código, nombres, departamento, tipo, desde, hasta (con la hora si la solicitud la tiene), duración, estado, quién aprobó primero y quién dio la final.
-- Reversa: restaurar agenda_mes (0020) y reporte_solicitudes (0023).

CREATE OR REPLACE FUNCTION privado.agenda_mes(p_desde date, p_hasta date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir();
  RETURN (
    WITH en_el_mes AS (
      SELECT s.*
        FROM public.solicitudes s
       WHERE public.sitap_visible(s.empleado_id)
         AND NOT s.es_ejemplo
         AND s.tipo <> 'justificacion'
         AND s.estado_v2 IN ('pendiente', 'aprobada_jefe', 'aprobada')
         AND s.fecha_desde <= p_hasta AND s.fecha_hasta >= p_desde
    )
    SELECT jsonb_build_object(
             'total', (SELECT count(*) FROM en_el_mes),
             'filas', coalesce((SELECT jsonb_agg(x) FROM (
                         SELECT s.id, s.numero, e.nombres, s.tipo, tp.nombre AS tipo_permiso, s.fecha_desde, s.fecha_hasta,
                                s.hora_desde, s.hora_hasta,
                                s.estado_v2 AS estado, r.nombres AS reemplazo
                           FROM en_el_mes s
                           JOIN public.empleados e ON e.id = s.empleado_id
                           LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
                           LEFT JOIN public.empleados r ON r.id = s.reemplazo_id
                          ORDER BY s.fecha_desde, e.nombres) x), '[]'::jsonb)));
END $function$;

CREATE OR REPLACE FUNCTION privado.reporte_solicitudes(p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  RETURN (
    WITH visibles AS (
      SELECT s.* FROM public.solicitudes s
       WHERE NOT s.es_ejemplo AND public.sitap_visible(s.empleado_id)
    )
    SELECT jsonb_build_object(
             'total', (SELECT count(*) FROM visibles),
             'filas', coalesce((SELECT jsonb_agg(x) FROM (
                 SELECT s.numero, e.codigo, e.nombres, d.nombre AS departamento, s.tipo, tp.nombre AS tipo_permiso,
                        to_char(s.fecha_desde, 'DD/MM/YYYY') || coalesce(' ' || to_char(s.hora_desde, 'HH24:MI'), '') AS desde,
                        to_char(s.fecha_hasta, 'DD/MM/YYYY') || coalesce(' ' || to_char(s.hora_hasta, 'HH24:MI'), '') AS hasta,
                        CASE WHEN s.tipo = 'justificacion' THEN ''
                             ELSE replace(rtrim(rtrim(s.cantidad::numeric(10, 2)::text, '0'), '.'), '.', ',')
                                  || CASE WHEN s.unidad = 'horas' THEN CASE WHEN s.cantidad = 1 THEN ' hora' ELSE ' horas' END
                                          ELSE CASE WHEN s.cantidad = 1 THEN ' día' ELSE ' días' END END
                        END AS duracion,
                        s.estado_v2 AS estado,
                        coalesce(pr.nombre, '') AS aprobo_primero,
                        coalesce(fi.nombre, '') AS aprobo_final
                   FROM visibles s
                   JOIN public.empleados e ON e.id = s.empleado_id
                   LEFT JOIN public.departamentos d ON d.id = s.departamento_id
                   LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
                   LEFT JOIN LATERAL (
                     SELECT coalesce(a.nombres, 'Cuenta del sistema') AS nombre
                       FROM public.solicitud_pasos p LEFT JOIN public.empleados a ON a.usuario_id = p.decidido_por
                      WHERE p.solicitud_id = s.id AND p.etapa = 'primera' AND p.decision = 'aprobada'
                      ORDER BY p.decidido_en DESC LIMIT 1) pr ON true
                   LEFT JOIN LATERAL (
                     SELECT coalesce(a.nombres, 'Cuenta del sistema') AS nombre
                       FROM public.solicitud_pasos p LEFT JOIN public.empleados a ON a.usuario_id = p.decidido_por
                      WHERE p.solicitud_id = s.id AND p.etapa = 'final' AND p.decision = 'aprobada'
                      ORDER BY p.decidido_en DESC LIMIT 1) fi ON true
                  ORDER BY s.created_at DESC
                  LIMIT least(p_limite, 5000) OFFSET greatest(p_desplazamiento, 0)) x), '[]'::jsonb)));
END $function$;
