-- 0048 Operativos por día y hora, una sola medición de solicitudes (decisión del dueño, 21/11/2026).
-- Regla tomada de Latacunga (`permisosEmpleadosHelper.js: modoSolicitud`, `PermisoPlanificacion::duracionDePermiso`):
--   - Personal OPERATIVO: toda solicitud (días u horas) se pide con «sale: día y hora» y «regresa: día y hora»; la duración es el tiempo
--     transcurrido. Si el tipo es por días: horas ÷ 24 (una guardia de 24 h = 1 día).
--   - Resto del personal: como hasta ahora (días calendario con el primero y el último; permisos por horas dentro de un mismo día).
-- Cambios (todo idempotente; no borra nada; no toca `auth`; no cambia tablas):
--   1. privado.medir_solicitud: ÚNICA fuente de verdad de la duración, el rango, el descuento y el máximo de una solicitud.
--   2. privado.cruce_de: ÚNICA consulta de «con cuál solicitud se cruza».
--   3. privado.crear_solicitud y privado.previsualizar_solicitud (7 y 4 parámetros) se reescriben completas sobre las dos anteriores.
--      Antes había dos copias de la misma lógica (una por función) que podían diferir. La vista previa ahora avisa el error en vez de callar.
--   4. privado.mi_resumen entrega `tipo_personal` para que la pantalla sepa qué formulario mostrar.
-- Las firmas públicas no cambian (no se borra ni se duplica ninguna función).
-- Reversa: restaurar el texto de crear_solicitud (0018+0026+0034+0035+0047), previsualizar_solicitud (0023+0026) y mi_resumen (0039).

