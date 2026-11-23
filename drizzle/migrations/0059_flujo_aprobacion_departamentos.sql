-- 0059 Vista «Flujo de aprobación» y mover personas o jefes arrastrando (decisión del dueño, 23/11/2026).
-- El flujo no cambia (ya es así desde la 0018): 1. la persona pide → 2. el jefe de su departamento da la primera aprobación →
-- 3. cualquier cuenta con rol Talento Humano (o el Administrador) da la final. Lo nuevo es verlo y ordenarlo en una sola pantalla:
--   - se arrastra una persona a otro departamento (cambia su departamento), o
--   - al lugar de «Jefe» de un departamento (pasa a aprobar ese departamento; también se muda a él si estaba en otro), o
--   - el jefe se arrastra a la lista de su propio departamento (deja de ser jefe; el departamento queda «Sin jefe»).
-- Para ser jefe la cuenta debe tener el rol «Jefe» (regla de siempre de guardar_catalogo; el rol lo da el Administrador en Cuentas).
-- Las solicitudes pendientes toman la ruta nueva solas (disparadores tanda_ruta_persona / tanda_ruta_departamento de la 0032).
-- Cambio (idempotente; no borra nada; no toca `auth` ni tablas):
--   1. privado/public.flujo_aprobacion(): departamentos activos con su jefe y su gente, personas sin departamento y quiénes dan la
--      aprobación final. Solo Talento Humano y el Administrador.
--   2. privado/public.mover_a_departamento(p_empleado_id, p_departamento_id, p_como_jefe): el cambio, con su historial.
-- Reversa: las funciones nuevas pueden quedar sin usar; los cambios hechos quedan en `historial`.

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
      SELECT e.id, e.codigo, e.nombres, e.cargo, e.departamento_id, coalesce(r.role::text, '') AS rol
        FROM public.empleados e
        LEFT JOIN public.user_roles r ON r.user_id = e.usuario_id
       WHERE e.activo AND (NOT e.es_ejemplo OR v_admin)
    )
    SELECT jsonb_build_object(
      'departamentos', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
                 'id', d.id, 'nombre', d.nombre,
                 'jefe', (SELECT jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombres', p.nombres, 'cargo', p.cargo, 'rol', p.rol)
                            FROM personas p WHERE p.id = d.jefe_id),
                 'personas', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombres', p.nombres,
                                                                           'cargo', p.cargo, 'rol', p.rol) ORDER BY p.nombres)
                                         FROM personas p
                                        WHERE p.departamento_id = d.id AND p.id IS DISTINCT FROM d.jefe_id), '[]'::jsonb))
               ORDER BY d.nombre)
          FROM public.departamentos d WHERE d.activo), '[]'::jsonb),
      'sin_departamento', coalesce((
        SELECT jsonb_agg(jsonb_build_object('id', p.id, 'codigo', p.codigo, 'nombres', p.nombres, 'cargo', p.cargo, 'rol', p.rol)
                         ORDER BY p.nombres)
          FROM personas p
         WHERE p.departamento_id IS NULL
            OR NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.id = p.departamento_id AND d.activo)), '[]'::jsonb),
      'aprobacion_final', coalesce((
        SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nombres', p.nombres, 'rol', p.rol) ORDER BY p.rol DESC, p.nombres)
          FROM personas p WHERE p.rol IN ('talento_humano', 'administrador')), '[]'::jsonb)));
END $function$;

CREATE OR REPLACE FUNCTION privado.mover_a_departamento(p_empleado_id uuid, p_departamento_id uuid, p_como_jefe boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  e public.empleados;
  d public.departamentos;
BEGIN
  PERFORM public.sitap_exigir(true);
  SELECT * INTO e FROM public.empleados WHERE id = p_empleado_id FOR UPDATE;
  IF e.id IS NULL OR NOT public.sitap_visible(e.id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF NOT e.activo THEN RAISE EXCEPTION 'CUENTA_INACTIVA'; END IF;
  SELECT * INTO d FROM public.departamentos WHERE id = p_departamento_id AND activo FOR UPDATE;
  IF d.id IS NULL THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO' USING DETAIL = jsonb_build_object('campo', 'departamento_id')::text; END IF;
  IF p_como_jefe AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = e.usuario_id AND r.role = 'jefe') THEN
    RAISE EXCEPTION 'JEFE_SIN_ROL';
  END IF;

  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo',
    CASE WHEN p_como_jefe THEN 'Asignado como jefe de ' || d.nombre || ' desde «Flujo de aprobación»'
         ELSE 'Cambio a ' || d.nombre || ' desde «Flujo de aprobación»' END, true);
  IF e.departamento_id IS DISTINCT FROM d.id THEN
    -- Si era jefe de su departamento anterior, ese departamento queda sin jefe (disparador de la ruta).
    UPDATE public.empleados SET departamento_id = d.id, departamento = d.nombre, updated_at = now() WHERE id = e.id;
  END IF;
  IF p_como_jefe AND d.jefe_id IS DISTINCT FROM e.id THEN
    UPDATE public.departamentos SET jefe_id = e.id WHERE id = d.id;
  ELSIF NOT p_como_jefe AND d.jefe_id = e.id THEN
    -- El jefe pasa a la lista de su departamento: deja de ser jefe.
    UPDATE public.departamentos SET jefe_id = NULL WHERE id = d.id;
  END IF;
  RETURN jsonb_build_object('empleado_id', e.id, 'departamento_id', d.id, 'como_jefe', p_como_jefe);
END $function$;

CREATE OR REPLACE FUNCTION public.flujo_aprobacion()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.flujo_aprobacion() $function$;

CREATE OR REPLACE FUNCTION public.mover_a_departamento(p_empleado_id uuid, p_departamento_id uuid, p_como_jefe boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 VOLATILE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT * FROM privado.mover_a_departamento(p_empleado_id, p_departamento_id, p_como_jefe) $function$;

REVOKE ALL ON FUNCTION privado.flujo_aprobacion(), privado.mover_a_departamento(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.flujo_aprobacion(), privado.mover_a_departamento(uuid, uuid, boolean) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.flujo_aprobacion(), public.mover_a_departamento(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.flujo_aprobacion(), public.mover_a_departamento(uuid, uuid, boolean) TO authenticated;
