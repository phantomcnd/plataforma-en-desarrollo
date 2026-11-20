-- 0045 Dos personas ficticias en Operaciones (decisión del dueño, 20/11/2026), para probar la aprobación en dos pasos (jefe y Talento Humano).
-- Crea la ficha de cada una y su invitación (Jefe y Funcionaria) con el mismo camino que usa la aplicación: al primer ingreso con ese
-- correo, `activar_cuenta` liga la cuenta a la ficha y le da el rol de la invitación. No toca `auth` ni las cuentas existentes.
-- La cuenta de ingreso (correo y contraseña) se crea aparte en Supabase → Authentication → Users → «Add user» (con «Auto Confirm User»).
-- Después, un solo paso en pantalla: Catálogos → Departamentos → Operaciones → Editar → Jefe (el servidor exige que el jefe ya tenga cuenta con rol Jefe).
-- Idempotente: si el documento o el correo ya existen, no hace nada. Exige que existan el departamento, el horario, el régimen y los cargos (si no, se detiene).
-- Reversa: dar de baja las fichas desde Personal (nada se borra).
DO $mig$
DECLARE
  dep uuid := (SELECT id FROM public.departamentos WHERE nombre = 'Operaciones' AND activo);
  hor uuid := (SELECT id FROM public.horarios WHERE nombre = 'Administrativo 08:00-17:00' AND activo);
  reg uuid := (SELECT id FROM public.regimenes WHERE nombre = 'LOSEP' AND activo);
  p record;
  eid uuid;
BEGIN
  IF dep IS NULL OR hor IS NULL OR reg IS NULL THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF;
  PERFORM set_config('sitap.rpc', '1', true);
  PERFORM set_config('sitap.motivo', 'Personas de Operaciones para probar la aprobación', true);
  PERFORM pg_advisory_xact_lock(884421);
  FOR p IN SELECT * FROM (VALUES
    ('Marcelo Andrade Cevallos', 'Capitán', 'EC0000101', 'marcelo.andrade@example.com', DATE '2020-01-06', 'jefe'),
    ('Daniela Paredes Villacís', 'Asistente Administrativo', 'EC0000102', 'daniela.paredes@example.com', DATE '2022-03-01', 'funcionario')
  ) AS v(nombres, cargo, documento, correo, ingreso, rol)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM public.cargos WHERE nombre = p.cargo AND activo) THEN RAISE EXCEPTION 'FUERA_DE_CATALOGO'; END IF;
    IF EXISTS (SELECT 1 FROM public.empleados_sensibles WHERE documento = p.documento) THEN CONTINUE; END IF;
    INSERT INTO public.empleados(codigo, nombres, identificacion, cargo, departamento, departamento_id, tipo_personal, regimen_id, horario_id, fecha_ingreso)
    SELECT 'BCL-' || lpad((coalesce(max(substring(codigo FROM '[0-9]+$')::int), 0) + 1)::text, 3, '0'),
           p.nombres, p.documento, p.cargo, 'Operaciones', dep, 'administrativo', reg, hor, p.ingreso
    FROM public.empleados
    RETURNING id INTO eid;
    INSERT INTO public.empleados_sensibles(empleado_id, tipo_documento, documento, correo) VALUES (eid, 'pasaporte', p.documento, p.correo);
    IF NOT EXISTS (SELECT 1 FROM public.invitaciones WHERE lower(correo) = p.correo) THEN
      INSERT INTO public.invitaciones(correo, rol, empleado_id, estado, activa) VALUES (p.correo, p.rol::public.app_role, eid, 'pendiente', true);
    END IF;
  END LOOP;
END $mig$;
