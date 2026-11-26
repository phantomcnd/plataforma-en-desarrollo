-- 0079 Separa la jefatura del departamento de los permisos de la cuenta y conserva el visto bueno final de Talento Humano.
-- Una persona de Talento Humano puede dirigir un departamento y mantiene sus permisos de TH.
-- Si dirige un departamento y pide para sí, primero revisa la persona designada; luego puede autorizar en la etapa final.
-- Las cuentas con historial se dan de baja; solo se borran altas sin uso ni movimientos mediante 0046.

CREATE OR REPLACE FUNCTION privado.es_jefe_departamento(p_empleado_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.departamentos d
     JOIN public.empleados e ON e.id = d.jefe_id AND e.activo AND NOT e.es_ejemplo
     WHERE e.id = p_empleado_id AND d.activo
  )
$function$;

CREATE OR REPLACE FUNCTION privado.sitap_jefe(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.sitap_activa()
     AND public.sitap_rol() IN ('jefe', 'talento_humano')
     AND EXISTS (
       SELECT 1 FROM public.empleados e
       JOIN public.departamentos d ON d.id = e.departamento_id
        WHERE e.id = p_id AND e.activo AND d.activo
          AND d.jefe_id = public.sitap_ficha() AND e.id <> public.sitap_ficha()
     )
$function$;

CREATE OR REPLACE FUNCTION privado.sitap_aprobador_final()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.sitap_activa()
     AND public.sitap_th()
$function$;

CREATE OR REPLACE FUNCTION privado.sitap_acciones(p_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.solicitudes; v_etapa text; v_autoriza_propia boolean;
BEGIN
  SELECT * INTO s FROM public.solicitudes WHERE id = p_id;
  IF s.id IS NULL OR s.estado_v2 IN ('rechazada', 'anulada', 'aprobada') THEN RETURN '{}'; END IF;
  v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
  v_autoriza_propia := coalesce(v_etapa = 'final' AND s.estado_v2 = 'aprobada_jefe'
     AND s.aprobador_jefes_id IS NOT NULL AND s.empleado_id = public.sitap_ficha()
     AND public.sitap_rol() = 'talento_humano'
     AND privado.es_jefe_departamento(s.empleado_id)
     AND EXISTS (SELECT 1 FROM public.solicitud_pasos sp
                  WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decision = 'aprobada'
                    AND sp.decidido_por IS DISTINCT FROM auth.uid()), false);
  IF NOT public.sitap_visible(s.empleado_id)
     AND NOT public.sitap_asignado_aprobador_jefes(s.id)
     THEN RETURN '{}'; END IF;
  IF (s.empleado_id IS NOT DISTINCT FROM public.sitap_ficha() OR s.registrado_por = auth.uid())
     AND NOT v_autoriza_propia THEN RETURN '{}'; END IF;
  IF v_autoriza_propia THEN RETURN ARRAY['aprobar']; END IF;
  IF v_etapa = 'primera' AND (
       public.sitap_th()
       OR (s.aprobador_jefes_id IS NULL AND public.sitap_jefe(s.empleado_id))
       OR public.sitap_aprobador_jefes(s.id)) THEN
    RETURN ARRAY['aprobar', 'rechazar'];
  ELSIF v_etapa = 'final' AND privado.sitap_aprobador_final()
        AND NOT EXISTS (
          SELECT 1 FROM public.solicitud_pasos sp
           WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera'
             AND sp.decidido_por = auth.uid() AND sp.como_suplente IS NOT TRUE) THEN
    RETURN ARRAY['aprobar', 'rechazar'];
  END IF;
  RETURN '{}';
END $function$;

CREATE OR REPLACE FUNCTION privado.sitap_decidir(p_solicitud_id uuid, p_accion text, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.solicitudes; v_etapa text; v_estado text; v_propia boolean; v_saldo jsonb; v_autoriza_propia boolean;
BEGIN
  PERFORM public.sitap_exigir();
  IF p_accion IS NULL OR p_accion NOT IN ('aprobar', 'rechazar', 'anular') THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  SELECT * INTO s FROM public.solicitudes WHERE id = p_solicitud_id FOR UPDATE;
  IF s.id IS NULL THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
  IF NOT public.sitap_visible(s.empleado_id) AND NOT public.sitap_asignado_aprobador_jefes(s.id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  v_propia := s.empleado_id = public.sitap_ficha();
  v_autoriza_propia := coalesce(v_etapa = 'final' AND s.estado_v2 = 'aprobada_jefe'
     AND s.aprobador_jefes_id IS NOT NULL AND v_propia
     AND public.sitap_rol() = 'talento_humano'
     AND privado.es_jefe_departamento(s.empleado_id)
     AND EXISTS (SELECT 1 FROM public.solicitud_pasos sp
                  WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decision = 'aprobada'
                    AND sp.decidido_por IS DISTINCT FROM auth.uid()), false);
  IF s.estado_v2 IN ('rechazada', 'anulada') THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  IF p_accion IN ('rechazar', 'anular') AND length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  IF v_autoriza_propia AND p_accion = 'rechazar' THEN RAISE EXCEPTION 'AUTOAPROBACION'; END IF;
  IF p_accion = 'anular' THEN
    IF coalesce(current_setting('sitap.baja', true), '') <> '1' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
    v_etapa := 'anulacion'; v_estado := 'anulada';
  ELSE
    IF (v_propia OR s.registrado_por = auth.uid()) AND NOT v_autoriza_propia THEN RAISE EXCEPTION 'AUTOAPROBACION'; END IF;
    IF s.estado_v2 = 'aprobada' THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
    v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
    IF v_etapa = 'primera' THEN
      IF NOT public.sitap_th()
         AND NOT (s.aprobador_jefes_id IS NULL AND public.sitap_jefe(s.empleado_id))
         AND NOT public.sitap_aprobador_jefes(s.id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
    ELSE
      IF NOT privado.sitap_aprobador_final() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
      IF EXISTS (SELECT 1 FROM public.solicitud_pasos sp
                  WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decidido_por = auth.uid()
                    AND sp.como_suplente IS NOT TRUE) THEN RAISE EXCEPTION 'AUTOAPROBACION'; END IF;
    END IF;
    v_estado := CASE WHEN p_accion = 'rechazar' THEN 'rechazada' WHEN v_etapa = 'primera' THEN 'aprobada_jefe' ELSE 'aprobada' END;
    IF v_estado = 'aprobada' AND s.dias_descuento > 0 THEN
      PERFORM 1 FROM public.empleados e WHERE e.id = s.empleado_id FOR UPDATE;
      v_saldo := public.saldo_vacaciones(s.empleado_id);
      IF v_saldo ->> 'saldo' IS NULL THEN RAISE EXCEPTION 'SALDO_NO_CONFIGURADO'; END IF;
      IF s.dias_descuento > (v_saldo ->> 'saldo')::numeric THEN RAISE EXCEPTION 'SALDO_YA_NO_ALCANZA'; END IF;
    END IF;
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', coalesce(p_motivo, ''), true);
  INSERT INTO public.solicitud_pasos(solicitud_id, etapa, decision, decidido_por, empleado_id, rol, como_suplente, motivo, es_ejemplo)
  VALUES (s.id, v_etapa,
          CASE p_accion WHEN 'rechazar' THEN 'rechazada' WHEN 'anular' THEN 'anulada' ELSE 'aprobada' END,
          auth.uid(), public.sitap_ficha(), public.sitap_rol(), v_etapa = 'primera' AND public.sitap_th() AND NOT public.sitap_asignado_aprobador_jefes(s.id)
            AND NOT (s.aprobador_jefes_id IS NULL AND public.sitap_jefe(s.empleado_id)), p_motivo, s.es_ejemplo);
  UPDATE public.solicitudes
     SET estado_v2 = v_estado,
         motivo_resolucion = CASE WHEN p_accion IN ('rechazar', 'anular') THEN p_motivo ELSE NULL END
   WHERE id = s.id;
  INSERT INTO public.avisos(user_id, tipo, solicitud_id, params, clave)
  SELECT e.usuario_id, 'solicitud', s.id, jsonb_build_object('estado', v_estado), s.id || ':' || v_estado
    FROM public.empleados e WHERE e.id = s.empleado_id AND e.usuario_id IS NOT NULL
  ON CONFLICT (clave) DO NOTHING;
  IF v_estado = 'aprobada_jefe' THEN
    INSERT INTO public.avisos(user_id, tipo, solicitud_id, params, clave)
    SELECT r.user_id, 'solicitud', s.id, jsonb_build_object('estado', v_estado, 'siguiente', 'aprobacion_final'),
           s.id || ':aprobacion_final:' || r.user_id
      FROM public.user_roles r
      JOIN public.invitaciones i ON i.user_id = r.user_id AND i.activa AND i.estado = 'aceptada'
     WHERE r.role IN ('talento_humano', 'administrador')
       AND (r.role = 'administrador' OR EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = r.user_id AND a.activo))
       AND NOT EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = r.user_id AND NOT a.activo)
    ON CONFLICT (clave) DO NOTHING;
  END IF;
  IF v_estado IN ('aprobada', 'anulada') AND s.reemplazo_id IS NOT NULL THEN
    INSERT INTO public.avisos(user_id, tipo, solicitud_id, params, clave)
    SELECT e.usuario_id, 'reemplazo', s.id,
           jsonb_build_object('estado', v_estado, 'desde', s.fecha_desde, 'hasta', s.fecha_hasta),
           s.id || ':reemplazo:' || v_estado
      FROM public.empleados e WHERE e.id = s.reemplazo_id AND e.usuario_id IS NOT NULL
    ON CONFLICT (clave) DO NOTHING;
  END IF;
  RETURN jsonb_build_object('id', s.id, 'estado', v_estado);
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
        SELECT jsonb_agg(jsonb_build_object('id', a.user_id, 'nombres', a.nombres, 'rol', a.rol,
                                            'departamento', (SELECT string_agg(d.nombre, ' · ' ORDER BY d.nombre)
                                                               FROM public.departamentos d
                                                               JOIN public.empleados x ON x.id = d.jefe_id
                                                              WHERE x.usuario_id = a.user_id AND x.activo AND d.activo))
                         ORDER BY a.rol DESC, a.nombres)
          FROM (
            SELECT r.user_id, r.role::text AS rol,
                   coalesce((SELECT e.nombres FROM public.empleados e WHERE e.usuario_id = r.user_id ORDER BY e.activo DESC LIMIT 1), i.correo) AS nombres
              FROM public.user_roles r
              JOIN public.invitaciones i ON i.user_id = r.user_id AND i.activa AND i.estado = 'aceptada'
             WHERE r.role IN ('talento_humano', 'administrador')
               AND (r.role = 'administrador' OR EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = r.user_id AND a.activo))
               AND NOT EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = r.user_id AND NOT a.activo)) a), '[]'::jsonb)));
