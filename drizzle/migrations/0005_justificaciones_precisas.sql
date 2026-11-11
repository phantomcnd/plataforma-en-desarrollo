CREATE OR REPLACE FUNCTION public.calc_asistencia() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE h public.horarios; ein timestamp; eout timestamp; rin timestamp; rout timestamp; tol int:=0; cubierto boolean:=false;
BEGIN
 SELECT h2.* INTO h FROM public.empleados e JOIN public.horarios h2 ON h2.id=e.horario_id WHERE e.id=new.empleado_id;
 IF new.entrada_prog IS NULL THEN new.entrada_prog:=h.hora_entrada; END IF;
 IF new.salida_prog IS NULL THEN new.salida_prog:=h.hora_salida; END IF;
 tol:=coalesce(h.tolerancia_min,0); new.min_atraso:=0; new.min_salida_anticipada:=0; new.min_no_trabajados:=0;
 IF new.entrada_prog IS NULL OR new.salida_prog IS NULL THEN new.estado:='incompleto'; RETURN new; END IF;
 ein:=new.fecha+new.entrada_prog; eout:=new.fecha+new.salida_prog;
 IF new.salida_prog<=new.entrada_prog THEN eout:=eout+interval '1 day'; END IF;
 IF new.entrada_real IS NULL AND new.salida_real IS NULL THEN new.min_no_trabajados:=extract(epoch FROM eout-ein)/60;
 ELSE
  IF new.entrada_real IS NOT NULL THEN rin:=new.fecha+new.entrada_real; IF rin<ein-interval '6 hours' THEN rin:=rin+interval '1 day'; END IF; IF rin>ein+make_interval(mins=>tol) THEN new.min_atraso:=extract(epoch FROM rin-ein)/60; END IF; END IF;
  IF new.salida_real IS NOT NULL THEN rout:=new.fecha+new.salida_real; IF rout<ein THEN rout:=rout+interval '1 day'; END IF; IF rout<eout THEN new.min_salida_anticipada:=extract(epoch FROM eout-rout)/60; END IF; END IF;
  new.min_no_trabajados:=new.min_atraso+new.min_salida_anticipada;
 END IF;
 IF rin IS NULL AND rout IS NULL THEN
  SELECT EXISTS(SELECT 1 FROM public.solicitudes s WHERE s.empleado_id=new.empleado_id AND s.estado IN ('aprobado','cumplido') AND s.inicio<= (ein AT TIME ZONE 'America/Guayaquil') AND s.fin >= (eout AT TIME ZONE 'America/Guayaquil')) INTO cubierto;
  IF cubierto THEN new.min_no_trabajados:=0; END IF;
 ELSE
  IF new.min_atraso>0 AND EXISTS(SELECT 1 FROM public.solicitudes s WHERE s.empleado_id=new.empleado_id AND s.estado IN ('aprobado','cumplido') AND s.inicio <= (ein AT TIME ZONE 'America/Guayaquil') AND s.fin >= (rin AT TIME ZONE 'America/Guayaquil')) THEN new.min_no_trabajados:=new.min_no_trabajados-new.min_atraso; new.min_atraso:=0; cubierto:=true; END IF;
  IF new.min_salida_anticipada>0 AND EXISTS(SELECT 1 FROM public.solicitudes s WHERE s.empleado_id=new.empleado_id AND s.estado IN ('aprobado','cumplido') AND s.inicio <= (rout AT TIME ZONE 'America/Guayaquil') AND s.fin >= (eout AT TIME ZONE 'America/Guayaquil')) THEN new.min_no_trabajados:=new.min_no_trabajados-new.min_salida_anticipada; new.min_salida_anticipada:=0; cubierto:=true; END IF;
 END IF;
 IF cubierto AND new.min_no_trabajados=0 THEN new.estado:='justificado';
 ELSIF new.entrada_real IS NULL AND new.salida_real IS NULL THEN new.estado:='ausencia_por_verificar';
 ELSIF new.entrada_real IS NULL OR new.salida_real IS NULL THEN new.estado:='incompleto';
 ELSIF new.min_atraso>0 THEN new.estado:='atraso'; ELSE new.estado:='normal'; END IF;
 RETURN new;
END $$;