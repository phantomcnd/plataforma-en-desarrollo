ALTER TABLE public.empleados ADD COLUMN IF NOT EXISTS usuario_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS empleados_usuario_unique ON public.empleados(usuario_id) WHERE usuario_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'funcionario') ON CONFLICT DO NOTHING; RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.es_empleado_propio(_empleado uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.empleados WHERE id=_empleado AND usuario_id=auth.uid()) $$;
GRANT EXECUTE ON FUNCTION public.es_empleado_propio(uuid) TO authenticated;
CREATE POLICY "Lectura propia o jefe" ON public.empleados FOR SELECT TO authenticated USING(public.es_empleado_propio(id) OR public.has_role(auth.uid(),'jefe'));
CREATE POLICY "Asistencia propia o jefe" ON public.asistencias FOR SELECT TO authenticated USING(public.es_empleado_propio(empleado_id) OR public.has_role(auth.uid(),'jefe'));
CREATE POLICY "Solicitudes propias o jefe" ON public.solicitudes FOR SELECT TO authenticated USING(public.es_empleado_propio(empleado_id) OR public.has_role(auth.uid(),'jefe'));
CREATE POLICY "Funcionario registra solicitud" ON public.solicitudes FOR INSERT TO authenticated WITH CHECK(public.es_empleado_propio(empleado_id) AND estado='pendiente' AND NOT saldo_descontado);
CREATE POLICY "Funcionario actualiza solicitud" ON public.solicitudes FOR UPDATE TO authenticated USING(public.es_empleado_propio(empleado_id)) WITH CHECK(public.es_empleado_propio(empleado_id));
CREATE POLICY "Jefe revisa solicitudes" ON public.solicitudes FOR UPDATE TO authenticated USING(public.has_role(auth.uid(),'jefe')) WITH CHECK(public.has_role(auth.uid(),'jefe'));
CREATE POLICY "Novedades propias o jefe" ON public.novedades FOR SELECT TO authenticated USING(public.es_empleado_propio(empleado_id) OR public.has_role(auth.uid(),'jefe'));
CREATE POLICY "Funcionario registra novedad" ON public.novedades FOR INSERT TO authenticated WITH CHECK(public.es_empleado_propio(empleado_id) AND estado='pendiente' AND NOT justificada);
CREATE POLICY "Horarios lectura" ON public.horarios FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'jefe') OR EXISTS(SELECT 1 FROM public.empleados e WHERE e.usuario_id=auth.uid() AND e.horario_id=horarios.id));
CREATE POLICY "Respaldo propio subir" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='respaldos' AND public.es_empleado_propio((storage.foldername(name))[1]::uuid));
CREATE POLICY "Respaldo propio leer" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='respaldos' AND (public.es_empleado_propio((storage.foldername(name))[1]::uuid) OR public.has_role(auth.uid(),'jefe')));
CREATE OR REPLACE FUNCTION public.validar_revision_solicitud() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(),'talento_humano') THEN RETURN new; END IF;
 IF TG_OP='INSERT' THEN
   IF new.estado <> 'pendiente' OR new.saldo_descontado OR NOT public.es_empleado_propio(new.empleado_id) THEN RAISE EXCEPTION 'Solo puede registrar solicitudes propias pendientes'; END IF;
   RETURN new;
 END IF;
 IF (to_jsonb(new)-'estado') IS DISTINCT FROM (to_jsonb(old)-'estado') THEN RAISE EXCEPTION 'No puede modificar los datos de una solicitud registrada'; END IF;
 IF new.estado=old.estado THEN RETURN new; END IF;
 IF public.has_role(auth.uid(),'jefe') AND old.estado IN ('pendiente','correccion') AND new.estado IN ('aprobado_jefe','rechazado','correccion') THEN RETURN new; END IF;
 IF public.es_empleado_propio(old.empleado_id) AND old.estado IN ('pendiente','correccion') AND new.estado='cancelado' THEN RETURN new; END IF;
 RAISE EXCEPTION 'Esta etapa requiere verificación de Talento Humano';
 END $$;
CREATE TRIGGER a_validar_revision BEFORE INSERT OR UPDATE ON public.solicitudes FOR EACH ROW EXECUTE FUNCTION public.validar_revision_solicitud();
CREATE OR REPLACE FUNCTION public.listar_usuarios_sitap() RETURNS TABLE(usuario uuid,correo text,rol text,empleado uuid,nombre text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_role(auth.uid(),'talento_humano') THEN RAISE EXCEPTION 'Acceso reservado a Talento Humano'; END IF;
 RETURN QUERY SELECT u.id,u.email::text,coalesce(r.role::text,'funcionario'),e.id,e.nombres FROM auth.users u LEFT JOIN public.user_roles r ON r.user_id=u.id LEFT JOIN public.empleados e ON e.usuario_id=u.id ORDER BY u.created_at;
 END $$;
CREATE OR REPLACE FUNCTION public.asignar_usuario_sitap(_usuario uuid,_rol public.app_role,_empleado uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(872611);
 IF NOT public.has_role(auth.uid(),'talento_humano') THEN RAISE EXCEPTION 'Acceso reservado a Talento Humano'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=_usuario) THEN RAISE EXCEPTION 'Cuenta inexistente'; END IF;
 IF _rol <> 'talento_humano' AND public.has_role(_usuario,'talento_humano') AND (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role='talento_humano') <= 1 THEN RAISE EXCEPTION 'Debe conservar al menos una cuenta de Talento Humano'; END IF;
 IF _empleado IS NOT NULL AND EXISTS(SELECT 1 FROM public.empleados WHERE id=_empleado AND usuario_id IS NOT NULL AND usuario_id<>_usuario) THEN RAISE EXCEPTION 'El funcionario ya tiene otra cuenta vinculada'; END IF;
 IF _empleado IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.empleados WHERE id=_empleado) THEN RAISE EXCEPTION 'Funcionario inexistente'; END IF;
 UPDATE public.empleados SET usuario_id=NULL WHERE usuario_id=_usuario;
 IF _empleado IS NOT NULL THEN UPDATE public.empleados SET usuario_id=_usuario WHERE id=_empleado; END IF;
 DELETE FROM public.user_roles WHERE user_id=_usuario;
 INSERT INTO public.user_roles(user_id,role) VALUES(_usuario,_rol);
 END $$;
REVOKE ALL ON FUNCTION public.listar_usuarios_sitap() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.asignar_usuario_sitap(uuid,public.app_role,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.listar_usuarios_sitap() TO authenticated;
GRANT EXECUTE ON FUNCTION public.asignar_usuario_sitap(uuid,public.app_role,uuid) TO authenticated;