END $function$;

ALTER POLICY tanda_adjunto_solicitud_leer ON storage.objects
USING (bucket_id = 'adjuntos-solicitudes' AND public.sitap_activa() AND (
  public.sitap_th()
  OR (storage.foldername(name))[1] = public.sitap_ficha()::text
  OR EXISTS (SELECT 1 FROM public.solicitudes s WHERE s.adjunto_path = objects.name AND public.sitap_jefe(s.empleado_id))
  OR EXISTS (SELECT 1 FROM public.solicitudes s WHERE s.adjunto_path = objects.name AND public.sitap_asignado_aprobador_jefes(s.id))
));

CREATE OR REPLACE FUNCTION privado.listar_cuentas(p_buscar text DEFAULT ''::text, p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE filas jsonb; n bigint; v_buscar text := coalesce(p_buscar, '');
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() <> 'administrador' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  WITH base AS (
    SELECT i.id, i.user_id, i.correo, coalesce(r.role, i.rol) AS rol,
           e.id AS empleado_id, ei.id AS invitacion_empleado_id,
           coalesce(e.nombres, ei.nombres) AS ficha, coalesce(e.codigo, ei.codigo) AS ficha_codigo,
           (SELECT string_agg(d.nombre, ' · ' ORDER BY d.nombre) FROM public.departamentos d WHERE d.jefe_id = e.id AND d.activo) AS departamento_jefatura,
           CASE WHEN i.estado = 'fallida' THEN 'fallida'
                WHEN NOT i.activa OR (e.id IS NOT NULL AND NOT e.activo) OR (ei.id IS NOT NULL AND NOT ei.activo) THEN 'inactiva'
                WHEN i.estado = 'pendiente' THEN 'sin_ingresar'
                ELSE 'activa' END AS estado,
           i.activa, i.existente, i.creado_en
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

CREATE OR REPLACE FUNCTION privado.cancelar_invitacion(p_invitacion_id uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE inv public.invitaciones;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() <> 'administrador' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  SELECT * INTO inv FROM public.invitaciones WHERE id = p_invitacion_id FOR UPDATE;
  IF inv.id IS NULL OR inv.estado <> 'pendiente' OR inv.user_id IS NOT NULL OR inv.empleado_id IS NOT NULL THEN
    RAISE EXCEPTION 'INVITACION_NO_CANCELABLE';
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', p_motivo, true);
  UPDATE public.invitaciones SET estado = 'cancelada', activa = false WHERE id = inv.id;
  RETURN jsonb_build_object('id', inv.id, 'correo', inv.correo);
END $function$;

CREATE OR REPLACE FUNCTION public.cancelar_invitacion(p_invitacion_id uuid, p_motivo text)
 RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT privado.cancelar_invitacion(p_invitacion_id, p_motivo) $function$;
REVOKE ALL ON FUNCTION privado.cancelar_invitacion(uuid, text), public.cancelar_invitacion(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.cancelar_invitacion(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancelar_invitacion(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION privado.dar_baja_funcionario(p_empleado_id uuid, p_motivo text, p_fecha_baja date DEFAULT ((now() AT TIME ZONE 'America/Guayaquil'::text))::date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE e public.empleados; s record;
BEGIN
  PERFORM public.sitap_exigir(true);
  IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  SELECT * INTO e FROM public.empleados WHERE id = p_empleado_id AND activo FOR UPDATE;
  IF e.id IS NULL THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  IF p_fecha_baja < e.fecha_ingreso THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = e.usuario_id AND role = 'administrador')
     AND (SELECT count(*) FROM public.user_roles WHERE role = 'administrador') <= 1 THEN RAISE EXCEPTION 'ULTIMO_ADMINISTRADOR'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = e.usuario_id AND role = 'talento_humano')
     AND (SELECT count(*)
            FROM public.user_roles r
            JOIN public.invitaciones i ON i.user_id = r.user_id AND i.activa AND i.estado = 'aceptada'
            JOIN public.empleados t ON t.usuario_id = r.user_id AND t.activo
           WHERE r.role = 'talento_humano') <= 1 THEN RAISE EXCEPTION 'ULTIMO_TALENTO_HUMANO'; END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.baja', '1', true);
  FOR s IN SELECT id FROM public.solicitudes
            WHERE empleado_id = e.id
              AND (estado_v2 IN ('pendiente', 'aprobada_jefe')
                   OR estado_v2 = 'aprobada' AND fecha_desde > (now() AT TIME ZONE 'America/Guayaquil')::date) LOOP
    PERFORM public.anular_solicitud(s.id, 'Baja del funcionario');
  END LOOP;
  PERFORM set_config('sitap.baja', '', true);
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', p_motivo, true);
  UPDATE public.empleados SET activo = false, estado = 'inactivo', fecha_baja = p_fecha_baja, motivo_baja = p_motivo WHERE id = e.id;
  UPDATE public.departamentos SET jefe_id = NULL WHERE jefe_id = e.id;
END $function$;

-- La jefatura dirige la primera revisión; el rol de cuenta conserva sus permisos propios.
-- Talento Humano puede dirigir un departamento sin perder el permiso de aprobación final.
CREATE OR REPLACE FUNCTION public.sitap_es_aprobador_jefes()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.sitap_activa()
     AND public.sitap_rol() IN ('funcionario', 'jefe', 'talento_humano', 'administrador')
     AND (
       EXISTS (
         SELECT 1 FROM public.aprobador_solicitudes_jefes c
         JOIN public.empleados e ON e.id = c.empleado_id
         WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid
           AND e.id = public.sitap_ficha() AND e.activo AND NOT e.es_ejemplo
       )
       OR EXISTS (
         SELECT 1 FROM public.solicitudes s
         JOIN public.empleados e ON e.id = s.aprobador_jefes_id
         JOIN public.user_roles r ON r.user_id = e.usuario_id
         WHERE s.estado_v2 = 'pendiente' AND s.requiere_primera AND NOT s.es_ejemplo
           AND e.id = public.sitap_ficha() AND e.activo AND NOT e.es_ejemplo
           AND r.role IN ('funcionario', 'jefe', 'talento_humano', 'administrador')
           AND s.empleado_id IS DISTINCT FROM e.id
           AND s.registrado_por IS DISTINCT FROM auth.uid()
       )
     )
$function$;

CREATE OR REPLACE FUNCTION public.sitap_asignado_aprobador_jefes(p_solicitud_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.sitap_activa()
     AND public.sitap_rol() IN ('funcionario', 'jefe', 'talento_humano', 'administrador')
     AND EXISTS (
       SELECT 1 FROM public.solicitudes s
       JOIN public.empleados e ON e.id = s.aprobador_jefes_id
       JOIN public.user_roles r ON r.user_id = e.usuario_id
       WHERE s.id = p_solicitud_id AND NOT s.es_ejemplo
         AND e.id = public.sitap_ficha() AND e.activo AND NOT e.es_ejemplo
         AND r.role IN ('funcionario', 'jefe', 'talento_humano', 'administrador')
         AND s.empleado_id IS DISTINCT FROM e.id
         AND s.registrado_por IS DISTINCT FROM auth.uid()
     )
$function$;

CREATE OR REPLACE FUNCTION privado.asignar_aprobador_primera_jefes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_rol text; v_aprobador uuid;
BEGIN
  IF NEW.es_ejemplo THEN RETURN NEW; END IF;
  SELECT r.role::text INTO v_rol
    FROM public.empleados e
    LEFT JOIN public.user_roles r ON r.user_id = e.usuario_id
   WHERE e.id = NEW.empleado_id;
  IF v_rol = 'jefe' OR privado.es_jefe_departamento(NEW.empleado_id) THEN
    SELECT c.empleado_id INTO v_aprobador
      FROM public.aprobador_solicitudes_jefes c
      JOIN public.empleados e ON e.id = c.empleado_id AND e.activo AND NOT e.es_ejemplo
      JOIN public.user_roles r ON r.user_id = e.usuario_id
                               AND r.role IN ('funcionario', 'talento_humano', 'administrador')
      JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
     WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid
       AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.jefe_id = e.id AND d.activo)
       AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo);
    IF v_aprobador IS NULL THEN RAISE EXCEPTION 'APROBADOR_JEFES_NO_CONFIGURADO'; END IF;
    NEW.aprobador_jefes_id := v_aprobador;
    NEW.requiere_primera := true;
    NEW.sin_jefe := false;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION privado.configuracion_aprobador_jefes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir(true);
  RETURN jsonb_build_object(
    'asignado', (
      SELECT jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nombres', e.nombres,
                                'cargo', e.cargo, 'departamento', coalesce(d.nombre, e.departamento),
                                'rol', (SELECT r.role::text FROM public.user_roles r WHERE r.user_id = e.usuario_id))
        FROM public.aprobador_solicitudes_jefes c
        JOIN public.empleados e ON e.id = c.empleado_id
        LEFT JOIN public.departamentos d ON d.id = e.departamento_id
       WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid),
    'candidatos', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nombres', e.nombres,
                                          'cargo', e.cargo, 'departamento', coalesce(d.nombre, e.departamento),
                                          'rol', r.role::text)
                          ORDER BY e.nombres, e.codigo)
        FROM public.empleados e
        LEFT JOIN public.departamentos d ON d.id = e.departamento_id
        JOIN public.user_roles r ON r.user_id = e.usuario_id
                               AND r.role IN ('funcionario', 'talento_humano', 'administrador')
        JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
       WHERE e.activo AND NOT e.es_ejemplo
         AND NOT EXISTS (SELECT 1 FROM public.departamentos j WHERE j.jefe_id = e.id AND j.activo)
         AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo)),
      '[]'::jsonb));
