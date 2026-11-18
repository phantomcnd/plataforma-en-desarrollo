ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_un_rol_por_cuenta UNIQUE (user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND (role=_role OR (role='administrador' AND _role IN ('talento_humano','jefe')))) $$;

CREATE OR REPLACE FUNCTION public.es_administrador(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='administrador') $$;

CREATE OR REPLACE FUNCTION public.listar_usuarios_sitap()
 RETURNS TABLE(usuario uuid, correo text, rol text, empleado uuid, nombre text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ BEGIN
 IF NOT public.es_administrador(auth.uid()) THEN RAISE EXCEPTION 'Esta acción es solo del Administrador.'; END IF;
 RETURN QUERY SELECT u.id,u.email::text,coalesce(r.role::text,'funcionario'),e.id,e.nombres FROM auth.users u LEFT JOIN public.user_roles r ON r.user_id=u.id LEFT JOIN public.empleados e ON e.usuario_id=u.id ORDER BY u.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.asignar_usuario_sitap(_usuario uuid, _rol app_role, _empleado uuid DEFAULT NULL::uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ DECLARE previo app_role; BEGIN
 PERFORM pg_advisory_xact_lock(872611);
 IF NOT public.es_administrador(auth.uid()) THEN RAISE EXCEPTION 'Esta acción es solo del Administrador.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=_usuario) THEN RAISE EXCEPTION 'Cuenta inexistente'; END IF;
 SELECT role INTO previo FROM public.user_roles WHERE user_id=_usuario;
 IF previo='administrador' AND _rol<>'administrador' AND (SELECT count(*) FROM public.user_roles WHERE role='administrador')<=1 THEN RAISE EXCEPTION 'Debe quedar al menos un Administrador.'; END IF;
 IF previo='talento_humano' AND _rol<>'talento_humano' AND (SELECT count(*) FROM public.user_roles WHERE role='talento_humano')<=1 THEN RAISE EXCEPTION 'Debe conservar al menos una cuenta de Talento Humano'; END IF;
 IF _empleado IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.empleados WHERE id=_empleado) THEN RAISE EXCEPTION 'Funcionario inexistente'; END IF;
 IF _empleado IS NOT NULL AND EXISTS(SELECT 1 FROM public.empleados WHERE id=_empleado AND usuario_id IS NOT NULL AND usuario_id<>_usuario) THEN RAISE EXCEPTION 'El funcionario ya tiene otra cuenta vinculada'; END IF;
 UPDATE public.empleados SET usuario_id=NULL WHERE usuario_id=_usuario AND id IS DISTINCT FROM _empleado;
 IF _empleado IS NOT NULL THEN UPDATE public.empleados SET usuario_id=_usuario WHERE id=_empleado AND usuario_id IS DISTINCT FROM _usuario; END IF;
 IF previo IS NULL THEN INSERT INTO public.user_roles(user_id,role) VALUES(_usuario,_rol);
 ELSIF previo<>_rol THEN UPDATE public.user_roles SET role=_rol WHERE user_id=_usuario; END IF;
END $$;

CREATE TRIGGER h_roles AFTER INSERT OR UPDATE OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.log_cambios();