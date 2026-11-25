-- 0077 Asigna un funcionario como primer aprobador de solicitudes de personas con rol Jefe.
-- El resto conserva su ruta normal: jefe del departamento y aprobación final de TH/Administración.
-- La asignación inicial usa BCL-028 (Perez Emili) si su ficha y cuenta están activas con rol Funcionario.

SELECT set_config('sitap.rpc', '1', true),
       set_config('sitap.motivo', 'Asignación inicial del funcionario para solicitudes de jefes', true);

CREATE TABLE IF NOT EXISTS public.aprobador_solicitudes_jefes (
  id uuid PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000001'::uuid CHECK (id = '00000000-0000-0000-0000-000000000001'::uuid),
  empleado_id uuid REFERENCES public.empleados(id) ON DELETE RESTRICT,
  actualizado_por uuid,
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.aprobador_solicitudes_jefes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.aprobador_solicitudes_jefes FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.aprobador_solicitudes_jefes TO service_role;
CREATE OR REPLACE TRIGGER no_borrar BEFORE DELETE ON public.aprobador_solicitudes_jefes FOR EACH ROW EXECUTE FUNCTION public.sitap_no_borrar();
CREATE OR REPLACE TRIGGER no_vaciar BEFORE TRUNCATE ON public.aprobador_solicitudes_jefes FOR EACH STATEMENT EXECUTE FUNCTION public.sitap_no_borrar();
CREATE OR REPLACE TRIGGER guardia_escritura BEFORE INSERT OR UPDATE ON public.aprobador_solicitudes_jefes FOR EACH ROW EXECUTE FUNCTION public.sitap_guardia();
CREATE OR REPLACE TRIGGER sitap_historial AFTER INSERT OR UPDATE ON public.aprobador_solicitudes_jefes FOR EACH ROW EXECUTE FUNCTION public.log_cambios();
INSERT INTO public.aprobador_solicitudes_jefes(id, empleado_id) VALUES ('00000000-0000-0000-0000-000000000001'::uuid, NULL) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.solicitudes
  ADD COLUMN IF NOT EXISTS aprobador_jefes_id uuid REFERENCES public.empleados(id) ON DELETE RESTRICT;
DO $constraint$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'solicitudes_aprobador_jefes_requiere_primera'
       AND conrelid = 'public.solicitudes'::regclass
  ) THEN
    ALTER TABLE public.solicitudes
      ADD CONSTRAINT solicitudes_aprobador_jefes_requiere_primera
      CHECK (aprobador_jefes_id IS NULL OR requiere_primera);
  END IF;
END
$constraint$;
CREATE INDEX IF NOT EXISTS solicitudes_aprobador_jefes_pendientes
  ON public.solicitudes(aprobador_jefes_id, created_at)
  WHERE aprobador_jefes_id IS NOT NULL AND estado_v2 = 'pendiente';

-- Asignación inicial por código de ficha; si no cumple los requisitos, queda sin asignar y Talento Humano debe elegir a otra persona.
UPDATE public.aprobador_solicitudes_jefes c
   SET empleado_id = (
     SELECT e.id
       FROM public.empleados e
       JOIN public.user_roles r ON r.user_id = e.usuario_id AND r.role = 'funcionario'
       JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
      WHERE e.codigo = 'BCL-028' AND e.activo AND NOT e.es_ejemplo
        AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo)
   ),
       actualizado_en = now()
 WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid AND c.empleado_id IS NULL;

CREATE OR REPLACE FUNCTION public.sitap_es_aprobador_jefes()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.sitap_activa()
     AND public.sitap_rol() = 'funcionario'
     AND (
       EXISTS (
         SELECT 1
           FROM public.aprobador_solicitudes_jefes c
           JOIN public.empleados e ON e.id = c.empleado_id
          WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid AND e.id = public.sitap_ficha() AND e.activo AND NOT e.es_ejemplo
       )
       OR EXISTS (
         SELECT 1
           FROM public.solicitudes s
           JOIN public.empleados e ON e.id = s.aprobador_jefes_id
           JOIN public.user_roles r ON r.user_id = e.usuario_id AND r.role = 'funcionario'
          WHERE s.estado_v2 = 'pendiente' AND s.requiere_primera AND NOT s.es_ejemplo
            AND e.id = public.sitap_ficha() AND e.activo AND NOT e.es_ejemplo
            AND s.empleado_id IS DISTINCT FROM e.id
            AND s.registrado_por IS DISTINCT FROM auth.uid()
       )
     )
$function$;