END $function$;

CREATE OR REPLACE FUNCTION privado.configurar_aprobador_jefes(p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir(true);
  IF p_empleado_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.empleados e
       JOIN public.user_roles r ON r.user_id = e.usuario_id
                               AND r.role IN ('funcionario', 'talento_humano', 'administrador')
       JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
       WHERE e.id = p_empleado_id AND e.activo AND NOT e.es_ejemplo
         AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.jefe_id = e.id AND d.activo)
         AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo)) THEN
    RAISE EXCEPTION 'APROBADOR_JEFES_INVALIDO';
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  INSERT INTO public.aprobador_solicitudes_jefes(id, empleado_id, actualizado_por, actualizado_en)
  VALUES ('00000000-0000-0000-0000-000000000001'::uuid, p_empleado_id, auth.uid(), now())
  ON CONFLICT (id) DO UPDATE SET empleado_id = EXCLUDED.empleado_id,
                                actualizado_por = EXCLUDED.actualizado_por,
                                actualizado_en = EXCLUDED.actualizado_en;
  RETURN privado.configuracion_aprobador_jefes();
END $function$;

CREATE OR REPLACE FUNCTION privado.recalcular_ruta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s record; v_padre uuid; anterior_rpc text := current_setting('sitap.rpc', true);
        anterior_motivo text := current_setting('sitap.motivo', true);
