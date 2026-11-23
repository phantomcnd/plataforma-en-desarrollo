-- 0064 «Cuentas y roles» claro y con las reglas en el servidor (decisión del dueño, 23/11/2026; se tomó como guía cómo lo
-- resuelve Latacunga: lista con búsqueda y filtro por rol, correo único, y los avisos y las aprobaciones solo para quien tiene
-- ficha activa).
-- Qué estaba mal (comprobado en la base local):
--   1. «Cuentas y roles» lista INVITACIONES. Una invitación cancelada (por ejemplo, cuando Talento Humano corrige el correo de
--      una persona que aún no ingresó) se mostraba como «activa»: la misma persona aparecía dos veces con correos distintos. Una
--      cuenta desactivada también se mostraba como «activa». Y en las cuentas que aún no ingresaron no se veía a qué persona
--      pertenecían.
--   2. asignar_rol aceptaba cualquier rol para cualquier cuenta: una cuenta de Talento Humano sin ficha vinculada no puede ver el
--      sistema ni recibir avisos; el rol Jefe se podía dar a mano, por un camino distinto del de «Flujo de aprobación» (0062); y
--      en una cuenta que aún no ingresó fallaba con el mensaje de una solicitud («Esta solicitud ya no se puede cambiar»).
-- Cambio (idempotente; no borra nada; no toca `auth` ni permisos): reescribe completas privado.listar_cuentas y
-- privado.asignar_rol (misma firma; las envolturas public.* no cambian).
--   listar_cuentas: no muestra las invitaciones canceladas (siguen guardadas); estado real de cada fila: activa, sin_ingresar
--     (cuenta creada que nunca ingresó), inactiva (cuenta desactivada o ficha de baja) o fallida; muestra la persona (y su
--     código) también mientras no ingresa; busca por correo o por nombre de la persona.
--   asignar_rol (solo el Administrador, con motivo de 10 o más caracteres):
--     - ROL_SIN_INGRESO: la cuenta aún no ingresó por primera vez.
--     - ROL_JEFE_EN_FLUJO: el rol Jefe no se asigna aquí; se da solo al nombrar jefe en «Flujo de aprobación».
--     - ROL_CUENTA_INACTIVA: para Talento Humano o Administrador la cuenta debe estar activa.
--     - ROL_SIN_FICHA: para Talento Humano la cuenta debe estar vinculada a una ficha activa.
--     - ULTIMO_TALENTO_HUMANO: debe quedar al menos una cuenta de Talento Humano (antes fallaba con ESTADO_INVALIDO).
--     Se conservan: ULTIMO_ADMINISTRADOR, el candado de roles y que, al dejar de ser Jefe, el departamento quede sin jefe.
-- Reversa: volver a aplicar esas dos funciones de la 0020 (asignar_rol) y de la 0033 (listar_cuentas).

CREATE OR REPLACE FUNCTION privado.listar_cuentas(p_buscar text DEFAULT ''::text, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  filas jsonb;
  n bigint;
  v_buscar text := coalesce(p_buscar, '');
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() <> 'administrador' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  WITH base AS (
    SELECT i.id,
           i.user_id,
           i.correo,
           coalesce(r.role, i.rol) AS rol,
           e.id AS empleado_id,                         -- la ficha ya vinculada a la cuenta (la persona ya ingresó)
           coalesce(e.nombres, ei.nombres) AS ficha,    -- o, mientras no ingresa, la persona para la que se creó
           coalesce(e.codigo, ei.codigo) AS ficha_codigo,
           CASE WHEN i.estado = 'fallida' THEN 'fallida'
                WHEN i.estado = 'pendiente' THEN 'sin_ingresar'
                WHEN NOT i.activa OR (e.id IS NOT NULL AND NOT e.activo) THEN 'inactiva'
                ELSE 'activa' END AS estado,
           i.activa,
           i.existente,
           i.creado_en
      FROM public.invitaciones i
      LEFT JOIN public.user_roles r ON r.user_id = i.user_id
      LEFT JOIN public.empleados e ON e.usuario_id = i.user_id
      LEFT JOIN public.empleados ei ON ei.id = i.empleado_id
     WHERE i.estado <> 'cancelada'
       AND (v_buscar = '' OR i.correo ILIKE '%' || v_buscar || '%' OR coalesce(e.nombres, ei.nombres, '') ILIKE '%' || v_buscar || '%')
  )
  SELECT (SELECT count(*) FROM base),
         coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.creado_en)
                     FROM (SELECT * FROM base ORDER BY creado_en LIMIT least(p_limite, 5000) OFFSET p_desplazamiento) x), '[]'::jsonb)
    INTO n, filas;
  RETURN jsonb_build_object('filas', filas, 'total', n);
END $function$;

CREATE OR REPLACE FUNCTION privado.asignar_rol(p_user_id uuid, p_rol public.app_role, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  previo public.app_role;
  v_activa boolean;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() <> 'administrador' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  -- La cuenta debe haber ingresado alguna vez: antes no tiene todavía su fila de rol ligada a su ficha.
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'ROL_SIN_INGRESO'; END IF;
  -- El rol Jefe se da solo al nombrar jefe en «Flujo de aprobación» (0062): un solo camino.
  IF p_rol = 'jefe' THEN RAISE EXCEPTION 'ROL_JEFE_EN_FLUJO'; END IF;
  PERFORM pg_advisory_xact_lock(872611);
  SELECT role INTO previo FROM public.user_roles WHERE user_id = p_user_id FOR UPDATE;
  IF previo IS NULL THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.invitaciones WHERE user_id = p_user_id AND estado = 'aceptada') THEN
    RAISE EXCEPTION 'ROL_SIN_INGRESO';
  END IF;
  -- Talento Humano y Administrador dan aprobaciones y reciben avisos: la cuenta debe estar activa; y Talento Humano,
  -- además, vinculada a una ficha activa (sin ficha, la persona no puede usar el sistema).
  IF p_rol IN ('talento_humano', 'administrador') THEN
    v_activa := EXISTS (SELECT 1 FROM public.invitaciones WHERE user_id = p_user_id AND activa AND estado = 'aceptada');
    IF NOT v_activa THEN RAISE EXCEPTION 'ROL_CUENTA_INACTIVA'; END IF;
  END IF;
  IF p_rol = 'talento_humano' AND NOT EXISTS (SELECT 1 FROM public.empleados WHERE usuario_id = p_user_id AND activo) THEN
    RAISE EXCEPTION 'ROL_SIN_FICHA';
  END IF;
  IF previo = 'administrador' AND p_rol <> 'administrador'
     AND (SELECT count(*) FROM public.user_roles WHERE role = 'administrador') <= 1 THEN
    RAISE EXCEPTION 'ULTIMO_ADMINISTRADOR';
  END IF;
  IF previo = 'talento_humano' AND p_rol <> 'talento_humano'
     AND (SELECT count(*) FROM public.user_roles WHERE role = 'talento_humano') <= 1 THEN
    RAISE EXCEPTION 'ULTIMO_TALENTO_HUMANO';
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', p_motivo, true);
  UPDATE public.user_roles SET role = p_rol WHERE user_id = p_user_id;
  UPDATE public.invitaciones SET rol = p_rol WHERE user_id = p_user_id;
  -- Si era jefe de algún departamento, deja de serlo (el disparador de la ruta lo avisa y recalcula las solicitudes).
  IF previo = 'jefe' AND p_rol <> 'jefe' THEN
    UPDATE public.departamentos SET jefe_id = NULL WHERE jefe_id = (SELECT id FROM public.empleados WHERE usuario_id = p_user_id);
  END IF;
END $function$;