CREATE OR REPLACE FUNCTION public.sitap_asignado_aprobador_jefes(p_solicitud_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.sitap_activa()
     AND public.sitap_rol() = 'funcionario'
     AND EXISTS (
       SELECT 1
         FROM public.solicitudes s
         JOIN public.empleados e ON e.id = s.aprobador_jefes_id
         JOIN public.user_roles r ON r.user_id = e.usuario_id AND r.role = 'funcionario'
        WHERE s.id = p_solicitud_id AND NOT s.es_ejemplo AND e.id = public.sitap_ficha()
          AND e.activo AND NOT e.es_ejemplo
          AND s.empleado_id IS DISTINCT FROM e.id
          AND s.registrado_por IS DISTINCT FROM auth.uid()
     )
$function$;

CREATE OR REPLACE FUNCTION public.sitap_aprobador_jefes(p_solicitud_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.solicitudes s
     WHERE s.id = p_solicitud_id AND s.estado_v2 = 'pendiente' AND s.requiere_primera
       AND public.sitap_asignado_aprobador_jefes(s.id)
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
  IF v_rol = 'jefe' THEN
    SELECT c.empleado_id INTO v_aprobador
      FROM public.aprobador_solicitudes_jefes c
      JOIN public.empleados e ON e.id = c.empleado_id AND e.activo AND NOT e.es_ejemplo
      JOIN public.user_roles r ON r.user_id = e.usuario_id AND r.role = 'funcionario'
      JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
     WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid
       AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo);
    IF v_aprobador IS NULL THEN RAISE EXCEPTION 'APROBADOR_JEFES_NO_CONFIGURADO'; END IF;
    NEW.aprobador_jefes_id := v_aprobador;
    NEW.requiere_primera := true;
  END IF;
  RETURN NEW;
END $function$;
CREATE OR REPLACE TRIGGER j_asignar_aprobador_primera_jefes
  BEFORE INSERT ON public.solicitudes
  FOR EACH ROW EXECUTE FUNCTION privado.asignar_aprobador_primera_jefes();

CREATE OR REPLACE FUNCTION privado.configuracion_aprobador_jefes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir(true);
  RETURN jsonb_build_object(
    'asignado', (
      SELECT jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nombres', e.nombres,
                                'cargo', e.cargo, 'departamento', coalesce(d.nombre, e.departamento))
        FROM public.aprobador_solicitudes_jefes c
        JOIN public.empleados e ON e.id = c.empleado_id
        LEFT JOIN public.departamentos d ON d.id = e.departamento_id
       WHERE c.id = '00000000-0000-0000-0000-000000000001'::uuid),
    'candidatos', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nombres', e.nombres,
                                          'cargo', e.cargo, 'departamento', coalesce(d.nombre, e.departamento))
                       ORDER BY e.nombres, e.codigo)
        FROM public.empleados e
        LEFT JOIN public.departamentos d ON d.id = e.departamento_id
        JOIN public.user_roles r ON r.user_id = e.usuario_id AND r.role = 'funcionario'
        JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
       WHERE e.activo AND NOT e.es_ejemplo
         AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo)),
      '[]'::jsonb));
END $function$;

CREATE OR REPLACE FUNCTION public.configuracion_aprobador_jefes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT privado.configuracion_aprobador_jefes() $function$;