BEGIN
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', 'Cambio de departamento o jefatura: nueva ruta de aprobación', true);
  IF TG_TABLE_NAME = 'empleados' THEN
    IF NEW.departamento_id IS DISTINCT FROM OLD.departamento_id THEN
      UPDATE public.departamentos SET jefe_id = NULL WHERE jefe_id = NEW.id;
    END IF;
  END IF;
  FOR s IN
    SELECT q.id, e.id AS empleado_id, e.departamento_id, coalesce(r.role::text, '') AS rol,
           q.aprobador_jefes_id,
           (coalesce(r.role::text, '') = 'jefe' OR privado.es_jefe_departamento(e.id)) AS es_jefatura,
           NOT EXISTS (
             SELECT 1 FROM public.departamentos d
             JOIN public.empleados j ON j.id = d.jefe_id AND j.activo AND NOT j.es_ejemplo
             JOIN public.user_roles jr ON jr.user_id = j.usuario_id AND jr.role IN ('jefe', 'talento_humano')
             JOIN public.invitaciones ji ON ji.user_id = j.usuario_id AND ji.activa AND ji.estado = 'aceptada'
             WHERE d.id = e.departamento_id AND d.activo
           ) AS sin_jefe
      FROM public.solicitudes q
      JOIN public.empleados e ON e.id = q.empleado_id
      LEFT JOIN public.user_roles r ON r.user_id = e.usuario_id
     WHERE q.estado_v2 = 'pendiente'
       AND CASE WHEN TG_TABLE_NAME = 'empleados' THEN e.id = NEW.id ELSE e.departamento_id = NEW.id END
  LOOP
    IF s.es_jefatura THEN
      v_padre := s.aprobador_jefes_id;
      IF v_padre IS NULL THEN
        SELECT c.empleado_id INTO v_padre
          FROM public.aprobador_solicitudes_jefes c
          JOIN public.empleados ae ON ae.id = c.empleado_id AND ae.activo AND NOT ae.es_ejemplo
          JOIN public.user_roles ar ON ar.user_id = ae.usuario_id
                                   AND ar.role IN ('funcionario', 'talento_humano', 'administrador')
          JOIN public.invitaciones ai ON ai.user_id = ae.usuario_id AND ai.activa AND ai.estado = 'aceptada'
         WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid
           AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.jefe_id = ae.id AND d.activo)
           AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = ae.usuario_id AND NOT otra.activo);
      END IF;
      UPDATE public.solicitudes
         SET departamento_id = s.departamento_id, sin_jefe = false,
             requiere_primera = true, aprobador_jefes_id = v_padre
       WHERE id = s.id;
    ELSE
      UPDATE public.solicitudes
         SET departamento_id = s.departamento_id, sin_jefe = s.sin_jefe,
             requiere_primera = NOT s.sin_jefe AND s.rol NOT IN ('jefe', 'administrador'),
             aprobador_jefes_id = NULL
       WHERE id = s.id;
    END IF;
  END LOOP;
  IF TG_TABLE_NAME = 'departamentos'
     AND (SELECT d.jefe_id IS NULL FROM public.departamentos d WHERE d.id = NEW.id) THEN
    INSERT INTO public.avisos(user_id, tipo, params, clave)
    SELECT user_id, 'sin_jefe', jsonb_build_object('nombre', NEW.nombre),
           NEW.id || ':sin_jefe:' || coalesce(txid_current()::text, '')
      FROM public.user_roles WHERE role IN ('talento_humano', 'administrador')
    ON CONFLICT (clave) DO NOTHING;
  END IF;
  PERFORM set_config('sitap.rpc', coalesce(anterior_rpc, ''), true);
  PERFORM set_config('sitap.motivo', coalesce(anterior_motivo, ''), true);
  RETURN NEW;
