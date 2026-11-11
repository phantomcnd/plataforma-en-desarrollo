CREATE TABLE public.planificacion_vacaciones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 empleado_id uuid NOT NULL REFERENCES public.empleados(id),
 inicio date NOT NULL,
 fin date NOT NULL,
 dias integer NOT NULL DEFAULT 0,
 observaciones text,
 estado text NOT NULL DEFAULT 'programado',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.planificacion_vacaciones TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.planificacion_vacaciones TO authenticated;
GRANT ALL ON public.planificacion_vacaciones TO service_role;
ALTER TABLE public.planificacion_vacaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Planificacion visible propia o jefe" ON public.planificacion_vacaciones FOR SELECT TO authenticated USING (public.es_empleado_propio(empleado_id) OR public.has_role(auth.uid(),'jefe'));
CREATE POLICY "TH administra planificacion" ON public.planificacion_vacaciones FOR ALL TO authenticated USING (public.has_role(auth.uid(),'talento_humano')) WITH CHECK (public.has_role(auth.uid(),'talento_humano'));
ALTER TABLE public.solicitudes ADD COLUMN planificacion_id uuid REFERENCES public.planificacion_vacaciones(id);
ALTER TABLE public.solicitudes ADD COLUMN anticipo_vacaciones boolean NOT NULL DEFAULT false;
CREATE INDEX planificacion_empleado_fechas ON public.planificacion_vacaciones(empleado_id,inicio,fin);
CREATE INDEX solicitudes_planificacion ON public.solicitudes(planificacion_id);

CREATE OR REPLACE FUNCTION public.validar_planificacion_vacaciones() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 PERFORM 1 FROM public.empleados WHERE id=new.empleado_id FOR UPDATE;
 IF new.fin<new.inicio THEN RAISE EXCEPTION 'La fecha de fin debe ser posterior o igual al inicio'; END IF;
 IF new.estado NOT IN ('programado','cancelado') THEN RAISE EXCEPTION 'Estado de planificación inválido'; END IF;
 new.dias:=new.fin-new.inicio+1;
 IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.solicitudes WHERE planificacion_id=old.id AND estado NOT IN ('cancelado','rechazado')) AND (new.empleado_id,new.inicio,new.fin,new.estado) IS DISTINCT FROM (old.empleado_id,old.inicio,old.fin,old.estado) THEN RAISE EXCEPTION 'Cancele la solicitud vinculada antes de cambiar la planificación'; END IF;
 IF new.estado='programado' AND EXISTS(SELECT 1 FROM public.planificacion_vacaciones WHERE empleado_id=new.empleado_id AND id<>new.id AND estado='programado' AND inicio<=new.fin AND fin>=new.inicio) THEN RAISE EXCEPTION 'La planificación se superpone con otro período del funcionario'; END IF;
 RETURN new;
END $$;
CREATE TRIGGER validar_planificacion BEFORE INSERT OR UPDATE ON public.planificacion_vacaciones FOR EACH ROW EXECUTE FUNCTION public.validar_planificacion_vacaciones();
CREATE TRIGGER historial_planificacion AFTER INSERT OR UPDATE OR DELETE ON public.planificacion_vacaciones FOR EACH ROW EXECUTE FUNCTION public.log_cambios();

