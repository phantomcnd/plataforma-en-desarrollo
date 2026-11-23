-- 0065 Vincular una cuenta con una ficha: el servidor dice la causa exacta (decisión del dueño, 23/11/2026).
-- Antes, privado.vincular_cuenta_ficha rechazaba todo con el mismo error ESTADO_INVALIDO, cuyo texto habla de solicitudes
-- («Esta solicitud ya no se puede cambiar»): no decía si la cuenta no había ingresado, si la ficha estaba de baja o si la ficha ya
-- tenía OTRA cuenta (una ficha solo puede tener una cuenta; lo mismo exige Latacunga). Eso fue lo que vio el dueño al intentar
-- vincular una cuenta antigua con la ficha de una persona que ya tenía una cuenta nueva.
-- Ahora (solo el Administrador, con motivo de 10 o más caracteres):
--   - VINCULO_SIN_INGRESO: la cuenta todavía no ingresó por primera vez (no tiene invitación aceptada).
--   - FUERA_DE_CATALOGO (campo empleado_id): la ficha no existe.
--   - VINCULO_FICHA_INACTIVA: la ficha está de baja.
--   - VINCULO_FICHA_OCUPADA: la ficha ya tiene otra cuenta; el detalle trae el correo de esa cuenta. Para pasarla, primero se le
--     quita la ficha a esa otra cuenta («Quitar ficha») y después se vincula.
--   Quitar la ficha (p_empleado_id vacío) sigue igual. Se bloquea la fila de la ficha mientras se decide, para que dos
--   administradores no la vinculen a la vez a cuentas distintas.
-- Cambio (idempotente; no borra nada; no toca `auth` ni permisos): reescribe completa privado.vincular_cuenta_ficha (misma
-- firma; la envoltura public.vincular_cuenta_ficha no cambia).
-- Reversa: volver a aplicar privado.vincular_cuenta_ficha de la 0020.

CREATE OR REPLACE FUNCTION privado.vincular_cuenta_ficha(p_user_id uuid, p_empleado_id uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_activo boolean;
  v_usuario uuid;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() <> 'administrador' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  -- La cuenta debe haber ingresado alguna vez: antes todavía no tiene su rol ni su invitación aceptada.
  IF p_user_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id)
     OR NOT EXISTS (SELECT 1 FROM public.invitaciones WHERE user_id = p_user_id AND estado = 'aceptada') THEN
    RAISE EXCEPTION 'VINCULO_SIN_INGRESO';
  END IF;
  IF p_empleado_id IS NOT NULL THEN
    SELECT e.activo, e.usuario_id INTO v_activo, v_usuario FROM public.empleados e WHERE e.id = p_empleado_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'FUERA_DE_CATALOGO' USING DETAIL = jsonb_build_object('campo', 'empleado_id')::text;
    END IF;
    IF NOT v_activo THEN RAISE EXCEPTION 'VINCULO_FICHA_INACTIVA'; END IF;
    IF v_usuario IS NOT NULL AND v_usuario <> p_user_id THEN
      RAISE EXCEPTION 'VINCULO_FICHA_OCUPADA'
        USING DETAIL = jsonb_build_object('correo', coalesce((SELECT i.correo FROM public.invitaciones i WHERE i.user_id = v_usuario LIMIT 1), 'otra cuenta'))::text;
    END IF;
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', p_motivo, true);
  UPDATE public.empleados SET usuario_id = NULL WHERE usuario_id = p_user_id;
  UPDATE public.empleados SET usuario_id = p_user_id WHERE id = p_empleado_id;
END $function$;
