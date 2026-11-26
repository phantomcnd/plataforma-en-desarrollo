-- Las solicitudes y los reportes cuentan días laborables. Los rangos completos se
-- conservan para detectar cruces y justificar asistencia.

CREATE OR REPLACE FUNCTION privado.dias_laborables(p_desde date, p_hasta date)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(count(*) FILTER (
    WHERE extract(isodow FROM dia) BETWEEN 1 AND 5
      AND NOT EXISTS (
        SELECT 1 FROM public.feriados f WHERE f.fecha = dia AND f.activo
      )
  ), 0)::numeric
    FROM generate_series(p_desde, p_hasta, interval '1 day') AS serie(dia)
$function$;

CREATE OR REPLACE FUNCTION privado.horas_laborables_en_rango(p_inicio timestamp, p_fin timestamp)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE
    WHEN p_inicio IS NULL OR p_fin IS NULL OR p_fin <= p_inicio THEN 0
    ELSE round(coalesce(sum(
      greatest(0, extract(epoch FROM
        least(p_fin, dia::date + 1) - greatest(p_inicio, dia::date)
      ) / 3600)
    ) FILTER (
      WHERE extract(isodow FROM dia) BETWEEN 1 AND 5
        AND NOT EXISTS (
          SELECT 1 FROM public.feriados f WHERE f.fecha = dia AND f.activo
        )
    ), 0), 4)
  END
  FROM generate_series(p_inicio::date, p_fin::date, interval '1 day') AS serie(dia)
$function$;

