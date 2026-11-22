// Nombres de los catálogos que administra Talento Humano: en plural (pestañas) y en singular (títulos).
export const catalogos = {
  departamentos: "Departamentos",
  cargos: "Cargos",
  horarios: "Horarios",
  feriados: "Feriados",
  tipos_permiso: "Tipos de permiso",
  tipos_novedad: "Tipos de novedad",
  regimenes: "Regímenes laborales",
  parametros: "Parámetros de vacaciones",
} as const;
// Los parámetros que usa el sistema (siempre estos, no se agregan otros): nombre y para qué sirve.
export const parametros: Record<string, { nombre: string; ayuda: string }> = {
  dias_vacaciones_anio: {
    nombre: "Días de vacaciones por año",
    ayuda: "Los días que gana una persona en un año. Con este dato el saldo crece cada día.",
  },
  maximo_acumulable_dias: {
    nombre: "Máximo de días acumulables",
    ayuda: "Al llegar a este número de días, el saldo deja de crecer.",
  },
  horas_por_dia: {
    nombre: "Horas que equivalen a un día",
    ayuda:
      "Para descontar de vacaciones un permiso por horas. Con 8, un permiso de 4 horas descuenta medio día.",
  },
  dias_alerta_planificacion: {
    nombre: "Días de anticipación del aviso de planificación",
    ayuda: "Cuántos días antes de unas vacaciones planificadas se avisa.",
  },
  margen_alerta_maximo_dias: {
    nombre: "Días antes del máximo para avisar",
    ayuda:
      "Se avisa cuando a una persona le faltan estos días o menos para llegar al máximo acumulable.",
  },
  holgura_turno_horas: {
    nombre: "Horas de holgura del turno",
    ayuda: "Margen antes y después de un turno rotativo para aceptar sus timbres.",
  },
  dias_justificacion: {
    nombre: "Días de plazo para justificar",
    ayuda: "Hasta cuántos días después de un atraso o falta la persona puede justificarlo.",
  },
};
export const ayudasCatalogo = {
  institucional: "Un permiso institucional no descuenta vacaciones.",
};
export const textosParametros = {
  explicacion:
    "Con estos datos el sistema calcula el saldo de vacaciones y los avisos. Mientras uno diga «No registrado», el cálculo que lo usa no funciona.",
  registrar: "Registrar",
  guardado: "Parámetro guardado.",
};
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
