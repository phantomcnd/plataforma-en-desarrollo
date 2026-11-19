-- QA no destructivo: todas las pruebas terminan en ROLLBACK.
-- No crea cuentas ni cambia roles/fichas existentes.
BEGIN;
CREATE TEMP TABLE huellas(tabla text, filas bigint, md5 text);
DO $$ DECLARE t record; n bigint; h text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    EXECUTE format('SELECT count(*),md5(coalesce(string_agg(to_jsonb(x)::text,E''\n'' ORDER BY to_jsonb(x)::text),'''')) FROM public.%I x',t.tablename) INTO n,h;
    INSERT INTO huellas VALUES(t.tablename,n,h);
  END LOOP;
END $$;
CREATE TEMP TABLE resultados(prueba text, caso text, resultado text);
DO $$ DECLARE c record; t text; err text; BEGIN
  FOR c IN SELECT user_id,role FROM public.user_roles LOOP
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',c.user_id,'role','authenticated')::text,true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    FOREACH t IN ARRAY ARRAY['empleados','user_roles','solicitudes','timbres','historial','novedades','departamentos','regimenes','tipos_novedad','tipos_permiso','feriados','parametros','empleados_sensibles','importaciones','solicitud_pasos','ajustes_saldo','planificacion_vacaciones','avisos','invitaciones','asistencias'] LOOP
      err:=NULL;
      BEGIN EXECUTE format('DELETE FROM public.%I WHERE false',t);
      EXCEPTION WHEN OTHERS THEN err:=SQLSTATE; END;
      EXECUTE 'RESET ROLE';
      INSERT INTO resultados VALUES('P1',c.role||':DELETE:'||t,coalesce(err,'FALLO permitido'));
      EXECUTE 'SET LOCAL ROLE authenticated';
    END LOOP;
    EXECUTE 'RESET ROLE';
    IF c.role<>'administrador' THEN
      EXECUTE 'SET LOCAL ROLE authenticated'; err:=NULL;
      BEGIN PERFORM public.asignar_rol(c.user_id,c.role,'Prueba revertida motivo');
      EXCEPTION WHEN OTHERS THEN err:=SQLERRM; END;
      EXECUTE 'RESET ROLE';
      INSERT INTO resultados VALUES('P6',c.role||':asignar_rol',coalesce(err,'FALLO permitido'));
    END IF;
  END LOOP;
END $$;
SELECT prueba,resultado,count(*) casos FROM resultados GROUP BY prueba,resultado ORDER BY prueba,resultado;
DO $$ DECLARE t record; n bigint; h text; BEGIN
  FOR t IN SELECT * FROM huellas LOOP
    EXECUTE format('SELECT count(*),md5(coalesce(string_agg(to_jsonb(x)::text,E''\n'' ORDER BY to_jsonb(x)::text),'''')) FROM public.%I x',t.tabla) INTO n,h;
    IF n<>t.filas OR h<>t.md5 THEN RAISE EXCEPTION 'DATOS CAMBIARON: %',t.tabla; END IF;
  END LOOP;
END $$;
SELECT jsonb_agg(to_jsonb(huellas) ORDER BY tabla) huellas_inicio_fin FROM huellas;
ROLLBACK;