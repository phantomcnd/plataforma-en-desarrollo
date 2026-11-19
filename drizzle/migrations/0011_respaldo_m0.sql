CREATE SCHEMA IF NOT EXISTS respaldo;
REVOKE ALL ON SCHEMA respaldo FROM PUBLIC, anon, authenticated;
CREATE TABLE respaldo.asistencias_0 AS SELECT * FROM public.asistencias;
CREATE TABLE respaldo.empleados_0 AS SELECT * FROM public.empleados;
CREATE TABLE respaldo.historial_0 AS SELECT * FROM public.historial;
CREATE TABLE respaldo.horarios_0 AS SELECT * FROM public.horarios;
CREATE TABLE respaldo.novedades_0 AS SELECT * FROM public.novedades;
CREATE TABLE respaldo.planificacion_vacaciones_0 AS SELECT * FROM public.planificacion_vacaciones;
CREATE TABLE respaldo.solicitudes_0 AS SELECT * FROM public.solicitudes;
CREATE TABLE respaldo.user_roles_0 AS SELECT * FROM public.user_roles;
CREATE TABLE respaldo.politicas_0 AS SELECT * FROM pg_policies WHERE schemaname IN ('public','storage');
CREATE TABLE respaldo.grants_0 AS SELECT * FROM information_schema.role_table_grants WHERE table_schema='public';
CREATE TABLE respaldo.funciones_0 AS SELECT p.proname, pg_get_functiondef(p.oid) AS definicion FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f';
CREATE TABLE respaldo.manifiesto (tabla text PRIMARY KEY, filas bigint, md5 text, creado timestamptz DEFAULT now());
INSERT INTO respaldo.manifiesto(tabla,filas,md5)
SELECT t, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from respaldo.%I',t),false,true,'')))[1]::text::bigint,
 (xpath('/row/m/text()', query_to_xml(format('select md5(coalesce(string_agg(x::text,''|'' order by x::text),'''')) as m from respaldo.%I x',t),false,true,'')))[1]::text
FROM unnest(ARRAY['asistencias_0','empleados_0','historial_0','horarios_0','novedades_0','planificacion_vacaciones_0','solicitudes_0','user_roles_0','politicas_0','grants_0','funciones_0']) t;
REVOKE ALL ON ALL TABLES IN SCHEMA respaldo FROM PUBLIC, anon, authenticated;