CREATE OR REPLACE FUNCTION public.validar_saldo_vacaciones() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE saldo numeric; reservado numeric; consumo numeric; plan public.planificacion_vacaciones%ROWTYPE;
BEGIN
 IF new.tipo<>'vacaciones' AND NOT new.con_cargo_vacaciones THEN
  IF new.anticipo_vacaciones OR new.planificacion_id IS NOT NULL THEN RAISE EXCEPTION 'La planificación y los anticipos solo aplican a vacaciones'; END IF;
  RETURN new;
 END IF;
 SELECT saldo_vacaciones INTO saldo FROM public.empleados WHERE id=new.empleado_id FOR UPDATE;
 IF new.fin<new.inicio THEN RAISE EXCEPTION 'La fecha de fin debe ser posterior o igual al inicio'; END IF;
 IF TG_OP='UPDATE' THEN
  IF new.saldo_descontado IS DISTINCT FROM old.saldo_descontado THEN RAISE EXCEPTION 'El descuento de saldo es automático'; END IF;
  IF old.saldo_descontado AND (new.empleado_id,new.tipo,new.inicio,new.fin,new.dias,new.minutos,new.con_cargo_vacaciones,new.anticipo_vacaciones,new.planificacion_id) IS DISTINCT FROM (old.empleado_id,old.tipo,old.inicio,old.fin,old.dias,old.minutos,old.con_cargo_vacaciones,old.anticipo_vacaciones,old.planificacion_id) THEN RAISE EXCEPTION 'No puede modificar una solicitud con saldo descontado'; END IF;
 ELSE
  IF new.estado<>'pendiente' OR new.saldo_descontado THEN RAISE EXCEPTION 'Las vacaciones deben registrarse pendientes de aprobación'; END IF;
 END IF;
 IF new.tipo='vacaciones' THEN
  IF TG_OP='INSERT' OR (new.inicio,new.fin) IS DISTINCT FROM (old.inicio,old.fin) THEN
   new.dias := (new.fin AT TIME ZONE 'America/Guayaquil')::date - (new.inicio AT TIME ZONE 'America/Guayaquil')::date + 1;
  END IF;
  consumo:=new.dias;
 ELSE
  IF new.anticipo_vacaciones OR new.planificacion_id IS NOT NULL THEN RAISE EXCEPTION 'La planificación y los anticipos solo aplican a vacaciones'; END IF;
  new.minutos:=greatest(0,round(extract(epoch from (new.fin-new.inicio))/60));
  consumo:=round(new.minutos/480.0,1);
 END IF;
 IF consumo<=0 THEN RAISE EXCEPTION 'El tiempo solicitado debe ser mayor que cero'; END IF;
 IF new.anticipo_vacaciones AND nullif(trim(new.motivo),'') IS NULL THEN RAISE EXCEPTION 'Indique el motivo del anticipo de vacaciones'; END IF;
 IF TG_OP='UPDATE' AND new.estado='aprobado' AND old.estado<>'aprobado' THEN
  IF old.estado<>'aprobado_jefe' OR (auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'talento_humano')) THEN RAISE EXCEPTION 'Requiere aprobación del jefe y verificación de Talento Humano'; END IF;
 END IF;
 IF TG_OP='UPDATE' AND new.estado='cumplido' AND old.estado NOT IN ('aprobado','cumplido') THEN RAISE EXCEPTION 'Solo puede cumplir vacaciones previamente aprobadas'; END IF;
 IF new.estado NOT IN ('rechazado','cancelado') AND new.planificacion_id IS NOT NULL THEN
  SELECT * INTO plan FROM public.planificacion_vacaciones WHERE id=new.planificacion_id FOR UPDATE;
  IF plan.id IS NULL OR plan.estado<>'programado' OR plan.empleado_id<>new.empleado_id OR plan.inicio<>(new.inicio AT TIME ZONE 'America/Guayaquil')::date OR plan.fin<>(new.fin AT TIME ZONE 'America/Guayaquil')::date THEN RAISE EXCEPTION 'La solicitud debe coincidir con el funcionario y las fechas de planificación'; END IF;
  IF EXISTS(SELECT 1 FROM public.solicitudes WHERE planificacion_id=new.planificacion_id AND id<>new.id AND estado NOT IN ('rechazado','cancelado')) THEN RAISE EXCEPTION 'La planificación ya tiene una solicitud activa'; END IF;
 END IF;
 IF new.estado IN ('pendiente','correccion','aprobado_jefe','aprobado') AND NOT new.saldo_descontado AND NOT new.anticipo_vacaciones THEN
  SELECT coalesce(sum(CASE WHEN tipo='vacaciones' THEN dias ELSE round(minutos/480.0,1) END),0) INTO reservado FROM public.solicitudes WHERE empleado_id=new.empleado_id AND id<>new.id AND estado IN ('pendiente','correccion','aprobado_jefe') AND NOT saldo_descontado AND NOT anticipo_vacaciones AND (tipo='vacaciones' OR con_cargo_vacaciones);
  IF saldo IS NULL THEN RAISE EXCEPTION 'Talento Humano debe validar el saldo de vacaciones antes de solicitar'; END IF;
  IF consumo>greatest(0,saldo-reservado) THEN RAISE EXCEPTION 'Saldo insuficiente: % días disponibles, % días solicitados. Registre un anticipo para tramitar la excepción.',greatest(0,saldo-reservado),consumo; END IF;
 END IF;
 RETURN new;
END $$;
CREATE TRIGGER b_validar_saldo BEFORE INSERT OR UPDATE ON public.solicitudes FOR EACH ROW EXECUTE FUNCTION public.validar_saldo_vacaciones();

CREATE OR REPLACE FUNCTION public.descontar_saldo() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE consumo numeric; saldo numeric;
BEGIN
 consumo:=CASE WHEN new.tipo='vacaciones' THEN new.dias ELSE round(new.minutos/480.0,1) END;
 IF new.estado='aprobado' AND NOT new.saldo_descontado AND (new.tipo='vacaciones' OR new.con_cargo_vacaciones) THEN
  SELECT saldo_vacaciones INTO saldo FROM public.empleados WHERE id=new.empleado_id FOR UPDATE;
  IF saldo IS NULL THEN RAISE EXCEPTION 'Valide el saldo antes de aprobar vacaciones o anticipos'; END IF;
  IF NOT new.anticipo_vacaciones AND consumo>saldo THEN RAISE EXCEPTION 'Saldo insuficiente para aprobar'; END IF;
  UPDATE public.empleados SET saldo_vacaciones=saldo_vacaciones-consumo WHERE id=new.empleado_id;
  new.saldo_descontado:=true;
 END IF;
 IF new.estado='cancelado' AND new.saldo_descontado THEN
  UPDATE public.empleados SET saldo_vacaciones=saldo_vacaciones+consumo WHERE id=new.empleado_id;
  new.saldo_descontado:=false;
 END IF;
 RETURN new;
END $$;