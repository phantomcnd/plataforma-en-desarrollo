// Textos del Inicio por rol, de las confirmaciones por acción y de lo común a varias listas.
// Fuente: plano 03-UX §3.1, §6.4 y §6.5. Los {datos} los pone el sistema.
export const panel = {
  menuPrincipal: "Menú principal",
  cerrar: "Cerrar",
  saltar: "Saltar al contenido",
  acciones: "Acciones",
  mostrando: "Mostrando {desde}–{hasta} de {total}",
  cargandoLista: "Cargando…",
  avisosSinLeer: "Avisos ({n} sin leer)",
  porAprobarFinal: "Por aprobar (aprobación final)",
  porAprobar: "Por aprobar",
  personalActivo: "Personal activo",
  hoy: "Atrasos y faltas de hoy",
  atrasosFaltas: "{a} atrasos y {f} faltas",
  alertas: "Avisos sin leer",
  ausentesHoy: "Ausentes hoy",
  nadieAusente: "Nadie está ausente hoy.",
  misDias: "Días de vacaciones disponibles",
  enTramite: "Mis solicitudes en trámite",
  sinTramite:
    "No tiene solicitudes en trámite. Use «Pedir vacaciones» o «Pedir permiso» para crear una.",
  revisar: "Revisar solicitudes",
  quitarFiltros: "Quitar filtros",
  filtroTipo: "Todos los tipos",
  novedadesAnio: "Novedades de su equipo este año.",
  dias: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
} as const;

export const hecho = {
  aprobadaFinal: "Aprobó la solicitud de {nombre}. Quedó Aprobada.",
  aprobadaPrimera: "Aprobó la solicitud de {nombre}. Ahora la revisa Talento Humano.",
  rechazada: "Rechazó la solicitud de {nombre}.",
  anulada: "La solicitud quedó anulada.",
  baja: "{nombre} fue dada de baja. Sus solicitudes pendientes quedaron anuladas.",
  reactivada: "{nombre} fue reactivada.",
  saldo: "Se guardó el ajuste de saldo de {nombre}.",
  timbreAnulado: "El timbre quedó anulado. Se conserva en el historial.",
  rol: "El rol de {nombre} ahora es {rol}.",
  vinculo: "La cuenta {correo} quedó vinculada a la ficha de {nombre}.",
  personaConAcceso:
    "Se guardó la ficha de {nombre}. Ya puede ingresar con su correo y su documento como contraseña.",
  accesoCreado:
    "Se creó el acceso de {nombre}. Ya puede ingresar con su correo y su documento como contraseña.",
  fichaSinAcceso: "Se guardó la ficha de {nombre}, pero no el acceso. {motivo}",
} as const;
