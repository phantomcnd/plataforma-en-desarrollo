-- 0073 Acepta cualquier cédula de 10 dígitos, sin validar provincia ni dígito verificador.
CREATE OR REPLACE FUNCTION public.sitap_cedula_valida(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN p IS NOT NULL AND p ~ '^[0-9]{10}$';
END;
$function$;
