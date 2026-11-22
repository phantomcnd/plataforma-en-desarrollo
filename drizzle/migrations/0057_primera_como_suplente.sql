-- 0057 Una solicitud ya no queda trabada cuando la primera aprobación se dio en lugar del jefe (decisión del dueño, 22/11/2026).
-- Caso: alguien de Talento Humano, en un departamento con jefe, pide; el Administrador da la primera aprobación en lugar del
-- jefe. Antes nadie podía dar la final: el Administrador ya había dado la primera, la solicitud es de Talento Humano y al jefe
-- ya no le toca. Ahora, como en Latacunga («continuar sin la firma del jefe»): si Talento Humano o el Administrador dieron la
-- primera EN LUGAR DEL JEFE (solicitud_pasos.como_suplente = true), esa misma persona puede dar la final.
-- No cambia: nadie decide lo propio ni lo que registró a nombre de otra persona; quien dio la primera COMO JEFE no da la final.
-- como_suplente ya se guarda así desde la 0018: primera etapa decidida por Talento Humano o el Administrador (sitap_jefe exige
-- el rol «jefe», así que nunca coincide con ellos).
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas, datos ni permisos):
--   - privado.sitap_acciones y privado.sitap_decidir: texto de la 0056 con solo esta condición agregada
--     (`AND sp.como_suplente IS NOT TRUE`). La bandeja «Por aprobar» y el detalle usan sitap_acciones: se corrigen solos.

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
            WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decidido_por = auth.uid()
              AND sp.como_suplente IS NOT TRUE)) THEN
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
      -- Quien dio la primera aprobación como jefe no da la final. Si Talento Humano o el Administrador la dio
      -- en lugar del jefe (como_suplente), esa misma persona sí puede dar la final (como Latacunga).
      IF EXISTS (SELECT 1 FROM public.solicitud_pasos sp
                  WHERE sp.solicitud_id = s.id AND sp.etapa = 'primera' AND sp.decidido_por = auth.uid()
                    AND sp.como_suplente IS NOT TRUE) THEN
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
