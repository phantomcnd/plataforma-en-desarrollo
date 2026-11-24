-- 0069 Mensajes claros en las solicitudes y «sin aprobador» exacto (decisión del dueño, 24/11/2026: «corrígelo»).
-- Revisión de punta a punta del flujo de solicitudes y aprobación. Tres defectos de la base, sin cambiar ninguna regla de negocio:
--   1. privado.sitap_decidir: al dar la aprobación final, si el saldo ya no alcanza, lanzaba SALDO_INSUFICIENTE, cuyo texto está escrito
--      para quien pide («reduzca los días»). Quien aprueba no puede hacerlo. Ahora lanza SALDO_YA_NO_ALCANZA (texto propio: se rechaza
--      con motivo y la persona pide de nuevo).
--   2. privado.crear_solicitud (justificar): fuera de plazo lanzaba FECHA_PASADA («use Justificar», cuando la persona ya está en
--      Justificar); un día sin nada que justificar y una justificación ya hecha lanzaban ESTADO_INVALIDO («ya no se puede cambiar»).
--      Ahora: JUSTIFICACION_FUERA_DE_PLAZO (trae el plazo en días), NADA_QUE_JUSTIFICAR y JUSTIFICACION_EN_TRAMITE.
--   3. privado.sin_aprobador: contaba como aprobadora a una cuenta de Talento Humano sin ficha, que no puede entrar al sistema (la
--      pantalla la manda a «Sin ficha»). Ahora Talento Humano cuenta solo con ficha activa; el Administrador cuenta siempre.
-- Cambio (idempotente; no borra nada; no toca `auth`, tablas, datos ni permisos): reescribe completas las tres funciones (misma firma;
-- texto de la 0048, la 0057 y la 0039 con solo estas líneas cambiadas). No cambia ningún dato.
-- Orden: va DESPUÉS de la 0067 y la 0068 (el diario no puede quedar con un hueco).
-- Reversa: volver a aplicar privado.crear_solicitud de la 0048, privado.sitap_decidir de la 0057 y privado.sin_aprobador de la 0039.

CREATE OR REPLACE FUNCTION privado.crear_solicitud(
  p_tipo text, p_fecha_desde date, p_fecha_hasta date, p_empleado_id uuid DEFAULT NULL::uuid,
  p_tipo_permiso_id uuid DEFAULT NULL::uuid, p_hora_desde time DEFAULT NULL::time, p_hora_hasta time DEFAULT NULL::time,
  p_destino text DEFAULT NULL::text, p_motivo text DEFAULT NULL::text, p_reemplazo_id uuid DEFAULT NULL::uuid,
  p_justifica text DEFAULT NULL::text, p_adjunto_path text DEFAULT NULL::text)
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
                       WHERE d.id = e.departamento_id AND jefe.activo AND r.role = 'jefe');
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
                            'requiere_primera', primera, 'sin_jefe', sinj, 'dias_descuento', v_descuento);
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

CREATE OR REPLACE FUNCTION privado.sin_aprobador(p_solicitud_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $f$
  SELECT s.estado_v2 IN ('pendiente', 'aprobada_jefe')
     AND NOT EXISTS (
       SELECT 1
         FROM public.invitaciones i
         JOIN public.user_roles r ON r.user_id = i.user_id
        WHERE i.activa AND i.estado = 'aceptada'
          AND r.role IN ('talento_humano', 'administrador')
          AND i.user_id IS DISTINCT FROM (SELECT e.usuario_id FROM public.empleados e WHERE e.id = s.empleado_id)
          -- Quien aprueba debe poder entrar al sistema: el Administrador entra siempre; Talento Humano necesita una ficha activa
          -- (sin ficha la pantalla lo manda a «Sin ficha» y no ve ninguna solicitud).
          AND (r.role = 'administrador' OR EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = i.user_id AND a.activo))
          AND NOT EXISTS (SELECT 1 FROM public.empleados a WHERE a.usuario_id = i.user_id AND NOT a.activo))
    FROM public.solicitudes s
   WHERE s.id = p_solicitud_id
$f$;
