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
