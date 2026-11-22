-- 0056 Nadie anula solicitudes a mano (decisión del dueño, 22/11/2026).
-- «El funcionario no puede anular la solicitud, ni Talento Humano: cumple su ciclo de ir aprobando por cada uno; si se aprueba
-- o se rechaza, queda registrado.» Una solicitud equivocada la rechaza quien la revisa, con su motivo, y la persona crea otra.
-- Días aprobados que no se tomaron: Talento Humano los devuelve con «Corrección» del saldo (queda en el historial).
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas ni permisos; las solicitudes ya anuladas quedan igual):
--   - privado.sitap_acciones: ya no ofrece «anular» a nadie; solo «aprobar» y «rechazar» a quien le toca decidir.
--   - privado.sitap_decidir: rechaza «anular» (SIN_PERMISO), salvo la anulación automática de «Dar de baja».
--   - privado.dar_baja_funcionario: marca `sitap.baja` solo mientras anula lo pendiente o futuro de la persona que sale, y
--     después vuelve a poner el motivo de la baja (antes el historial de la ficha quedaba con «Baja del funcionario»).
--   public.anular_solicitud se queda (quitarla exigiría DROP) y ahora responde SIN_PERMISO.
-- Funciones reescritas completas; sitap_decidir es el texto de la 0050 con solo el cambio de «anular».

CREATE OR REPLACE FUNCTION privado.sitap_acciones(p_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  s public.solicitudes;
  v_etapa text;
BEGIN
  SELECT * INTO s FROM public.solicitudes WHERE id = p_id;
  IF NOT public.sitap_visible(s.empleado_id) OR s.estado_v2 IN ('rechazada', 'anulada', 'aprobada') THEN RETURN '{}'; END IF;
  -- Nadie decide lo propio ni lo que registró a nombre de otra persona.
  IF s.empleado_id IS NOT DISTINCT FROM public.sitap_ficha() OR s.registrado_por = auth.uid() THEN RETURN '{}'; END IF;
  v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
  IF (v_etapa = 'primera' AND (public.sitap_th() OR public.sitap_jefe(s.empleado_id)))
     OR (v_etapa = 'final' AND public.sitap_th() AND NOT EXISTS (
           SELECT 1 FROM public.solicitud_pasos sp
            WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decidido_por = auth.uid())) THEN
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
DECLARE
  s public.solicitudes;
  v_etapa text;
  v_estado text;
  v_propia boolean;
  v_saldo jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  IF p_accion IS NULL OR p_accion NOT IN ('aprobar', 'rechazar', 'anular') THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;

  SELECT * INTO s FROM public.solicitudes WHERE id = p_solicitud_id FOR UPDATE;
  IF s.id IS NULL OR NOT public.sitap_visible(s.empleado_id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  v_propia := s.empleado_id = public.sitap_ficha();
  IF s.estado_v2 IN ('rechazada', 'anulada') THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  IF p_accion IN ('rechazar', 'anular') AND length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;

  IF p_accion = 'anular' THEN
    -- Nadie anula a mano: la solicitud cumple su ciclo y se aprueba o se rechaza. Solo «Dar de baja» anula, por sistema,
    -- lo pendiente o futuro de la persona que sale (marca `sitap.baja`, que pone privado.dar_baja_funcionario).
    IF coalesce(current_setting('sitap.baja', true), '') <> '1' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
    v_etapa := 'anulacion';
    v_estado := 'anulada';
  ELSE
    -- Nadie aprueba ni rechaza lo propio ni lo que registró a nombre de otra persona.
    IF v_propia OR s.registrado_por = auth.uid() THEN RAISE EXCEPTION 'AUTOAPROBACION'; END IF;
    IF s.estado_v2 = 'aprobada' THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
    v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
    IF v_etapa = 'primera' THEN
      IF NOT public.sitap_th() AND NOT public.sitap_jefe(s.empleado_id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
    ELSE
      IF NOT public.sitap_th() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
      -- Quien dio la primera aprobación no da la final.
      IF EXISTS (SELECT 1 FROM public.solicitud_pasos sp
                  WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decidido_por = auth.uid()) THEN
        RAISE EXCEPTION 'AUTOAPROBACION';
      END IF;
    END IF;
    v_estado := CASE WHEN p_accion = 'rechazar' THEN 'rechazada' WHEN v_etapa = 'primera' THEN 'aprobada_jefe' ELSE 'aprobada' END;
    -- Antes de la aprobación final se vuelve a comprobar el saldo (puede haber cambiado desde que se pidió).
    IF v_estado = 'aprobada' AND s.dias_descuento > 0 THEN
      PERFORM 1 FROM public.empleados e WHERE e.id = s.empleado_id FOR UPDATE;
      v_saldo := public.saldo_vacaciones(s.empleado_id);
      IF v_saldo ->> 'saldo' IS NULL THEN RAISE EXCEPTION 'SALDO_NO_CONFIGURADO'; END IF;
      IF s.dias_descuento > (v_saldo ->> 'saldo')::numeric THEN RAISE EXCEPTION 'SALDO_INSUFICIENTE'; END IF;
    END IF;
  END IF;

  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', coalesce(p_motivo, ''), true);
  INSERT INTO public.solicitud_pasos(solicitud_id, etapa, decision, decidido_por, empleado_id, rol, como_suplente, motivo, es_ejemplo)
  VALUES (s.id, v_etapa,
          CASE p_accion WHEN 'rechazar' THEN 'rechazada' WHEN 'anular' THEN 'anulada' ELSE 'aprobada' END,
          auth.uid(), public.sitap_ficha(), public.sitap_rol(), v_etapa = 'primera' AND public.sitap_th(), p_motivo, s.es_ejemplo);
  UPDATE public.solicitudes
     SET estado_v2 = v_estado,
         motivo_resolucion = CASE WHEN p_accion IN ('rechazar', 'anular') THEN p_motivo ELSE NULL END
   WHERE id = s.id;

  -- Aviso a la persona; y al reemplazo cuando la solicitud queda aprobada o anulada.
  INSERT INTO public.avisos(user_id, tipo, solicitud_id, params, clave)
  SELECT e.usuario_id, 'solicitud', s.id, jsonb_build_object('estado', v_estado), s.id || ':' || v_estado
    FROM public.empleados e WHERE e.id = s.empleado_id AND e.usuario_id IS NOT NULL
  ON CONFLICT (clave) DO NOTHING;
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

CREATE OR REPLACE FUNCTION privado.dar_baja_funcionario(p_empleado_id uuid, p_motivo text, p_fecha_baja date DEFAULT ((now() AT TIME ZONE 'America/Guayaquil'::text))::date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  e public.empleados;
  s record;
BEGIN
  PERFORM public.sitap_exigir(true);
  IF length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  SELECT * INTO e FROM public.empleados WHERE id = p_empleado_id AND activo FOR UPDATE;
  IF e.id IS NULL THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  IF p_fecha_baja < e.fecha_ingreso THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = e.usuario_id AND role = 'administrador')
     AND (SELECT count(*) FROM public.user_roles WHERE role = 'administrador') <= 1 THEN
    RAISE EXCEPTION 'ULTIMO_ADMINISTRADOR';
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  -- Lo pendiente, o lo aprobado que aún no empieza, se anula por sistema (la única anulación que queda).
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
