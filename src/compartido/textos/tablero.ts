// Textos del tablero de «Indicadores y reportes»: qué se cuenta en cada gráfico, en palabras simples.
export const tablero = {
  vistas: { resumen: "Resumen con gráficos", listados: "Listados para descargar" },
  cifras: {
    personal: "Personal activo",
    puntualidad: "Puntualidad",
    puntualidadDetalle: "{n} de {m} días llegaron a tiempo",
    atrasos: "Atrasos",
    atrasosDetalle: "{n} personas · {m} minutos en total",
    faltas: "Faltas",
    faltasDetalle: "{n} personas · {m} sin justificar",
    salidas: "Salidas anticipadas",
    salidasDetalle: "{n} almuerzos excedidos",
    tramite: "Solicitudes en trámite",
    tramiteDetalle: "{n} aprobadas · {m} rechazadas",
  },
  asistencia: {
    titulo: "Cómo llegó el personal",
    ayuda: "Días de trabajo del personal administrativo (el que marca), en el periodo elegido.",
    aTiempo: "A tiempo",
    conAtraso: "Con atraso",
    falta: "Falta",
    centro: "a tiempo",
  },
  departamentos: {
    titulo: "Puntualidad por departamento",
    ayuda: "Porcentaje de días en que llegaron a tiempo. Debajo, atrasos y faltas.",
    detalle: "{a} atrasos · {f} faltas · {s} salidas anticipadas",
  },
  meses: {
    titulo: "Atrasos, faltas y salidas por mes",
    ayuda: "Cuántas veces pasó cada cosa en cada mes del periodo.",
  },
  top: {
    titulo: "Quiénes más se atrasaron",
    ayuda: "Las 10 personas con más atrasos; debajo, los minutos en total.",
    detalle: "{n} minutos en total",
  },
  tipos: {
    titulo: "Solicitudes por tipo",
    ayuda:
      "Vacaciones y cada tipo de permiso (enfermedad, calamidad, cita médica…) que caen en el periodo.",
    detalle: "{p} personas · {a} aprobadas · {t} en trámite · {r} rechazadas{extra}",
    dias: " · {n} días",
    horas: " · {n} horas",
  },
  estados: {
    titulo: "En qué van las solicitudes",
    tramite: "En trámite",
    aprobadas: "Aprobadas",
    rechazadas: "Rechazadas",
  },
  vacaciones: {
    titulo: "Vacaciones en el periodo",
    pidieron: "Personas que pidieron",
    tomaron: "Personas que ya tomaron",
    tomados: "Días ya tomados",
    programados: "Días programados",
  },
  saldos: {
    titulo: "Días de vacaciones que le quedan a cada persona",
    ayuda:
      "Se ganan 2,5 días al terminar cada mes. «Días aprobados» incluye vacaciones aprobadas que aún no empiezan; «Disponible» descuenta además lo que está en trámite.",
    personas: "Personas",
    total: "Días por tomar (todos)",
    promedio: "Promedio por persona",
    maximo: "Llegaron al máximo",
    sinDias: "Sin días",
    buscar: "Buscar persona",
    buscarAyuda: "Nombre o código",
    descargar: "Descargar en Excel",
    archivo: "Saldos de vacaciones",
  },
  vacio: "No hay datos en este periodo.",
  soloAdministrativos:
    "Los atrasos, faltas y salidas se calculan solo para el personal administrativo.",
} as const;