CREATE OR REPLACE FUNCTION privado.medir_solicitud(
  p_operativo boolean, p_tipo text, p_tipo_permiso_id uuid,
  p_fecha_desde date, p_fecha_hasta date, p_hora_desde time, p_hora_hasta time)
 RETURNS TABLE(m_unidad text, m_cantidad numeric, m_descuento numeric, m_rango tsrange, m_requiere_respaldo boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  t public.tipos_permiso;
  v_ini timestamp;
  v_fin timestamp;
BEGIN
  IF p_fecha_desde IS NULL OR p_fecha_hasta IS NULL OR p_fecha_hasta < p_fecha_desde THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;

  -- Qué se pide: vacaciones, o un permiso del catálogo (el ámbito debe coincidir con el tipo de solicitud).
  IF p_tipo = 'vacaciones' THEN
    m_unidad := 'dias';
    m_requiere_respaldo := false;
  ELSIF p_tipo IN ('permiso_personal', 'permiso_institucional') THEN
    SELECT * INTO t FROM public.tipos_permiso
     WHERE id = p_tipo_permiso_id AND activo
       AND ambito = CASE p_tipo WHEN 'permiso_personal' THEN 'personal' ELSE 'institucional' END;
    IF t.id IS NULL THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF;
    m_unidad := t.unidad;
    m_requiere_respaldo := t.requiere_respaldo;
  ELSE
    RAISE EXCEPTION 'FUERA_DE_CATALOGO';
  END IF;

  -- Cuánto dura y qué tiempo ocupa.
  IF p_operativo THEN
    IF p_hora_desde IS NULL OR p_hora_hasta IS NULL THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
    v_ini := p_fecha_desde + p_hora_desde;
    v_fin := p_fecha_hasta + p_hora_hasta;
    IF v_fin <= v_ini THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
    m_cantidad := round(extract(epoch FROM v_fin - v_ini) / CASE m_unidad WHEN 'horas' THEN 3600 ELSE 86400 END, 4);
  ELSIF m_unidad = 'horas' THEN
    IF p_fecha_desde <> p_fecha_hasta OR p_hora_desde IS NULL OR p_hora_hasta IS NULL OR p_hora_hasta <= p_hora_desde THEN
      RAISE EXCEPTION 'FECHAS_INVALIDAS';
    END IF;
    v_ini := p_fecha_desde + p_hora_desde;
    v_fin := p_fecha_hasta + p_hora_hasta;
    m_cantidad := round(extract(epoch FROM v_fin - v_ini) / 3600, 4);
  ELSE
    v_ini := p_fecha_desde::timestamp;
    v_fin := (p_fecha_hasta + 1)::timestamp;
    m_cantidad := p_fecha_hasta - p_fecha_desde + 1;
  END IF;
  m_rango := tsrange(v_ini, v_fin, '[)');

  -- Máximo por solicitud del tipo (en la unidad del tipo).
  IF t.id IS NOT NULL AND t.maximo IS NOT NULL AND m_cantidad > t.maximo THEN
    RAISE EXCEPTION 'MAXIMO_EXCEDIDO' USING DETAIL = jsonb_build_object('max', t.maximo, 'unidad', m_unidad)::text;
  END IF;

  -- Cuántos días de vacaciones descuenta.
  IF p_tipo = 'vacaciones' THEN
    m_descuento := m_cantidad;
  ELSIF t.descuenta_vacaciones THEN
    IF m_unidad = 'dias' THEN
      m_descuento := m_cantidad;
    ELSE
      SELECT m_cantidad / valor INTO m_descuento FROM public.parametros WHERE clave = 'horas_por_dia';
      IF m_descuento IS NULL THEN RAISE EXCEPTION 'SALDO_NO_CONFIGURADO'; END IF;
    END IF;
  ELSE
    m_descuento := 0;
  END IF;
  RETURN NEXT;
END $function$;

CREATE OR REPLACE FUNCTION privado.cruce_de(p_empleado uuid, p_rango tsrange)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT jsonb_build_object('id', s.id, 'numero', s.numero, 'tipo', s.tipo, 'desde', s.fecha_desde,
                            'hasta', s.fecha_hasta, 'estado', s.estado_v2)
    FROM public.solicitudes s
   WHERE s.empleado_id = p_empleado
     AND s.tipo <> 'justificacion'
     AND s.estado_v2 IN ('pendiente', 'aprobada_jefe', 'aprobada')
     AND s.rango && p_rango
   ORDER BY s.fecha_desde
   LIMIT 1
$function$;

REVOKE ALL ON FUNCTION privado.medir_solicitud(boolean, text, uuid, date, date, time, time) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION privado.cruce_de(uuid, tsrange) FROM PUBLIC, anon, authenticated;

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
    IF NOT public.sitap_th() AND (v_plazo IS NULL OR p_fecha_desde < v_hoy - v_plazo::integer) THEN RAISE EXCEPTION 'FECHA_PASADA'; END IF;
    -- El hecho debe existir y no estar ya justificado ni tener otra justificación en curso.
    SELECT f INTO v_evento
      FROM jsonb_array_elements(public.asistencia_periodo(p_fecha_desde, p_fecha_hasta, eid, 5000, 0) -> 'filas') f
     WHERE f ->> 'empleado_id' = eid::text LIMIT 1;
    IF v_evento IS NULL OR NOT (CASE p_justifica
         WHEN 'atraso' THEN (v_evento ->> 'atraso')::numeric > 0 AND NOT (v_evento ->> 'justificado_atraso')::boolean
         WHEN 'falta' THEN (v_evento ->> 'falta')::boolean AND NOT (v_evento ->> 'justificado_falta')::boolean
         WHEN 'salida_anticipada' THEN (v_evento ->> 'salida_anticipada')::numeric > 0 AND NOT (v_evento ->> 'justificado_salida')::boolean
         ELSE false END) THEN
      RAISE EXCEPTION 'ESTADO_INVALIDO';
    END IF;
    IF EXISTS (SELECT 1 FROM public.solicitudes
                WHERE empleado_id = eid AND tipo = 'justificacion' AND fecha_desde = p_fecha_desde AND justifica = p_justifica
                  AND estado_v2 IN ('pendiente', 'aprobada_jefe', 'aprobada')) THEN
      RAISE EXCEPTION 'ESTADO_INVALIDO';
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

CREATE OR REPLACE FUNCTION privado.previsualizar_solicitud(
  p_tipo text, p_fecha_desde date, p_fecha_hasta date, p_empleado_id uuid DEFAULT NULL::uuid,
  p_tipo_permiso_id uuid DEFAULT NULL::uuid, p_hora_desde time DEFAULT NULL::time, p_hora_hasta time DEFAULT NULL::time)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  eid uuid := coalesce(p_empleado_id, public.sitap_ficha());
  e public.empleados;
  m record;
  saldo jsonb;
  detalle text;
BEGIN
  PERFORM public.sitap_exigir();
  IF eid IS NULL THEN RAISE EXCEPTION 'SIN_FICHA'; END IF;
  IF NOT public.sitap_visible(eid) OR (NOT public.sitap_th() AND eid IS DISTINCT FROM public.sitap_ficha()) THEN
    RAISE EXCEPTION 'SIN_PERMISO';
  END IF;
  SELECT * INTO e FROM public.empleados WHERE id = eid;
  BEGIN
    SELECT * INTO m FROM privado.medir_solicitud(e.tipo_personal = 'operativo', p_tipo, p_tipo_permiso_id,
                                                 p_fecha_desde, p_fecha_hasta, p_hora_desde, p_hora_hasta);
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS detalle = PG_EXCEPTION_DETAIL;
    RETURN jsonb_build_object('error', SQLERRM, 'detalle', detalle);
  END;
  saldo := public.saldo_vacaciones(eid);
  RETURN jsonb_build_object(
    'cantidad', m.m_cantidad,
    'unidad', m.m_unidad,
    'dias_descuento', m.m_descuento,
    'disponible', saldo -> 'disponible',
    'saldo_posterior', CASE WHEN saldo ->> 'disponible' IS NOT NULL THEN (saldo ->> 'disponible')::numeric - m.m_descuento END,
    'cruce', privado.cruce_de(eid, m.m_rango));
END $function$;

CREATE OR REPLACE FUNCTION privado.previsualizar_solicitud(
  p_tipo text, p_fecha_desde date, p_fecha_hasta date, p_empleado_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT privado.previsualizar_solicitud(p_tipo, p_fecha_desde, p_fecha_hasta, p_empleado_id, NULL::uuid, NULL::time, NULL::time)
$function$;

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
  f := public.sitap_ficha();
  r := public.sitap_rol();
  RETURN jsonb_build_object(
    'rol', r,
    'funcionario_id', f,
    'tipo_personal', (SELECT tipo_personal FROM public.empleados WHERE id = f),
    'estado_cuenta', CASE WHEN f IS NULL AND r <> 'administrador' THEN 'sin_ficha' ELSE 'ok' END,
    'sin_ficha', f IS NULL,
    'nombre', coalesce((SELECT nombres FROM public.empleados WHERE id = f),
                       (SELECT correo FROM public.invitaciones WHERE user_id = auth.uid())),
    'personal_activo', (SELECT count(*) FROM public.empleados WHERE activo AND NOT es_ejemplo AND public.sitap_visible(id)),
    'pendientes', (SELECT count(*) FROM public.solicitudes
                    WHERE estado_v2 IN ('pendiente', 'aprobada_jefe') AND NOT es_ejemplo AND public.sitap_visible(empleado_id)));
END $function$;
