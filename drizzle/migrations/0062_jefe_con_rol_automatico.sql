-- 0062 Nombrar jefe desde «Flujo de aprobación» sin pasar por «Cuentas y roles» (decisión del dueño, 23/11/2026).
-- Antes: para ser jefe la cuenta ya debía tener el rol «Jefe», que solo daba el Administrador en otra pantalla y con motivo
-- (error JEFE_SIN_ROL). Ahora, en mover_a_departamento (solo Talento Humano y el Administrador):
--   - Al nombrar jefe a una persona con rol «Funcionario», su rol pasa solo a «Jefe».
--   - Quién puede ser jefe (el servidor lo exige, no solo la pantalla): una persona que YA ingresó al sistema, con la cuenta
--     activa y rol Funcionario o Jefe. Es lo mismo que exige la ruta de aprobación (crear_solicitud y recalcular_ruta solo
--     cuentan al jefe que tiene su fila en user_roles, que nace en el primer ingreso: activar_cuenta). Los demás casos tienen
--     su propio error: JEFE_SIN_CUENTA (no tiene cuenta), JEFE_SIN_INGRESO (la cuenta existe pero nunca ingresó),
--     JEFE_CUENTA_INACTIVA (cuenta desactivada) y JEFE_ROL_GESTION (Talento Humano o Administrador: ya dan la aprobación final
--     y su rol no se cambia desde aquí).
--   - Si deja de ser jefe (se la pasa a la lista de su departamento o a otro departamento) y ya no dirige ninguno, su rol
--     vuelve a «Funcionario». Lo mismo para el jefe al que se reemplaza, si no dirige otro departamento. Un rol «Jefe» dado
--     a mano a alguien que no dirigía nada no se toca.
-- El rol cambia ANTES de mover el departamento o el jefe: el disparador privado.recalcular_ruta lee el rol para decidir si las
-- solicitudes pendientes necesitan la primera aprobación. Cada cambio de rol queda en `historial` con su motivo.
-- Orden de bloqueos: primero el candado de roles (el mismo que usa asignar_rol, así no se cruzan si el Administrador cambia el
-- rol de la misma persona a la vez), después la ficha, el departamento y la fila del rol.
-- flujo_aprobacion ahora dice el estado de la cuenta de cada persona (`cuenta`: activa, inactiva, sin_ingresar o sin_cuenta)
-- para que la pantalla ofrezca solo a quien puede ser jefe y explique por qué los demás no.
-- Cambio (idempotente; no borra nada; no toca `auth` ni permisos): reescribe privado.flujo_aprobacion y
-- privado.mover_a_departamento (misma firma; las envolturas public.* de la 0059 siguen igual).
-- Reversa: volver a aplicar esas dos funciones de la 0059.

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
  v_rol text;
  v_activa boolean;
  v_pendiente boolean;
  v_dirigia boolean;
  v_sigue boolean;
BEGIN
  PERFORM public.sitap_exigir(true);
  p_como_jefe := coalesce(p_como_jefe, false);
  PERFORM pg_advisory_xact_lock(872611);   -- el mismo candado de asignar_rol: los cambios de rol van de uno en uno
  SELECT * INTO e FROM public.empleados WHERE id = p_empleado_id FOR UPDATE;
  IF e.id IS NULL OR NOT public.sitap_visible(e.id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF NOT e.activo THEN RAISE EXCEPTION 'CUENTA_INACTIVA'; END IF;
  SELECT * INTO d FROM public.departamentos WHERE id = p_departamento_id AND activo FOR UPDATE;
  IF d.id IS NULL THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO' USING DETAIL = jsonb_build_object('campo', 'departamento_id')::text; END IF;
  -- El rol de la cuenta (la fila nace en el primer ingreso) y si está activa: lo mismo que mira privado.sitap_activa().
  IF e.usuario_id IS NOT NULL THEN
    SELECT r.role::text INTO v_rol FROM public.user_roles r WHERE r.user_id = e.usuario_id FOR UPDATE;
    v_activa := EXISTS (SELECT 1 FROM public.invitaciones i WHERE i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada');
  END IF;

  IF p_como_jefe THEN
    IF v_rol IS NULL THEN
      v_pendiente := EXISTS (SELECT 1 FROM public.invitaciones i
                              WHERE i.empleado_id = e.id AND i.estado = 'pendiente' AND i.user_id IS NULL AND i.activa);
      RAISE EXCEPTION '%', CASE WHEN v_pendiente THEN 'JEFE_SIN_INGRESO' ELSE 'JEFE_SIN_CUENTA' END;
    END IF;
    IF v_rol NOT IN ('funcionario', 'jefe') THEN RAISE EXCEPTION 'JEFE_ROL_GESTION'; END IF;
    IF NOT coalesce(v_activa, false) THEN RAISE EXCEPTION 'JEFE_CUENTA_INACTIVA'; END IF;
  END IF;

  PERFORM set_config('sitap.rpc', '1', true);
  -- 1. El rol, antes que nada (lo lee el recálculo de la ruta de las solicitudes pendientes).
  IF p_como_jefe AND v_rol = 'funcionario' THEN
    PERFORM set_config('sitap.motivo', 'Rol Jefe por ser jefe de ' || d.nombre || ' desde «Flujo de aprobación»', true);
    UPDATE public.user_roles SET role = 'jefe' WHERE user_id = e.usuario_id AND role = 'funcionario';
    UPDATE public.invitaciones SET rol = 'jefe' WHERE user_id = e.usuario_id AND rol = 'funcionario';
  END IF;
  IF p_como_jefe AND d.jefe_id IS NOT NULL AND d.jefe_id <> e.id
     AND NOT EXISTS (SELECT 1 FROM public.departamentos WHERE jefe_id = d.jefe_id AND id <> d.id) THEN
    -- El jefe que se reemplaza ya no dirigirá ningún departamento: vuelve a «Funcionario».
    PERFORM set_config('sitap.motivo', 'Rol Funcionario: lo reemplazaron como jefe de ' || d.nombre || ' desde «Flujo de aprobación»', true);
    UPDATE public.user_roles SET role = 'funcionario'
     WHERE role = 'jefe' AND user_id = (SELECT usuario_id FROM public.empleados WHERE id = d.jefe_id);
    UPDATE public.invitaciones SET rol = 'funcionario'
     WHERE rol = 'jefe' AND user_id = (SELECT usuario_id FROM public.empleados WHERE id = d.jefe_id);
  END IF;
  IF NOT p_como_jefe AND v_rol = 'jefe' THEN
    -- ¿Dirigía algún departamento y, después de este cambio, ya no dirigirá ninguno? Si cambia de departamento deja de
    -- dirigir todos (disparador de la ruta); si se queda en el mismo, deja de dirigir este y conserva los otros.
    v_dirigia := EXISTS (SELECT 1 FROM public.departamentos WHERE jefe_id = e.id);
    v_sigue := e.departamento_id IS NOT DISTINCT FROM d.id
               AND EXISTS (SELECT 1 FROM public.departamentos WHERE jefe_id = e.id AND id <> d.id);
    IF v_dirigia AND NOT v_sigue THEN
      PERFORM set_config('sitap.motivo', 'Rol Funcionario: dejó de ser jefe desde «Flujo de aprobación»', true);
      UPDATE public.user_roles SET role = 'funcionario' WHERE user_id = e.usuario_id AND role = 'jefe';
      UPDATE public.invitaciones SET rol = 'funcionario' WHERE user_id = e.usuario_id AND rol = 'jefe';
    END IF;
  END IF;

  -- 2. El departamento y la jefatura (igual que en la 0059).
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
