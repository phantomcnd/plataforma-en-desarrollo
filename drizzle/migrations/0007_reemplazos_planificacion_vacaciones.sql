ALTER TABLE public.planificacion_vacaciones ADD COLUMN reemplazos uuid[] NOT NULL DEFAULT '{}';
CREATE OR REPLACE FUNCTION public.validar_reemplazos_vacaciones() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE colaborador uuid;
BEGIN
 IF new.empleado_id=ANY(new.reemplazos) THEN RAISE EXCEPTION 'El colaborador que sale de vacaciones no puede reemplazarse a sí mismo'; END IF;
 IF array_position(new.reemplazos,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Seleccione colaboradores válidos'; END IF;
 IF cardinality(new.reemplazos)<>(SELECT count(DISTINCT r) FROM unnest(new.reemplazos) r) THEN RAISE EXCEPTION 'No repita colaboradores de reemplazo'; END IF;
 IF TG_OP='INSERT' OR new.reemplazos IS DISTINCT FROM old.reemplazos OR new.empleado_id IS DISTINCT FROM old.empleado_id THEN
  FOREACH colaborador IN ARRAY new.reemplazos LOOP
   IF NOT EXISTS(SELECT 1 FROM public.empleados WHERE id=colaborador AND estado='activo') THEN RAISE EXCEPTION 'El reemplazo debe ser un colaborador activo'; END IF;
  END LOOP;
 END IF;
 RETURN new;
END $$;
CREATE TRIGGER b_validar_reemplazos BEFORE INSERT OR UPDATE ON public.planificacion_vacaciones FOR EACH ROW EXECUTE FUNCTION public.validar_reemplazos_vacaciones();