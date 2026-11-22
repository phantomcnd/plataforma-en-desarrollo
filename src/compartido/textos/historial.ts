// Textos del historial de cambios: lo que se muestra en lugar de los nombres internos de la base.
export const historial = {
  // Qué se hizo (la base lo guarda como INSERT / UPDATE / DELETE).
  acciones: {
    INSERT: "Se creó",
    UPDATE: "Se actualizó",
    DELETE: "Se eliminó",
  },
  // Sobre qué (la base lo guarda con el nombre interno de la tabla).
  sobre: {
    empleados: "la ficha",
    solicitudes: "una solicitud",
    solicitud_pasos: "una decisión de solicitud",
    novedades: "una novedad",
    timbres: "un timbre",
    ajustes_saldo: "el saldo de vacaciones",
    planificacion_vacaciones: "la planificación de vacaciones",
    user_roles: "el rol de la cuenta",
    invitaciones: "el acceso a la cuenta",
    cargos: "un cargo",
    departamentos: "un departamento",
  },
  generico: "un dato",
  sinMotivo: "Sin motivo",
  sistema: "Sistema",
} as const;
