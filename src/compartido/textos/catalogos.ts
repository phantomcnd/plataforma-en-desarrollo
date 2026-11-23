// «Ajustes del sistema» (antes «Catálogos»): las listas que administra Talento Humano.
// Nombres en plural (pestañas) y en singular (títulos), qué es cada una y la ayuda de cada campo.
export const catalogos = {
  departamentos: "Departamentos",
  cargos: "Cargos",
  horarios: "Horarios",
  feriados: "Feriados",
  tipos_permiso: "Tipos de permiso",
  tipos_novedad: "Tipos de novedad",
  regimenes: "Regímenes laborales",
  parametros: "Vacaciones y asistencia",
} as const;
export const catalogoUno: Record<keyof typeof catalogos, string> = {
  departamentos: "departamento",
  cargos: "cargo",
  horarios: "horario",
  feriados: "feriado",
  tipos_permiso: "tipo de permiso",
  tipos_novedad: "tipo de novedad",
  regimenes: "régimen laboral",
  parametros: "parámetro",
};
// Una línea bajo las pestañas: para qué sirve cada lista.
export const descripcionCatalogo: Record<keyof typeof catalogos, string> = {
  departamentos:
    "Las áreas de la institución. El jefe de cada departamento da la primera aprobación de las solicitudes de su gente.",
  cargos: "Los puestos que se eligen en la ficha de cada persona.",
  horarios:
    "A qué hora entra, almuerza y sale cada grupo. Con el horario el sistema calcula atrasos y faltas, sin tolerancia.",
  feriados:
    "Días en que no se trabaja: no se cuentan atrasos ni faltas y no descuentan vacaciones.",
  tipos_permiso:
    "Los permisos que el personal puede pedir: por ejemplo, cita médica o calamidad doméstica.",
  tipos_novedad: "Las novedades que Talento Humano anota en la ficha (solo informativas).",
  regimenes: "El régimen laboral de cada persona (por ejemplo, LOSEP o Código de Trabajo).",
  parametros:
    "Los números con los que el sistema calcula las vacaciones, los avisos y la asistencia.",
};
// Rótulos, ejemplos y ayudas propios de esta pantalla (en la ficha y en los reportes se usan los de siempre).
export const camposAjustes: Record<
  string,
  { titulo?: string; ayuda?: string; placeholder?: string }
> = {
  nombre: { placeholder: "Escriba el nombre" },
  jefe_id: {
    titulo: "Jefe del departamento",
    ayuda:
      "Aprueba primero. Solo aparecen cuentas con rol Jefe. También puede cambiarlo en «Flujo de aprobación».",
  },
  clase: { titulo: "¿Cómo se trabaja?" },
  dias_semana: { titulo: "Días que se trabaja" },
  hora_entrada: { titulo: "Hora de ingreso", ayuda: "Desde un minuto después ya es atraso." },
  hora_almuerzo: { titulo: "Salida al almuerzo", ayuda: "Antes de esta hora no se puede marcar." },
  regreso_almuerzo: { titulo: "Regreso del almuerzo", ayuda: "Después de esta hora es atraso." },
  hora_salida: { titulo: "Hora de salida", ayuda: "Antes de esta hora no se puede marcar." },
  horas_turno: { titulo: "Horas que dura el turno", placeholder: "Ej: 24" },
  horas_descanso: { titulo: "Horas de descanso entre turnos", placeholder: "Ej: 48" },
  hora_inicio: { titulo: "Hora en que empieza el turno" },
  fecha_inicio_ciclo: {
    titulo: "Fecha de un turno de este grupo",
    ayuda: "Cualquier día en que este grupo empezó un turno. Desde ahí se calcula la rotación.",
  },
  fecha: { titulo: "Fecha del feriado" },
  descripcion: { titulo: "Para qué sirve" },
  ambito: {
    titulo: "¿Para qué es?",
    ayuda:
      "Personal: un asunto de la persona. Institucional: por trabajo (no descuenta vacaciones).",
  },
  unidad: { titulo: "Se pide por" },
  maximo: {
    titulo: "Máximo por solicitud",
    ayuda: "En horas o días, según lo elegido. Déjelo vacío si no tiene límite.",
  },
  requiere_respaldo: { titulo: "¿Debe adjuntar un documento?" },
  descuenta_vacaciones: { titulo: "¿Se descuenta de sus vacaciones?" },
};
// Opciones con palabras de todos los días.
export const opcionesAjustes = {
  semanal: "Horario fijo (oficina)",
  rotativo: "Turnos rotativos (guardias)",
};
export const columnasAjustes = {
  jefe: "Jefe",
  jornada: "Jornada",
  completo: "Estado",
  listo: "Listo para usar",
  falta: "Falta completar",
  sinJefe: "Sin jefe",
  jefeAsignado: "Tiene jefe (véalo en «Flujo de aprobación»)",
  lunesViernes: "Lun a vie",
  almuerzo: "almuerzo",
  turno: "Turno de {turno} h, descanso de {descanso} h, desde las {hora}",
};
export const ayudasCatalogo = {
  institucional: "Un permiso institucional no descuenta vacaciones.",
};
// Parámetros (siempre estos, no se agregan otros): nombre, unidad y para qué sirve, por grupo.
type Parametro = {
  nombre: string;
  unidad: string;
  ayuda: string;
  grupo: "vacaciones" | "asistencia";
};
export const parametros: Record<string, Parametro> = {
  dias_vacaciones_anio: {
    nombre: "Días de vacaciones por año",
    unidad: "días",
    grupo: "vacaciones",
    ayuda:
      "Se reparten por mes: con 30 días, cada persona gana 2,5 días al terminar cada mes (desde enero o desde su mes de ingreso).",
  },
  maximo_acumulable_dias: {
    nombre: "Máximo de días acumulados",
    unidad: "días",
    grupo: "vacaciones",
    ayuda: "Al llegar a este número, el saldo deja de crecer hasta que la persona tome vacaciones.",
  },
  margen_alerta_maximo_dias: {
    nombre: "Avisar cuando falten",
    unidad: "días para el máximo",
    grupo: "vacaciones",
    ayuda:
      "Talento Humano recibe un aviso cuando a alguien le faltan estos días para llegar al máximo.",
  },
  dias_alerta_planificacion: {
    nombre: "Aviso de vacaciones planificadas",
    unidad: "días antes",
    grupo: "vacaciones",
    ayuda: "Cuántos días antes de unas vacaciones planificadas se avisa para que se pidan.",
  },
  horas_por_dia: {
    nombre: "Horas de un día de trabajo",
    unidad: "horas",
    grupo: "vacaciones",
    ayuda: "Para descontar un permiso por horas: con 8, un permiso de 4 horas descuenta medio día.",
  },
  dias_justificacion: {
    nombre: "Plazo para justificar",
    unidad: "días",
    grupo: "asistencia",
    ayuda: "Hasta cuántos días después de un atraso o una falta la persona puede justificarlo.",
  },
  holgura_turno_horas: {
    nombre: "Margen de los turnos rotativos",
    unidad: "horas",
    grupo: "asistencia",
    ayuda: "Cuánto antes y después de un turno rotativo se aceptan sus marcas.",
  },
};
export const textosParametros = {
  explicacion:
    "Ya vienen con valores puestos. Cámbielos solo si la institución lo decide; el cambio rige desde hoy.",
  vacaciones: "Vacaciones",
  asistencia: "Asistencia",
  registrar: "Registrar",
  cambiar: "Cambiar",
  porMes: "= {n} días por mes",
  guardado: "Parámetro guardado.",
};