CREATE OR REPLACE FUNCTION privado.configurar_aprobador_jefes(p_empleado_id uuid DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir(true);
  IF p_empleado_id IS NOT NULL AND NOT EXISTS (
       SELECT 1
         FROM public.empleados e
         JOIN public.user_roles r ON r.user_id = e.usuario_id AND r.role = 'funcionario'
         JOIN public.invitaciones i ON i.user_id = e.usuario_id AND i.activa AND i.estado = 'aceptada'
        WHERE e.id = p_empleado_id AND e.activo AND NOT e.es_ejemplo
          AND NOT EXISTS (SELECT 1 FROM public.empleados otra WHERE otra.usuario_id = e.usuario_id AND NOT otra.activo)) THEN
    RAISE EXCEPTION 'APROBADOR_JEFES_INVALIDO';
  END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  INSERT INTO public.aprobador_solicitudes_jefes(id, empleado_id, actualizado_por, actualizado_en)
  VALUES ('00000000-0000-0000-0000-000000000001'::uuid, p_empleado_id, auth.uid(), now())
  ON CONFLICT (id) DO UPDATE
    SET empleado_id = EXCLUDED.empleado_id,
        actualizado_por = EXCLUDED.actualizado_por,
        actualizado_en = EXCLUDED.actualizado_en;
  RETURN privado.configuracion_aprobador_jefes();
END $function$;

CREATE OR REPLACE FUNCTION public.configurar_aprobador_jefes(p_empleado_id uuid DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT privado.configurar_aprobador_jefes(p_empleado_id) $function$;

CREATE OR REPLACE FUNCTION privado.sitap_acciones(p_id uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.solicitudes; v_etapa text;
BEGIN
  SELECT * INTO s FROM public.solicitudes WHERE id = p_id;
  IF s.id IS NULL OR (NOT public.sitap_visible(s.empleado_id) AND NOT public.sitap_asignado_aprobador_jefes(s.id))
     OR s.estado_v2 IN ('rechazada', 'anulada', 'aprobada') THEN RETURN '{}'; END IF;
  IF s.empleado_id IS NOT DISTINCT FROM public.sitap_ficha() OR s.registrado_por = auth.uid() THEN RETURN '{}'; END IF;
  v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
  IF (v_etapa = 'primera' AND (
        public.sitap_th()
        OR (s.aprobador_jefes_id IS NULL AND public.sitap_jefe(s.empleado_id))
        OR public.sitap_aprobador_jefes(s.id)))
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
DECLARE s public.solicitudes; v_etapa text; v_estado text; v_propia boolean; v_saldo jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  IF p_accion IS NULL OR p_accion NOT IN ('aprobar', 'rechazar', 'anular') THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  SELECT * INTO s FROM public.solicitudes WHERE id = p_solicitud_id FOR UPDATE;
  IF s.id IS NULL OR (NOT public.sitap_visible(s.empleado_id) AND NOT public.sitap_asignado_aprobador_jefes(s.id)) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  v_propia := s.empleado_id = public.sitap_ficha();
  IF s.estado_v2 IN ('rechazada', 'anulada') THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
  IF p_accion IN ('rechazar', 'anular') AND length(trim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'MOTIVO_REQUERIDO'; END IF;
  IF p_accion = 'anular' THEN
    IF coalesce(current_setting('sitap.baja', true), '') <> '1' THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
    v_etapa := 'anulacion'; v_estado := 'anulada';
  ELSE
    IF v_propia OR s.registrado_por = auth.uid() THEN RAISE EXCEPTION 'AUTOAPROBACION'; END IF;
    IF s.estado_v2 = 'aprobada' THEN RAISE EXCEPTION 'ESTADO_INVALIDO'; END IF;
    v_etapa := CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN 'primera' ELSE 'final' END;
    IF v_etapa = 'primera' THEN
      IF NOT public.sitap_th()
         AND NOT (s.aprobador_jefes_id IS NULL AND public.sitap_jefe(s.empleado_id))
         AND NOT public.sitap_aprobador_jefes(s.id) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
    ELSE
      IF NOT public.sitap_th() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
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
          auth.uid(), public.sitap_ficha(), public.sitap_rol(), v_etapa = 'primera' AND public.sitap_th(), p_motivo, s.es_ejemplo);
  UPDATE public.solicitudes
     SET estado_v2 = v_estado,
         motivo_resolucion = CASE WHEN p_accion IN ('rechazar', 'anular') THEN p_motivo ELSE NULL END
   WHERE id = s.id;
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

CREATE OR REPLACE FUNCTION privado.bandeja_aprobacion(
  p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_incluir_suplencia boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE filas jsonb; n bigint;
BEGIN
  PERFORM public.sitap_exigir();
  IF public.sitap_rol() = 'funcionario' AND NOT public.sitap_es_aprobador_jefes() THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  WITH por_decidir AS (
    SELECT s.* FROM public.solicitudes s
     WHERE NOT s.es_ejemplo AND 'aprobar' = ANY(public.sitap_acciones(s.id))
       AND (p_incluir_suplencia OR NOT public.sitap_th() OR NOT s.requiere_primera OR s.estado_v2 = 'aprobada_jefe')
  )
  SELECT (SELECT count(*) FROM por_decidir),
         coalesce((SELECT jsonb_agg(x) FROM (
           SELECT s.id, s.numero, e.nombres, s.tipo, tp.nombre AS tipo_permiso, s.fecha_desde, s.fecha_hasta,
                  s.hora_desde, s.hora_hasta, s.cantidad, s.unidad, s.estado_v2 AS estado,
                  s.sin_jefe, s.requiere_primera, s.aprobador_jefes_id IS NOT NULL AS primera_por_funcionario,
                  s.created_at AS enviada_el
             FROM por_decidir s JOIN public.empleados e ON e.id = s.empleado_id
             LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
            ORDER BY s.created_at LIMIT p_limite OFFSET p_desplazamiento) x), '[]')
    INTO n, filas;
  RETURN jsonb_build_object('filas', filas, 'total', n);
END $function$;

CREATE OR REPLACE FUNCTION privado.listar_solicitudes(
  p_propias boolean DEFAULT false, p_estado text DEFAULT NULL::text, p_tipo text DEFAULT NULL::text,
  p_limite integer DEFAULT 25, p_desplazamiento integer DEFAULT 0, p_mostrar_ejemplo boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE filas jsonb; n bigint;
BEGIN
  PERFORM public.sitap_exigir();
  WITH visibles AS (
    SELECT s.*
      FROM public.solicitudes s
     WHERE public.sitap_visible(s.empleado_id)
       AND (NOT p_propias OR s.empleado_id = public.sitap_ficha())
       AND (NOT s.es_ejemplo OR (p_mostrar_ejemplo AND public.sitap_rol() = 'administrador'))
       AND (p_estado IS NULL OR s.estado_v2 = p_estado)
       AND (p_tipo IS NULL OR s.tipo = p_tipo)
  )
  SELECT (SELECT count(*) FROM visibles),
         coalesce((SELECT jsonb_agg(x) FROM (
           SELECT s.id, s.numero, s.empleado_id, e.nombres, s.tipo, tp.nombre AS tipo_permiso, s.fecha_desde, s.fecha_hasta,
                  s.hora_desde, s.hora_hasta, s.cantidad, s.unidad,
                  s.estado_v2 AS estado, s.sin_jefe, s.aprobador_jefes_id IS NOT NULL AS primera_por_funcionario,
                  s.es_ejemplo, s.created_at AS enviada_el,
                  (s.estado_v2 = 'aprobada' AND s.fecha_hasta < (now() AT TIME ZONE 'America/Guayaquil')::date) AS ya_gozada
             FROM visibles s JOIN public.empleados e ON e.id = s.empleado_id
             LEFT JOIN public.tipos_permiso tp ON tp.id = s.tipo_permiso_id
            ORDER BY s.created_at DESC
            LIMIT least(p_limite, 5000) OFFSET p_desplazamiento) x), '[]')
    INTO n, filas;
  RETURN jsonb_build_object('filas', filas, 'total', n);
END $function$;

CREATE OR REPLACE FUNCTION privado.detalle_solicitud(p_solicitud_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.solicitudes; resultado jsonb;
BEGIN
  PERFORM public.sitap_exigir();
  SELECT * INTO s FROM public.solicitudes WHERE id = p_solicitud_id;
  IF s.id IS NULL OR (NOT public.sitap_visible(s.empleado_id) AND NOT public.sitap_asignado_aprobador_jefes(s.id)) THEN RAISE EXCEPTION 'SIN_PERMISO'; END IF;
  resultado := jsonb_build_object(
    'id', s.id, 'numero', s.numero, 'planificacion_id', s.planificacion_id, 'empleado_id', s.empleado_id,
    'nombres', (SELECT nombres FROM public.empleados WHERE id = s.empleado_id), 'tipo', s.tipo,
    'tipo_permiso', (SELECT nombre FROM public.tipos_permiso WHERE id = s.tipo_permiso_id),
    'fecha_desde', s.fecha_desde, 'fecha_hasta', s.fecha_hasta, 'hora_desde', s.hora_desde, 'hora_hasta', s.hora_hasta,
    'cantidad', s.cantidad, 'unidad', s.unidad, 'estado', s.estado_v2, 'motivo', s.motivo,
    'motivo_resolucion', s.motivo_resolucion, 'destino', s.destino, 'adjunto_path', s.adjunto_path,
    'sin_jefe', s.sin_jefe, 'sin_aprobador', privado.sin_aprobador(s.id), 'requiere_primera', s.requiere_primera,
    'enviada_en', s.created_at,
    'jefe_nombre', CASE WHEN s.estado_v2 = 'pendiente' AND s.requiere_primera THEN coalesce(
      (SELECT nombres FROM public.empleados WHERE id = s.aprobador_jefes_id),
      (SELECT j.nombres FROM public.empleados e JOIN public.departamentos d ON d.id = e.departamento_id
        JOIN public.empleados j ON j.id = d.jefe_id WHERE e.id = s.empleado_id)) END,
    'primera_por_funcionario', s.aprobador_jefes_id IS NOT NULL,
    'ya_gozada', s.estado_v2 = 'aprobada' AND s.fecha_hasta < (now() AT TIME ZONE 'America/Guayaquil')::date,
    'reemplazo', (SELECT nombres FROM public.empleados WHERE id = s.reemplazo_id),
    'acciones', public.sitap_acciones(s.id),
    'pasos', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                   'etapa', p.etapa, 'decision', p.decision,
                   'nombre', coalesce(e.nombres, CASE WHEN i.correo IS NOT NULL THEN 'Cuenta del sistema' END, 'No registrado'),
                   'fecha', p.decidido_en, 'motivo', p.motivo, 'como_suplente', p.como_suplente) ORDER BY p.decidido_en), '[]')
                FROM public.solicitud_pasos p
                LEFT JOIN public.empleados e ON e.usuario_id = p.decidido_por
                LEFT JOIN public.invitaciones i ON i.user_id = p.decidido_por
               WHERE p.solicitud_id = s.id));
  IF public.sitap_th() OR s.empleado_id = public.sitap_ficha() THEN
    resultado := resultado || jsonb_build_object('saldo', public.saldo_vacaciones(s.empleado_id));
  END IF;
  RETURN resultado;
END $function$;

CREATE OR REPLACE FUNCTION public.avisos_pendientes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.sitap_exigir();
  RETURN jsonb_build_object(
    'no_leidos', (SELECT count(*) FROM public.avisos WHERE user_id = auth.uid() AND leido_en IS NULL),
    'por_aprobar', CASE WHEN public.sitap_rol() = 'funcionario' AND NOT public.sitap_es_aprobador_jefes()
                        THEN 0 ELSE (privado.bandeja_aprobacion() ->> 'total')::int END,
    'avisos', (SELECT coalesce(jsonb_agg(x), '[]') FROM (
                 SELECT id, tipo, params, solicitud_id FROM public.avisos
                  WHERE user_id = auth.uid() AND leido_en IS NULL ORDER BY creado_en DESC LIMIT 25) x));
END $function$;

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
  f := public.sitap_ficha(); r := public.sitap_rol();
  RETURN jsonb_build_object(
    'rol', r, 'funcionario_id', f,
    'tipo_personal', (SELECT tipo_personal FROM public.empleados WHERE id = f),
    'cargo', (SELECT cargo FROM public.empleados WHERE id = f),
    'departamento', (SELECT coalesce(d.nombre, e.departamento) FROM public.empleados e
                      LEFT JOIN public.departamentos d ON d.id = e.departamento_id WHERE e.id = f),
    'puede_aprobar_jefes', public.sitap_es_aprobador_jefes(),
    'estado_cuenta', CASE WHEN f IS NULL AND r <> 'administrador' THEN 'sin_ficha' ELSE 'ok' END,
    'sin_ficha', f IS NULL,
    'nombre', coalesce((SELECT nombres FROM public.empleados WHERE id = f),
                       (SELECT correo FROM public.invitaciones WHERE user_id = auth.uid())),
    'personal_activo', (SELECT count(*) FROM public.empleados WHERE activo AND NOT es_ejemplo AND public.sitap_visible(id)),
    'pendientes', (SELECT count(*) FROM public.solicitudes
                    WHERE estado_v2 IN ('pendiente', 'aprobada_jefe') AND NOT es_ejemplo AND public.sitap_visible(empleado_id)));
END $function$;

ALTER POLICY tanda_adjunto_solicitud_leer ON storage.objects
USING (bucket_id = 'adjuntos-solicitudes' AND public.sitap_activa() AND (
  public.sitap_th()
  OR (storage.foldername(name))[1] = public.sitap_ficha()::text
  OR EXISTS (SELECT 1 FROM public.solicitudes s WHERE s.adjunto_path = objects.name AND public.sitap_jefe(s.empleado_id))
  OR EXISTS (SELECT 1 FROM public.solicitudes s WHERE s.adjunto_path = objects.name AND public.sitap_asignado_aprobador_jefes(s.id))
));

REVOKE ALL ON FUNCTION public.sitap_es_aprobador_jefes(), public.sitap_asignado_aprobador_jefes(uuid), public.sitap_aprobador_jefes(uuid),
  public.configuracion_aprobador_jefes(), public.configurar_aprobador_jefes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sitap_es_aprobador_jefes(), public.sitap_asignado_aprobador_jefes(uuid), public.sitap_aprobador_jefes(uuid),
  public.configuracion_aprobador_jefes(), public.configurar_aprobador_jefes(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION privado.configuracion_aprobador_jefes(), privado.configurar_aprobador_jefes(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION privado.configuracion_aprobador_jefes(), privado.configurar_aprobador_jefes(uuid) TO authenticated, service_role;
