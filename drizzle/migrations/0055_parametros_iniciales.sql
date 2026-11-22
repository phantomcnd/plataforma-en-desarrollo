-- 0055 Valores iniciales de los parámetros de vacaciones y asistencia (decisión del dueño, 22/11/2026).
-- Los parámetros nacieron vacíos: sin «días por año» ni «máximo acumulable» el saldo no se calcula (la persona tiene saldo
-- inicial pero «Nueva solicitud» decía «Sin registrar»), y sin «horas por día» un permiso por horas no se puede pedir.
-- Como en Latacunga (sus 8 horas por día vienen puestas), el sistema debe funcionar desde el primer día sin configurar nada;
-- Talento Humano puede cambiar cualquier valor después en Catálogos → «Parámetros de vacaciones».
-- Valores del plano: 30 días por año, máximo 60, aviso de planificación 15 días antes, «cerca del máximo» a 10 días,
-- holgura de turno 2 h (00-INDICE B1); 8 horas por día (01-BACKEND); justificar hasta 5 días atrás (00-INDICE B10).
-- Cambio (idempotente; no borra nada; no toca `auth`; no cambia funciones, tablas ni restricciones):
--   - agrega el parámetro que no exista y completa el que exista sin valor;
--   - un parámetro que YA tiene valor no se toca.
-- Cada fila agregada o completada deja su registro en `historial` (disparador de siempre), con el motivo de abajo.
SELECT set_config('sitap.motivo', 'Valores iniciales de los parámetros (plano B1, B10 y 01-BACKEND)', true);

INSERT INTO public.parametros (clave, valor) VALUES
  ('dias_vacaciones_anio', 30),
  ('maximo_acumulable_dias', 60),
  ('horas_por_dia', 8),
  ('dias_alerta_planificacion', 15),
  ('margen_alerta_maximo_dias', 10),
  ('holgura_turno_horas', 2),
  ('dias_justificacion', 5)
ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, vigente_desde = excluded.vigente_desde
 WHERE public.parametros.valor IS NULL;
