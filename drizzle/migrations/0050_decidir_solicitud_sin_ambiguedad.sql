-- 0050 Aprobar, rechazar y anular solicitudes: corrección de raíz (hallazgo del 21/11/2026).
-- Defecto: `privado.sitap_decidir` (la función que usan aprobar_solicitud, rechazar_solicitud y anular_solicitud) declara variables llamadas
-- `destino` y `etapa`, que son también columnas de `solicitudes` (`destino`, agregada en 0013) y de `solicitud_pasos` (`etapa`).
-- Postgres responde «column reference "destino" is ambiguous» y la decisión no se guarda: NINGUNA solicitud podía aprobarse, rechazarse ni anularse
-- desde la base (verificado en la réplica local con las 47 migraciones). No se notó porque el flujo nunca se probó contra la base con datos.
-- Cambio (idempotente; no borra nada; no toca `auth`; no cambia tablas): se reescribe completa, con las MISMAS reglas, usando nombres
-- que no chocan con ninguna columna (prefijo `v_`) y calificando las columnas. Las reglas no cambian:
--   - Aprobar: primera aprobación (Jefe, o Talento Humano/Administrador como suplente) y aprobación final (Talento Humano/Administrador);
--     nadie aprueba lo propio ni lo que registró; quien dio la primera no da la final; se vuelve a validar el saldo antes de la final.
--   - Rechazar y anular: motivo de 10 o más caracteres. El Funcionario solo anula lo suyo mientras está Pendiente; lo aprobado solo lo anula
--     Talento Humano/Administrador.
--   - Cada decisión deja su paso (quién, cuándo, qué), avisa a la persona y, si hay reemplazo, al reemplazo.
-- Reversa: restaurar el texto de 0018+0026 (que no funciona); no hay datos que revertir.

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
    -- El Funcionario solo anula lo suyo mientras está Pendiente; lo demás, solo Talento Humano / Administrador.
    IF NOT public.sitap_th() AND NOT (v_propia AND s.estado_v2 = 'pendiente') THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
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
