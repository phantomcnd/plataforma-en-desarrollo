-- 0044 Catálogos base para los select (decisión del dueño, 20/11/2026).
-- Base: tipos de permiso de Latacunga (LOSEP y su Reglamento), simplificados: nombre corto, un solo tope por tipo, horas o días.
-- Solo INSERT ... ON CONFLICT DO NOTHING: no borra, no cambia lo existente, no toca `auth`, fichas, cuentas ni parámetros.
-- Talento Humano puede ajustar o desactivar cualquier fila en Catálogos.
-- Reversa: desactivar las filas desde Catálogos (nada se borra).
SELECT set_config('sitap.rpc','1',true), set_config('sitap.motivo','Catálogos base: carga inicial',true);

INSERT INTO public.regimenes(nombre) VALUES ('LOSEP'),('Código de Trabajo') ON CONFLICT (nombre) DO NOTHING;

INSERT INTO public.tipos_novedad(nombre) VALUES
 ('Felicitación o reconocimiento'),('Llamado de atención'),('Sanción'),('Capacitación recibida'),
 ('Ascenso o cambio de cargo'),('Accidente de trabajo'),('Otra novedad')
ON CONFLICT (nombre) DO NOTHING;

-- (ambito, nombre, descripcion, unidad, maximo, requiere_respaldo, descuenta_vacaciones)
INSERT INTO public.tipos_permiso(ambito,nombre,descripcion,unidad,maximo,requiere_respaldo,descuenta_vacaciones)
SELECT * FROM (VALUES
 ('personal','Asunto particular (por horas)','Trámites personales dentro de la jornada. Se descuenta de vacaciones.','horas',NULL::numeric,false,true),
 ('personal','Asunto particular (por días)','Se descuenta de vacaciones.','dias',NULL::numeric,false,true),
 ('personal','Enfermedad propia','Hasta 3 meses. Art. 27 LOSEP.','dias',90::numeric,true,false),
 ('personal','Atención médica','Cita médica, incluido el traslado.','horas',NULL::numeric,true,false),
 ('personal','Maternidad','84 días; 94 si el parto es múltiple. Art. 27 LOSEP.','dias',94::numeric,true,false),
 ('personal','Paternidad','10 días en parto normal; 15 en cesárea o parto múltiple. Art. 27 LOSEP.','dias',15::numeric,true,false),
 ('personal','Adopción','Desde la entrega legal del niño o niña.','dias',15::numeric,true,false),
 ('personal','Hijo o hija hospitalizado','Hospitalización o enfermedad degenerativa de un hijo o hija.','dias',25::numeric,true,false),
 ('personal','Fallecimiento de familiar','Padres, hijos, hermanos, cónyuge, suegros, cuñados, nietos, abuelos.','dias',3::numeric,true,false),
 ('personal','Enfermedad grave de familiar','Hijos, cónyuge, padres o hermanos.','dias',8::numeric,true,false),
 ('personal','Siniestro en el hogar','Robo, incendio o catástrofe natural.','dias',8::numeric,true,false),
 ('personal','Matrimonio o unión de hecho','','dias',3::numeric,true,false),
 ('personal','Matrícula de hijos','Matrícula en educación básica o bachillerato.','horas',2::numeric,true,false),
 ('institucional','Comisión de servicios','Trabajo oficial fuera de la institución.','horas',NULL::numeric,false,false),
 ('institucional','Capacitación','Curso o taller por encargo de la institución.','horas',NULL::numeric,false,false),
 ('institucional','Gestión oficial','Trámite oficial a nombre de la institución.','horas',NULL::numeric,false,false)
) AS v(ambito,nombre,descripcion,unidad,maximo,requiere_respaldo,descuenta_vacaciones)
ON CONFLICT (ambito, nombre) DO NOTHING;