END $function$;

-- Traslados: Talento Humano también puede dirigir un departamento.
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
    IF v_rol NOT IN ('funcionario', 'jefe', 'talento_humano') THEN RAISE EXCEPTION 'JEFE_ROL_GESTION'; END IF;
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

-- Cambiar a Talento Humano no quita la jefatura; un rol que no revisa departamentos sí la retira.
CREATE OR REPLACE FUNCTION privado.asignar_rol(p_user_id uuid, p_rol app_role, p_motivo text)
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
  IF p_rol NOT IN ('jefe', 'talento_humano') THEN
    UPDATE public.departamentos SET jefe_id = NULL WHERE jefe_id = (SELECT id FROM public.empleados WHERE usuario_id = p_user_id);
  END IF;
END $function$;

-- La jefatura con rol Talento Humano también cuenta como jefe al crear la solicitud.
CREATE OR REPLACE FUNCTION privado.crear_solicitud(p_tipo text, p_fecha_desde date, p_fecha_hasta date, p_empleado_id uuid DEFAULT NULL::uuid, p_tipo_permiso_id uuid DEFAULT NULL::uuid, p_hora_desde time without time zone DEFAULT NULL::time without time zone, p_hora_hasta time without time zone DEFAULT NULL::time without time zone, p_destino text DEFAULT NULL::text, p_motivo text DEFAULT NULL::text, p_reemplazo_id uuid DEFAULT NULL::uuid, p_justifica text DEFAULT NULL::text, p_adjunto_path text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_hoy date := (now() AT TIME ZONE 'America/Guayaquil')::date;
  eid uuid := coalesce(p_empleado_id, public.sitap_ficha());
  e public.empleados;
  m record;
  v_unidad text;
  v_cantidad numeric := 0;
  v_descuento numeric := 0;
  rango_solicitado tsrange;
  v_evento jsonb;
  v_cruce jsonb;
  v_saldo jsonb;
  v_plazo numeric;
  v_rol public.app_role;
  sinj boolean;
  primera boolean;
  v_ident uuid;
  numero_asignado text;
BEGIN
  PERFORM public.sitap_exigir();
  IF eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;
  IF NOT public.sitap_th() AND eid IS DISTINCT FROM public.sitap_ficha() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  SELECT * INTO e FROM public.empleados WHERE id = eid AND activo FOR UPDATE;
  IF e.id IS NULL THEN RAISE EXCEPTION 'CUENTA_INACTIVA'; END IF;
  IF p_fecha_desde IS NULL OR p_fecha_hasta IS NULL OR p_fecha_hasta < p_fecha_desde THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;

  -- Fechas pasadas: solo Talento Humano / Administrador, y con motivo.
  IF p_tipo <> 'justificacion' AND p_fecha_desde < v_hoy THEN
    IF NOT public.sitap_th() THEN RAISE EXCEPTION 'FECHA_PASADA'; END IF;
    IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  END IF;

  -- El respaldo debe existir en la carpeta de la persona.
  IF p_adjunto_path IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM storage.objects
        WHERE bucket_id = 'adjuntos-solicitudes' AND name = p_adjunto_path AND (storage.foldername(name))[1] = eid::text) THEN
    RAISE EXCEPTION 'RESPALDO_REQUERIDO';
  END IF;

  IF p_tipo = 'justificacion' THEN
    -- Un día, no futuro, con motivo y dentro del v_plazo (el v_plazo no rige para Talento Humano).
    IF p_fecha_desde <> p_fecha_hasta OR p_fecha_desde > v_hoy THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
    IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
    SELECT valor INTO v_plazo FROM public.parametros WHERE clave = 'dias_justificacion';
    IF NOT public.sitap_th() AND (v_plazo IS NULL OR p_fecha_desde < v_hoy - v_plazo::integer) THEN
      RAISE EXCEPTION 'JUSTIFICACION_FUERA_DE_PLAZO' USING DETAIL = jsonb_build_object('n', v_plazo)::text;
    END IF;
    -- El hecho debe existir y no estar ya justificado ni tener otra justificación en curso.
    SELECT f INTO v_evento
      FROM jsonb_array_elements(public.asistencia_periodo(p_fecha_desde, p_fecha_hasta, eid, 5000, 0) -> 'filas') f
     WHERE f ->> 'empleado_id' = eid::text LIMIT 1;
    IF v_evento IS NULL OR NOT (CASE p_justifica
         WHEN 'atraso' THEN (v_evento ->> 'atraso')::numeric > 0 AND NOT (v_evento ->> 'justificado_atraso')::boolean
         WHEN 'falta' THEN (v_evento ->> 'falta')::boolean AND NOT (v_evento ->> 'justificado_falta')::boolean
         WHEN 'salida_anticipada' THEN (v_evento ->> 'salida_anticipada')::numeric > 0 AND NOT (v_evento ->> 'justificado_salida')::boolean
         ELSE false END) THEN
      RAISE EXCEPTION 'NADA_QUE_JUSTIFICAR';
    END IF;
    IF EXISTS (SELECT 1 FROM public.solicitudes
                WHERE empleado_id = eid AND tipo = 'justificacion' AND fecha_desde = p_fecha_desde AND justifica = p_justifica
                  AND estado_v2 IN ('pendiente', 'aprobada_jefe', 'aprobada')) THEN
      RAISE EXCEPTION 'JUSTIFICACION_EN_TRAMITE';
    END IF;
    v_unidad := 'dias';
    rango_solicitado := tsrange(p_fecha_desde::timestamp, (p_fecha_hasta + 1)::timestamp, '[)');
  ELSE
    SELECT * INTO m FROM privado.medir_solicitud(e.tipo_personal = 'operativo', p_tipo, p_tipo_permiso_id,
                                                 p_fecha_desde, p_fecha_hasta, p_hora_desde, p_hora_hasta);
    v_unidad := m.m_unidad;
    v_cantidad := m.m_cantidad;
    v_descuento := m.m_descuento;
    rango_solicitado := m.m_rango;
    IF p_tipo <> 'vacaciones' THEN
      IF m.m_requiere_respaldo AND nullif(p_adjunto_path, '') IS NULL THEN RAISE EXCEPTION 'RESPALDO_REQUERIDO'; END IF;
      IF p_tipo = 'permiso_institucional' AND nullif(trim(p_destino), '') IS NULL THEN RAISE EXCEPTION 'CAMPO_REQUERIDO'; END IF;
      IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
    END IF;
    -- Sin cruces con otra solicitud pendiente o aprobada (el aviso dice con cuál).
    v_cruce := privado.cruce_de(eid, rango_solicitado);
    IF v_cruce IS NOT NULL THEN RAISE EXCEPTION 'CRUCE_FECHAS' USING DETAIL = v_cruce::text; END IF;
  END IF;

  -- Reemplazo: una persona activa del mismo departamento (no la misma persona).
  IF p_reemplazo_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.empleados WHERE id = p_reemplazo_id AND activo AND departamento_id = e.departamento_id AND id <> eid) THEN
    RAISE EXCEPTION 'REEMPLAZO_INVALIDO';
  END IF;

  -- Saldo: no se puede pedir más de lo disponible.
  IF v_descuento > 0 THEN
    v_saldo := public.saldo_vacaciones(eid);
    IF v_saldo ->> 'disponible' IS NULL THEN RAISE EXCEPTION 'SALDO_NO_CONFIGURADO'; END IF;
    IF v_descuento > (v_saldo ->> 'disponible')::numeric THEN
      RAISE EXCEPTION 'SALDO_INSUFICIENTE' USING DETAIL = jsonb_build_object('n', v_descuento, 'm', v_saldo -> 'disponible')::text;
    END IF;
  END IF;

  -- Ruta de aprobación: sin jefe va directo a Talento Humano; la de un Jefe o un Administrador también.
  SELECT role INTO v_rol FROM public.user_roles WHERE user_id = e.usuario_id;
  sinj := NOT EXISTS (SELECT 1 FROM public.departamentos d
                        JOIN public.empleados jefe ON jefe.id = d.jefe_id
                        JOIN public.user_roles r ON r.user_id = jefe.usuario_id
                       WHERE d.id = e.departamento_id AND d.activo AND jefe.activo
                         AND r.role IN ('jefe', 'talento_humano'));
  primera := NOT sinj AND coalesce(v_rol::text, '') NOT IN ('jefe', 'administrador');

  PERFORM set_config('sitap.rpc', '1', true);
  INSERT INTO public.solicitudes(tipo, empleado_id, inicio, fin, dias, minutos, estado_v2, departamento_id, tipo_permiso_id,
                                 fecha_desde, fecha_hasta, hora_desde, hora_hasta, unidad, cantidad, descuenta_vacaciones,
                                 dias_descuento, destino, motivo, reemplazo_id, adjunto_path, requiere_primera, sin_jefe,
                                 registrado_por, es_ejemplo, rango, justifica)
  VALUES (p_tipo, eid, lower(rango_solicitado) AT TIME ZONE 'America/Guayaquil', upper(rango_solicitado) AT TIME ZONE 'America/Guayaquil',
          CASE WHEN v_unidad = 'dias' THEN v_cantidad ELSE 0 END, CASE WHEN v_unidad = 'horas' THEN v_cantidad * 60 ELSE 0 END,
          'pendiente', e.departamento_id, p_tipo_permiso_id, p_fecha_desde, p_fecha_hasta, p_hora_desde, p_hora_hasta,
          v_unidad, v_cantidad, v_descuento > 0, v_descuento, p_destino, p_motivo, p_reemplazo_id, p_adjunto_path, primera, sinj,
          auth.uid(), e.es_ejemplo, rango_solicitado, p_justifica)
  RETURNING id, numero INTO v_ident, numero_asignado;

  RETURN jsonb_build_object('id', v_ident, 'numero', numero_asignado, 'estado', 'pendiente',
                            'requiere_primera', (SELECT q.requiere_primera FROM public.solicitudes q WHERE q.id = v_ident),
                            'sin_jefe', (SELECT q.sin_jefe FROM public.solicitudes q WHERE q.id = v_ident), 'dias_descuento', v_descuento);
