-- 0076 Muestra cargo y departamento de la cuenta propia en el Inicio.
-- El selector de departamentos reutiliza flujo_aprobacion para mostrar el nombre del jefe asignado.
-- No cambia roles ni reglas de aprobación.

CREATE OR REPLACE FUNCTION privado.mi_resumen()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE f uuid; r public.app_role;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF NOT public.sitap_activa() THEN PERFORM privado.activar_cuenta(); END IF;
  IF NOT public.sitap_activa() THEN RETURN jsonb_build_object('estado_cuenta', 'inactiva'); END IF;
  f := public.sitap_ficha();
  r := public.sitap_rol();
  RETURN jsonb_build_object(
    'rol', r,
    'funcionario_id', f,
    'tipo_personal', (SELECT tipo_personal FROM public.empleados WHERE id = f),
    'cargo', (SELECT cargo FROM public.empleados WHERE id = f),
    'departamento', (SELECT coalesce(d.nombre, e.departamento)
                       FROM public.empleados e
                       LEFT JOIN public.departamentos d ON d.id = e.departamento_id
                      WHERE e.id = f),
    'estado_cuenta', CASE WHEN f IS NULL AND r <> 'administrador' THEN 'sin_ficha' ELSE 'ok' END,
    'sin_ficha', f IS NULL,
    'nombre', coalesce((SELECT nombres FROM public.empleados WHERE id = f),
                       (SELECT correo FROM public.invitaciones WHERE user_id = auth.uid())),
    'personal_activo', (SELECT count(*) FROM public.empleados WHERE activo AND NOT es_ejemplo AND public.sitap_visible(id)),
    'pendientes', (SELECT count(*) FROM public.solicitudes
                    WHERE estado_v2 IN ('pendiente', 'aprobada_jefe') AND NOT es_ejemplo AND public.sitap_visible(empleado_id)));
END $function$;
