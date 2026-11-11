CREATE OR REPLACE FUNCTION public.importar_colaboradores_sitap(_filas jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE item jsonb; datos jsonb; previo public.empleados%ROWTYPE; nuevo public.empleados%ROWTYPE; creados integer:=0; actualizados integer:=0; codigos text[]:='{}'; identificaciones text[]:='{}'; ids uuid[]:='{}';
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'talento_humano') THEN RAISE EXCEPTION 'Solo Talento Humano puede importar colaboradores'; END IF;
 IF jsonb_typeof(_filas)<>'array' OR jsonb_array_length(_filas)<1 OR jsonb_array_length(_filas)>2000 THEN RAISE EXCEPTION 'El lote debe contener de 1 a 2000 registros'; END IF;
 LOCK TABLE public.empleados IN SHARE ROW EXCLUSIVE MODE;
 FOR item IN SELECT value FROM jsonb_array_elements(_filas) LOOP
  datos:=item->'datos';
  IF jsonb_typeof(datos)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(datos) k WHERE k NOT IN ('codigo','nombres','identificacion','cargo','departamento','tipo_personal','fecha_ingreso','horario_id','estado','correo','jefe_inmediato','regimen','saldo_vacaciones')) THEN RAISE EXCEPTION 'Campos no permitidos en el archivo'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each(datos) e WHERE e.value='null'::jsonb OR (jsonb_typeof(e.value)='string' AND btrim(e.value#>>'{}')='')) THEN RAISE EXCEPTION 'Las celdas vacías deben omitirse para preservar datos'; END IF;
  IF item->>'id' IS NOT NULL THEN
   SELECT * INTO previo FROM public.empleados WHERE id=(item->>'id')::uuid FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'El colaborador ya no existe; vuelva a validar'; END IF;
   IF previo.id=ANY(ids) THEN RAISE EXCEPTION 'Colaborador duplicado en el lote'; END IF;
   ids:=array_append(ids,previo.id);
   IF to_jsonb(previo) IS DISTINCT FROM item->'anterior' THEN RAISE EXCEPTION 'Un registro cambió desde la vista previa; vuelva a validar'; END IF;
   nuevo:=jsonb_populate_record(previo,datos);
  ELSE
   nuevo:=jsonb_populate_record(NULL::public.empleados,jsonb_build_object('estado','activo','tipo_personal','administrativo')||datos);
  END IF;
  IF nullif(btrim(nuevo.codigo),'') IS NULL OR nullif(btrim(nuevo.identificacion),'') IS NULL OR nullif(btrim(nuevo.nombres),'') IS NULL OR nullif(btrim(nuevo.cargo),'') IS NULL OR nullif(btrim(nuevo.departamento),'') IS NULL OR nuevo.fecha_ingreso IS NULL THEN RAISE EXCEPTION 'Faltan datos laborales obligatorios'; END IF;
  IF nuevo.estado NOT IN ('activo','inactivo') OR nuevo.tipo_personal NOT IN ('operativo','administrativo','servicios') THEN RAISE EXCEPTION 'Estado o tipo de personal inválido'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each_text(to_jsonb(nuevo)) e WHERE e.key IN ('codigo','identificacion','nombres','cargo','departamento','correo','jefe_inmediato','regimen') AND length(e.value)>250) THEN RAISE EXCEPTION 'Un campo supera 250 caracteres'; END IF;
  IF nullif(nuevo.correo,'') IS NOT NULL AND nuevo.correo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Correo inválido'; END IF;
  IF nuevo.saldo_vacaciones::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Saldo de vacaciones inválido'; END IF;
  IF nuevo.horario_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.horarios WHERE id=nuevo.horario_id) THEN RAISE EXCEPTION 'Horario inexistente'; END IF;
  IF lower(btrim(nuevo.codigo))=ANY(codigos) OR lower(btrim(nuevo.identificacion))=ANY(identificaciones) THEN RAISE EXCEPTION 'Código o identificación duplicados en el lote'; END IF;
  codigos:=array_append(codigos,lower(btrim(nuevo.codigo))); identificaciones:=array_append(identificaciones,lower(btrim(nuevo.identificacion)));
  IF EXISTS(SELECT 1 FROM public.empleados e WHERE (nuevo.id IS NULL OR e.id<>nuevo.id) AND (lower(btrim(e.codigo))=lower(btrim(nuevo.codigo)) OR lower(btrim(e.identificacion))=lower(btrim(nuevo.identificacion)))) THEN RAISE EXCEPTION 'Código o identificación ya registrados'; END IF;
  IF item->>'id' IS NULL THEN
   INSERT INTO public.empleados(codigo,nombres,identificacion,cargo,departamento,tipo_personal,fecha_ingreso,horario_id,estado,correo,jefe_inmediato,regimen,saldo_vacaciones)
   VALUES(nuevo.codigo,nuevo.nombres,nuevo.identificacion,nuevo.cargo,nuevo.departamento,nuevo.tipo_personal,nuevo.fecha_ingreso,nuevo.horario_id,nuevo.estado,nuevo.correo,nuevo.jefe_inmediato,nuevo.regimen,nuevo.saldo_vacaciones);
   creados:=creados+1;
  ELSE
   UPDATE public.empleados SET codigo=nuevo.codigo,nombres=nuevo.nombres,identificacion=nuevo.identificacion,cargo=nuevo.cargo,departamento=nuevo.departamento,tipo_personal=nuevo.tipo_personal,fecha_ingreso=nuevo.fecha_ingreso,horario_id=nuevo.horario_id,estado=nuevo.estado,correo=nuevo.correo,jefe_inmediato=nuevo.jefe_inmediato,regimen=nuevo.regimen,saldo_vacaciones=nuevo.saldo_vacaciones,updated_at=now() WHERE id=nuevo.id;
   actualizados:=actualizados+1;
  END IF;
 END LOOP;
 RETURN jsonb_build_object('creados',creados,'actualizados',actualizados);
END $$;
REVOKE ALL ON FUNCTION public.importar_colaboradores_sitap(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.importar_colaboradores_sitap(jsonb) TO authenticated;