END $function$;

CREATE OR REPLACE FUNCTION privado.bandeja_aprobacion(p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_incluir_suplencia boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE filas jsonb; n bigint;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' AND NOT public.sitap_es_aprobador_jefes() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  WITH por_decidir AS (
    SELECT s.* FROM public.solicitudes s
     WHERE NOT s.es_ejemplo AND 'aprobar' = ANY(public.sitap_acciones(s.id))
       AND (p_incluir_suplencia OR NOT public.sitap_th() OR NOT s.requiere_primera OR s.estado_v2 = 'aprobada_jefe' OR public.sitap_asignado_aprobador_jefes(s.id)
            OR (s.aprobador_jefes_id IS NULL AND public.sitap_jefe(s.empleado_id)))
  )
  SELECT (SELECT count(*) FROM por_decidir),
         coalesce((SELECT jsonb_agg(x) FROM (
           SELECT s.id, s.numero, e.nombres, s.tipo, tp.nombre AS tipo_permiso, s.fecha_desde, s.fecha_hasta,
                  s.hora_desde, s.hora_hasta, s.cantidad, s.unidad, s.estado_v2 AS estado,
                  s.sin_jefe, s.requiere_primera, s.aprobador_jefes_id IS NOT NULL AS primera_por_designado, public.sitap_asignado_aprobador_jefes(s.id) AS soy_aprobador_designado,
                  s.created_at AS enviada_el
             FROM por_decidir s JOIN public.empleados e ON e.id = s.empleado_id
             LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
            ORDER BY s.created_at LIMIT p_limite OFFSET p_desplazamiento) x), '[]')
    INTO n, filas;
  RETURN jsonb_build_object('filas', filas, 'total', n);