REVOKE ALL ON FUNCTION privado.dias_laborables(date, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION privado.horas_laborables_en_rango(timestamp, timestamp) FROM PUBLIC, anon, authenticated;

-- Fuente única para vista previa, creación, máximos y descuento de saldo.
CREATE OR REPLACE FUNCTION privado.medir_solicitud(
  p_operativo boolean, p_tipo text, p_tipo_permiso_id uuid,
  p_fecha_desde date, p_fecha_hasta date, p_hora_desde time, p_hora_hasta time)
RETURNS TABLE(m_unidad text, m_cantidad numeric, m_descuento numeric, m_rango tsrange, m_requiere_respaldo boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  t public.tipos_permiso;
  v_ini timestamp;
  v_fin timestamp;
  v_horas_laborables numeric;
BEGIN
  IF p_fecha_desde IS NULL OR p_fecha_hasta IS NULL OR p_fecha_hasta < p_fecha_desde THEN
    RAISE EXCEPTION 'FECHAS_INVALIDAS';
  END IF;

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

  IF p_operativo THEN
    IF p_hora_desde IS NULL OR p_hora_hasta IS NULL THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
    v_ini := p_fecha_desde + p_hora_desde;
    v_fin := p_fecha_hasta + p_hora_hasta;
    IF v_fin <= v_ini THEN RAISE EXCEPTION 'FECHAS_INVALIDAS'; END IF;
    v_horas_laborables := privado.horas_laborables_en_rango(v_ini, v_fin);
    m_cantidad := round(v_horas_laborables / CASE m_unidad WHEN 'horas' THEN 1 ELSE 24 END, 4);
  ELSIF m_unidad = 'horas' THEN
    IF p_fecha_desde <> p_fecha_hasta OR p_hora_desde IS NULL OR p_hora_hasta IS NULL OR p_hora_hasta <= p_hora_desde THEN
      RAISE EXCEPTION 'FECHAS_INVALIDAS';
    END IF;
    v_ini := p_fecha_desde + p_hora_desde;
    v_fin := p_fecha_hasta + p_hora_hasta;
    m_cantidad := privado.horas_laborables_en_rango(v_ini, v_fin);
  ELSE
    v_ini := p_fecha_desde::timestamp;
    v_fin := (p_fecha_hasta + 1)::timestamp;
    m_cantidad := privado.dias_laborables(p_fecha_desde, p_fecha_hasta);
  END IF;

  m_rango := tsrange(v_ini, v_fin, '[)');
  IF m_cantidad <= 0 THEN
    RAISE EXCEPTION 'SIN_DIAS_LABORABLES';
  END IF;

  IF t.id IS NOT NULL AND t.maximo IS NOT NULL AND m_cantidad > t.maximo THEN
    RAISE EXCEPTION 'MAXIMO_EXCEDIDO' USING DETAIL = jsonb_build_object('max', t.maximo, 'unidad', m_unidad)::text;
  END IF;

  IF p_tipo = 'vacaciones' OR coalesce(t.descuenta_vacaciones, false) THEN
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
END
$function$;

-- Los reportes usan la misma definición, pero el rango original sigue siendo calendario.
CREATE OR REPLACE FUNCTION privado.dias_en_rango(p_rango tsrange, p_desde date, p_hasta date)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT round(privado.horas_laborables_en_rango(
    greatest(lower(p_rango), p_desde::timestamp),
    least(upper(p_rango), (p_hasta + 1)::timestamp)
  ) / 24, 4)
$function$;

REVOKE ALL ON FUNCTION privado.dias_en_rango(tsrange, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION privado.dias_en_rango(tsrange, date, date) TO authenticated, service_role;

-- Corrige los totales ya guardados sin alterar fechas, estado ni rango de trámite.
-- Deja rastro de auditoría para la recalibración de saldos por la nueva regla.
SELECT set_config('sitap.rpc', '1', true);
SELECT set_config('sitap.motivo', 'Recalculo de días laborables: se excluyen fines de semana y feriados registrados', true);

WITH medidos AS (
  SELECT s.id,
         CASE
           WHEN s.unidad = 'horas' THEN privado.horas_laborables_en_rango(lower(s.rango), upper(s.rango))
           WHEN e.tipo_personal = 'operativo' THEN privado.horas_laborables_en_rango(lower(s.rango), upper(s.rango)) / 24
           ELSE privado.dias_laborables(s.fecha_desde, s.fecha_hasta)
         END AS cantidad
    FROM public.solicitudes s
    JOIN public.empleados e ON e.id = s.empleado_id
   WHERE s.tipo <> 'justificacion'
     -- Las solicitudes antiguas sin rango o sin unidad no se pueden volver a medir: se dejan como están.
     AND s.rango IS NOT NULL AND s.unidad IN ('dias', 'horas')
     AND s.fecha_desde IS NOT NULL AND s.fecha_hasta IS NOT NULL
), recalculo AS (
  SELECT m.id, round(m.cantidad, 4) AS cantidad,
         CASE WHEN s.descuenta_vacaciones THEN
           CASE WHEN s.unidad = 'horas' THEN m.cantidad / NULLIF(p.valor, 0) ELSE m.cantidad END
         ELSE 0 END AS descuento
    FROM medidos m
    JOIN public.solicitudes s ON s.id = m.id
    LEFT JOIN public.parametros p ON p.clave = 'horas_por_dia'
)
UPDATE public.solicitudes s
   SET cantidad = r.cantidad,
       dias = CASE WHEN s.unidad = 'dias' THEN r.cantidad ELSE 0 END,
       minutos = CASE WHEN s.unidad = 'horas' THEN round(r.cantidad * 60)::int ELSE 0 END,
       dias_descuento = round(coalesce(r.descuento, 0), 4)
  FROM recalculo r
 WHERE s.id = r.id
   AND (s.cantidad, s.dias, s.minutos, s.dias_descuento)
       IS DISTINCT FROM (r.cantidad, (CASE WHEN s.unidad = 'dias' THEN r.cantidad ELSE 0 END)::numeric(5,1),
                         CASE WHEN s.unidad = 'horas' THEN round(r.cantidad * 60)::int ELSE 0 END,
                         round(coalesce(r.descuento, 0), 4));