END $function$;

CREATE OR REPLACE FUNCTION privado.sin_aprobador(p_solicitud_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT s.estado_v2 IN ('pendiente', 'aprobada_jefe')
     AND NOT EXISTS (
       SELECT 1
         FROM public.invitaciones i
         JOIN public.user_roles r ON r.user_id = i.user_id
        WHERE i.activa AND i.estado = 'aceptada'
          AND r.role IN ('talento_humano', 'administrador')
          AND (i.user_id IS DISTINCT FROM (SELECT e.usuario_id FROM public.empleados e WHERE e.id = s.empleado_id)
               -- Jefatura con rol Talento Humano, ya revisada por otra cuenta: puede dar su visto bueno final.
               OR (r.role = 'talento_humano' AND s.estado_v2 = 'aprobada_jefe' AND s.aprobador_jefes_id IS NOT NULL
                   AND privado.es_jefe_departamento(s.empleado_id)
                   AND EXISTS (SELECT 1 FROM public.solicitud_pasos sp
                                WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decision = 'aprobada'
                                  AND sp.decidido_por IS DISTINCT FROM i.user_id)))
          -- Quien aprueba debe poder entrar al sistema: el Administrador entra siempre; Talento Humano necesita una ficha activa
          -- (sin ficha la pantalla lo manda a «Sin ficha» y no ve ninguna solicitud).
          AND (r.role = 'administrador' OR EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = i.user_id AND a.activo))
          AND NOT EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = i.user_id AND NOT a.activo))
    FROM public.solicitudes s
   WHERE s.id = p_solicitud_id
$function$;

REVOKE ALL ON FUNCTION privado.es_jefe_departamento(uuid), privado.sitap_aprobador_final() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.es_jefe_departamento(uuid), privado.sitap_aprobador_final() TO authenticated, service_role;
